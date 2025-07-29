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
import { revalidatePath } from 'next/cache';
import { sendEmail } from '../email';

const validator = require('validator');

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
  
  const user = await usersCollection.findOne({ 
    email,
    role: { $in: ['admin', 'client'] } // Ensure only admin or client can log in here
  });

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

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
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
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  const currentRole = session.role;
  
  session.destroy();

  if (currentRole === 'customer') {
    // For customers, redirect to the homepage or a specific public page
    redirect('/'); 
  } else {
    // For admins/clients, redirect to the admin login page
    redirect('/login');
  }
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

export async function requestPasswordResetAction(formData: FormData) {
  const validatedFields = RequestResetSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!validatedFields.success) {
    // Silently fail to prevent email enumeration
    redirect('/forgot-password?status=success');
  }

  const { email } = validatedFields.data;

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const user = await usersCollection.findOne({ email });

    if (user) {
      const token = randomBytes(32).toString('hex');

      const resetToken = {
        token: await bcrypt.hash(token, 10),
        expires: new Date(Date.now() + 3600000), // 1 hour
      };

      await usersCollection.updateOne(
        { _id: user._id },
        { $set: { resetToken } }
      );
      
      const resetUrl = `https://deegwa.com/reset-password?token=${token}`;

      // Send password reset email
// Send password reset email
await sendEmail({
  to: email,
  subject: 'Password Reset - Deegwa',
  text: `Password Reset Request

You requested a password reset for your Deegwa account.

Click this link to reset your password:
${resetUrl}

This link expires in 1 hour.

If you didn't request this reset, please ignore this email.

-- 
Deegwa Team`
});
    }
  } catch (error) {
    console.error('Password reset request error:', error);
  }
  
  redirect('/forgot-password?status=success');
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
      return redirect(`/reset-password?token=${token}&error=Invalid token.`);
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
const RegisterUserSchema = z.object({
  email: z.string().email(),
  password: passwordSchema,
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  restaurantId: z.number(),
});

export async function registerUserAction(data: z.infer<typeof RegisterUserSchema>) {
    noStore();
    const validatedFields = RegisterUserSchema.safeParse(data);
    if (!validatedFields.success) {
        return { success: false, error: 'Invalid data.' };
    }
    const { email, password, firstName, lastName, restaurantId } = validatedFields.data;
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');

        const existingUser = await usersCollection.findOne({ email, role: 'customer' });
        if (existingUser) {
            return { success: false, error: 'An account with this email already exists.' };
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const fullName = `${firstName} ${lastName}`;
        
        const newUser = {
            email,
            password: hashedPassword,
            name: fullName,
            firstName,
            lastName,
            role: 'customer' as const,
            createdAt: new Date(),
        };

        const result = await usersCollection.insertOne(newUser);
        
        if (!result.acknowledged) {
            return { success: false, error: 'Failed to create user account.' };
        }
        
        // Log the user in immediately
        session.isLoggedIn = true;
        session.username = fullName;
        session.role = 'customer';
        await session.save();

        return { success: true };
        
    } catch (e) {
        console.error(e);
        return { success: false, error: 'An unexpected server error occurred.' };
    }
}


export async function checkUserExistsAction(email: string): Promise<{ exists: boolean; error?: string }> {
    noStore();
    const validatedEmail = z.string().email().safeParse(email);
    if (!validatedEmail.success) {
        return { exists: false, error: 'Invalid email format.' };
    }

    try {
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');

        const user = await usersCollection.findOne({ email: validatedEmail.data, role: 'customer' });
        
        return { exists: !!user };

    } catch (e) {
        console.error(e);
        return { exists: false, error: 'A database error occurred.' };
    }
}

const CustomerLoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1, 'Password is required.'),
});

export async function customerLoginAction(data: z.infer<typeof CustomerLoginSchema>) {
    noStore();
    const validatedFields = CustomerLoginSchema.safeParse(data);
    if (!validatedFields.success) {
        return { success: false, error: 'Invalid login data.' };
    }

    const { email, password } = validatedFields.data;
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ email, role: 'customer' });

    if (!user) {
        return { success: false, error: 'Invalid credentials.' };
    }

    if (!user.password) {
        return { success: false, error: 'Account was created without a password. Please sign up again.' };
    }

    if (!(await bcrypt.compare(password, user.password))) {
        return { success: false, error: 'Invalid credentials.' };
    }
    
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    session.isLoggedIn = true;
    session.username = user.name || user.email;
    session.role = 'customer';
    await session.save();

    return { success: true };
}

const UserDetailsSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  phoneNumber: z.string().refine(validator.isMobilePhone),
});

export async function updateUserDetailsAction(data: z.infer<typeof UserDetailsSchema>) {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    if (!session.isLoggedIn || session.role !== 'customer') {
      return { success: false, error: 'Unauthorized' };
    }

    const validatedFields = UserDetailsSchema.safeParse(data);
    if (!validatedFields.success) {
        return { success: false, error: 'Invalid data.' };
    }

    try {
        const { firstName, lastName, phoneNumber } = validatedFields.data;
        const fullName = `${firstName} ${lastName}`;
        
        const mongo = await clientPromise;
        const db = mongo.db('Deegwa');
        const usersCollection = db.collection('users');
        
        const result = await usersCollection.updateOne(
            { email: session.username, role: 'customer' },
            { $set: { name: fullName, phoneNumber: phoneNumber } }
        );

        if (result.matchedCount === 0) {
            return { success: false, error: 'User not found.' };
        }

        session.username = fullName;
        await session.save();

        revalidatePath('/account');
        return { success: true };
    } catch (e: any) {
        console.error(e);
        return { success: false, error: 'Failed to update details.' };
    }
}


export async function verifyEmailAction(token: string): Promise<{ success: boolean; message: string }> {
  noStore();
  if (!token) return { success: false, message: 'No verification token provided.' };

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    const user = await usersCollection.findOne({ 'verificationToken.token': token });

    if (!user) {
      return { success: false, message: 'This verification link is invalid.' };
    }

    if (new Date() > new Date(user.verificationToken.expires)) {
       await usersCollection.updateOne({ _id: user._id }, { $unset: { verificationToken: '' } });
       return { success: false, message: 'This verification link has expired. Please try signing up again.' };
    }
    
    await usersCollection.updateOne(
      { _id: user._id },
      { $set: { emailVerified: new Date() }, $unset: { verificationToken: '' } }
    );
    
    // Log the user in
    session.isLoggedIn = true;
    session.username = user.name || user.email;
    session.role = 'customer';
    await session.save();

    return { success: true, message: 'Your email has been successfully verified! You are now logged in.' };
  } catch (error) {
    console.error('Email verification error:', error);
    return { success: false, message: 'An unexpected error occurred during verification.' };
  }
}