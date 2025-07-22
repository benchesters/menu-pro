
'use server';

import { z } from 'zod';
import clientPromise from '../mongodb';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, type SessionData } from '../session';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { unstable_noStore as noStore } from 'next/cache';
import { createRestaurantAction } from './restaurant.actions';
import { randomBytes, randomInt } from 'crypto';
import validator from 'validator';
import { revalidatePath } from 'next/cache';

// --- AUTHENTICATION ACTIONS ---
const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required.'),
  redirect_to: z.string().optional(),
});

export async function loginAction(formData: FormData) {
  const validatedFields = LoginSchema.safeParse(
    Object.fromEntries(formData.entries())
  );
  if (!validatedFields.success) {
    redirect('/login?error=Invalid%20fields');
  }

  const { email, password, redirect_to } = validatedFields.data;
  
  const mongo = await clientPromise;
  const db = mongo.db('Deegwa');
  const usersCollection = db.collection('users');
  
  const user = await usersCollection.findOne({ email });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    redirect('/login?error=Invalid%20credentials');
  }

  // Check for approval status for clients
  if (user.role === 'client') {
      const restaurantsCollection = db.collection('restaurants');
      const restaurant = await restaurantsCollection.findOne({ id: user.restaurantId });
      
      if (!restaurant?.clientDetails?.isApproved) {
          redirect('/login?error=Account%20is%20pending%20approval.');
      }
  }


  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  session.isLoggedIn = true;
  session.username = user.name;
  session.role = user.role;
  session.restaurantId = user.restaurantId;
  session.defaultRestaurantId = user.defaultRestaurantId;

  if (user.defaultRestaurantId) {
      const restaurantsCollection = db.collection('restaurants');
      const defaultRestaurant = await restaurantsCollection.findOne({ id: user.defaultRestaurantId }, { projection: { restaurant_name: 1 } });
      if (defaultRestaurant) {
          session.defaultRestaurantName = defaultRestaurant.restaurant_name;
      }
  }

  await session.save();

  if (user.role === 'admin' && user.defaultRestaurantId) {
    redirect(redirect_to || `/?restaurant_id=${user.defaultRestaurantId}`);
  } else if (user.role === 'admin') {
    redirect(redirect_to || '/admin');
  } else {
    redirect(redirect_to || '/');
  }
}

export async function logoutAction() {
  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  session.destroy();
  redirect('/login');
}

const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const SignUpSchema = z
  .object({
    name: z.string().min(1, 'Your name is required.'),
    email: z.string().email('Please enter a valid email.'),
    password: passwordSchema,
    restaurantId: z.number().optional(),
    newRestaurantData: z
      .object({
        name: z.string().min(2),
        address: z.string().optional(),
        city: z.string().optional(),
      })
      .optional(),
  })
  .refine((data) => data.restaurantId || data.newRestaurantData, {
    message: 'Either an existing restaurant must be selected or a new one created.',
  });

export async function signUpAndOnboardClientAction(
  data: z.infer<typeof SignUpSchema>
) {
  noStore();
  const validatedFields = SignUpSchema.safeParse(data);
  if (!validatedFields.success) {
    return { error: 'Invalid sign-up data.' };
  }

  const { name, email, password, restaurantId, newRestaurantData } =
    validatedFields.data;

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');
    const restaurantsCollection = db.collection('restaurants');

    const existingUser = await usersCollection.findOne({ email });
    if (existingUser) {
      return { error: 'A user with this email already exists.' };
    }

    let finalRestaurantId = restaurantId;

    if (newRestaurantData) {
      const result = await createRestaurantAction(newRestaurantData);
      if (result.error || !result.newRestaurant) {
        return { error: result.error || 'Failed to create new restaurant.' };
      }
      finalRestaurantId = result.newRestaurant.id;
    }

    if (!finalRestaurantId) {
      return { error: 'Restaurant ID is missing.' };
    }

    const restaurant = await restaurantsCollection.findOne({
      id: finalRestaurantId,
    });
    if (!restaurant) {
      return { error: 'Selected restaurant could not be found.' };
    }
    if (restaurant.clientDetails) {
      return { error: 'This restaurant has already been onboarded.' };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Onboard client with pending approval
    const clientDetails = {
      isLive: false,
      isApproved: false, // Explicitly set to pending
      contactName: name,
      contactEmail: email,
      subscription: {
        amount: 0,
        frequency: 'monthly' as const,
        lengthInMonths: 1,
      },
    };

    const [userResult, restaurantResult] = await Promise.all([
      usersCollection.insertOne({
        name,
        email,
        password: hashedPassword,
        role: 'client',
        restaurantId: finalRestaurantId,
        createdAt: new Date(),
      }),
      restaurantsCollection.updateOne(
        { id: finalRestaurantId },
        { $set: { clientDetails } }
      ),
    ]);

    if (!userResult.acknowledged || !restaurantResult.acknowledged) {
      // Rollback logic might be needed here in a real app
      return { error: 'Failed to complete sign-up.' };
    }
    
    // TODO: Implement actual email sending logic here
    console.log(`
      ===============================================
      NEW SIGN-UP PENDING APPROVAL
      -----------------------------------------------
      User: ${name} (${email})
      Restaurant: ${restaurant.restaurant_name} (ID: ${finalRestaurantId})
      Please go to the admin dashboard to approve this client.
      ===============================================
    `);

    return { success: true };
  } catch (e) {
    console.error(e);
    return { error: 'An unexpected error occurred.' };
  }
}

// --- PASSWORD RESET ACTIONS ---
const RequestResetSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
});

export async function requestPasswordResetAction(validatedData: z.infer<typeof RequestResetSchema>) {
  noStore();
  const { email } = validatedData;
  let tokenForRedirect = '';

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const user = await usersCollection.findOne({ email });

    if (user) {
      const token = randomBytes(32).toString('hex');
      tokenForRedirect = token; 

      const resetToken = {
        token: await bcrypt.hash(token, 10),
        expires: new Date(Date.now() + 3600000), // 1 hour
      };

      await usersCollection.updateOne(
        { _id: user._id },
        { $set: { resetToken } }
      );
      
      const resetUrl = `http://localhost:3000/reset-password?token=${token}`;
      console.log(`Password reset link for ${email}: ${resetUrl}`);
    }
  } catch (error) {
    console.error('Password reset request error:', error);
  }
  
  return { token: tokenForRedirect };
}

export async function verifyResetTokenAction(token: string) {
  noStore();
  if (!token) return { isValid: false, message: 'Token is missing.' };

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const usersWithTokens = await usersCollection.find({ 'resetToken.token': { $exists: true } }).toArray();
    
    let userToReset = null;
    for (const user of usersWithTokens) {
      if (await bcrypt.compare(token, user.resetToken.token)) {
        userToReset = user;
        break;
      }
    }
    
    if (!userToReset) {
      return { isValid: false, message: 'This link is invalid. It may have been used already.' };
    }

    if (new Date() > new Date(userToReset.resetToken.expires)) {
      return { isValid: false, message: 'This password reset link has expired.' };
    }

    return { isValid: true, message: 'Token is valid.' };
  } catch (error) {
    console.error('Token verification error:', error);
    return { isValid: false, message: 'An unexpected error occurred.' };
  }
}

const ResetPasswordSchema = z.object({
  password: passwordSchema,
  passwordConfirmation: z.string(),
  token: z.string().min(1, 'Token is required.'),
}).refine(data => data.password === data.passwordConfirmation, {
    message: 'Passwords do not match.',
    path: ['passwordConfirmation'],
});

export async function resetPasswordAction(formData: FormData) {
  const validatedFields = ResetPasswordSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!validatedFields.success) {
      const error = validatedFields.error.flatten().fieldErrors.password?.[0] || validatedFields.error.flatten().fieldErrors.passwordConfirmation?.[0] || 'Invalid data.';
      return redirect(`/reset-password?token=${formData.get('token')}&error=${encodeURIComponent(error)}`);
  }

  const { password, token } = validatedFields.data;
  
  const { isValid } = await verifyResetTokenAction(token);
  if (!isValid) {
    return redirect(`/reset-password?error=Invalid or expired token.`);
  }

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const usersWithTokens = await usersCollection.find({ 'resetToken.token': { $exists: true } }).toArray();
    
    let userToReset = null;
    for (const user of usersWithTokens) {
      if (await bcrypt.compare(token, user.resetToken.token)) {
        userToReset = user;
        break;
      }
    }
    
    if (!userToReset) {
      return redirect(`/reset-password?error=Invalid token.`);
    }

    const newHashedPassword = await bcrypt.hash(password, 10);
    
    await usersCollection.updateOne(
      { _id: userToReset._id },
      { 
        $set: { password: newHashedPassword },
        $unset: { resetToken: '' } 
      }
    );

  } catch (error) {
    console.error('Password reset failed:', error);
    return redirect(`/reset-password?token=${token}&error=An unexpected error occurred.`);
  }

  redirect('/login?status=password_reset_success');
}


// --- CUSTOMER MOBILE LOGIN ---

export async function checkEmailExists(email: string) {
    noStore();
    try {
        const usersCollection = (await clientPromise).db('Deegwa').collection('users');
        const user = await usersCollection.findOne({ email, role: 'customer' });
        return { exists: !!user };
    } catch (e) {
        console.error('Failed to check email:', e);
        return { exists: false, error: 'Database error' };
    }
}

export async function modalLoginAction(email: string, password: string): Promise<{success: boolean, error?: string}> {
  noStore();
  const mongo = await clientPromise;
  const db = mongo.db('Deegwa');
  const usersCollection = db.collection('users');
  
  const user = await usersCollection.findOne({ email: email, role: 'customer' });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return { success: false, error: "Invalid credentials" };
  }

  const session = await getIronSession<SessionData>(cookies(), sessionOptions);
  session.isLoggedIn = true;
  session.username = user.name;
  session.role = 'customer';
  await session.save();

  return { success: true };
}


export async function sendVerificationCodeAction(phoneNumber: string) {
  noStore();
  
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    const existingPhone = await usersCollection.findOne({ phoneNumber: phoneNumber, role: 'customer' });
    if (existingPhone) {
        return { success: false, error: 'An account with this phone number already exists.' };
    }
  } catch (e) {
    console.error(e);
    return { success: false, error: 'A database error occurred.' };
  }
  
  // In a real app, you would integrate with an SMS provider like Twilio here.
  // For this prototype, we just generate a code and send it back.
  const verificationCode = randomInt(100000, 999999).toString();
  
  console.log(`
    ===============================================
    SIMULATING SMS VERIFICATION
    -----------------------------------------------
    Phone Number: ${phoneNumber}
    Verification Code: ${verificationCode}
    ===============================================
  `);
  
  return { success: true, code: verificationCode };
}

export async function verifyCodeAndLoginAction(phoneNumber: string, code: string, simulatedCode: string) {
    noStore();

    if (code !== simulatedCode) {
        return { success: false, error: 'Invalid verification code.', needsDetails: false };
    }
    
    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');

        let user = await usersCollection.findOne({ phoneNumber: phoneNumber, role: 'customer' });

        if (!user) {
            // User is new, they need to enter details
            return { success: true, needsDetails: true };
        }
        
        // Existing user, log them in directly
        const session = await getIronSession<SessionData>(cookies(), sessionOptions);
        session.isLoggedIn = true;
        session.username = user.name;
        session.role = 'customer';
        await session.save();

        return { success: true, user: { name: user.name, role: user.role }, needsDetails: false };
    } catch (e) {
        console.error(e);
        return { success: false, error: 'An unexpected database error occurred.', needsDetails: false };
    }
}

// -- CUSTOMER REGISTRATION --
const registrationPasswordSchema = z.string().min(8, 'Password must be at least 8 characters.');

const RegisterUserSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  email: z.string().email('Please enter a valid email.'),
  password: registrationPasswordSchema,
  phoneNumber: z.string().min(1, 'Phone number is required.'),
  restaurantId: z.number(),
}).refine(data => {
    // Custom refinement for password
    const namePart = `${data.firstName} ${data.lastName}`.toLowerCase();
    if (data.password.toLowerCase().includes(namePart) || (data.email && data.password.toLowerCase().includes(data.email.toLowerCase()))) {
        return false;
    }
    return true;
}, {
    message: "Password can't contain your name or email address.",
    path: ['password'],
});

export async function registerUserAction(data: z.infer<typeof RegisterUserSchema>) {
    noStore();
    const validatedFields = RegisterUserSchema.safeParse(data);

    if (!validatedFields.success) {
        const firstError = validatedFields.error.flatten().fieldErrors;
        const errorMessage = Object.values(firstError)[0]?.[0] || 'Invalid data provided.';
        return { success: false, error: errorMessage };
    }

    const { firstName, lastName, email, password, phoneNumber, restaurantId } = validatedFields.data;

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');

        const existingEmail = await usersCollection.findOne({ email });
        if (existingEmail) {
            return { success: false, error: 'An account with this email already exists.' };
        }

        const existingPhone = await usersCollection.findOne({ phoneNumber });
        if (existingPhone) {
             return { success: false, error: 'An account with this phone number already exists.' };
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const fullName = `${firstName} ${lastName}`;
        const verificationToken = randomBytes(32).toString('hex');

        const newUser = {
            name: fullName,
            email,
            password: hashedPassword,
            phoneNumber,
            role: 'customer' as const,
            emailVerified: false,
            emailVerificationToken: verificationToken,
            createdAt: new Date(),
        };

        await usersCollection.insertOne(newUser);
        
        console.log(`
            ===============================================
            SIMULATING EMAIL VERIFICATION
            -----------------------------------------------
            User: ${fullName} (${email})
            Token: ${verificationToken}
            Simulated Link: http://localhost:3000/verify-email?token=${verificationToken}&restaurantId=${restaurantId}
            ===============================================
        `);

        return { success: true, token: verificationToken, restaurantId };
    } catch (e: any) {
        console.error(e);
        return { success: false, error: 'A server error occurred during registration.' };
    }
}

export async function verifyEmailAction(token: string) {
    noStore();
    if (!token) return { success: false, message: 'Verification token is missing.' };

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');

        const user = await usersCollection.findOne({ emailVerificationToken: token });

        if (!user) {
            return { success: false, message: 'This verification link is invalid or has already been used.' };
        }

        await usersCollection.updateOne(
            { _id: user._id },
            { 
                $set: { emailVerified: true },
                $unset: { emailVerificationToken: '' } 
            }
        );

        return { success: true, message: 'Your email has been successfully verified! You can now log in.' };

    } catch (error) {
        console.error('Email verification error:', error);
        return { success: false, message: 'An unexpected server error occurred.' };
    }
}
