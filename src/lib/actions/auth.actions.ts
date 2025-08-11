alert('AUTH ACTIONS FILE LOADED ON PAGE');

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
import { sendEmail, emailTemplates } from '../email';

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
    // For customers, stay on the current page but clear their cart
    // We'll handle cart clearing on the client side
    return { clearCart: true }; 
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

    const existingUser = await usersCollection.findOne({ email, role: 'customer' });
    if (existingUser) {
        console.log('Found existing user:', {
            email: existingUser.email,
            emailVerified: existingUser.emailVerified,
            hasVerificationToken: !!existingUser.verificationToken,
            firstName: existingUser.firstName,
            lastName: existingUser.lastName,
            name: existingUser.name
        });
        
        // Check if user is verified AND has real data (not temp data)
        const hasRealData = existingUser.firstName !== 'temp' && existingUser.lastName !== 'temp';
        const isVerified = existingUser.emailVerified && !existingUser.verificationToken && hasRealData;
        
        console.log('User verification status:', { isVerified, hasRealData });
        
        if (isVerified) {
            return { success: false, error: 'An account with this email already exists.' };
        } else {
            // User exists but is not fully verified/completed - delete the old record and create new one
            console.log('Removing incomplete user record for:', email);
            await usersCollection.deleteOne({ _id: existingUser._id });
            console.log('Old record deleted successfully');
        }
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

      // Send password reset email using professional template
      const { subject, text } = emailTemplates.passwordReset(resetUrl);
      await sendEmail({ to: email, subject, text });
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
  restaurantId: z.union([z.number(), z.string().transform(Number)]).refine(val => !isNaN(val), {
    message: 'Restaurant ID must be a valid number'
  }),
});

const SendVerificationSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  restaurantId: z.union([z.number(), z.string().transform(Number)]).refine(val => !isNaN(val), {
    message: 'Restaurant ID must be a valid number'
  }),
});

export async function registerUserAction(data: z.infer<typeof RegisterUserSchema>) {
  noStore();
  console.log('registerUserAction received data:', data);
  const validatedFields = RegisterUserSchema.safeParse(data);
  console.log('Validation result:', validatedFields);
  if (!validatedFields.success) {
      console.error('Validation errors:', validatedFields.error.errors);
      return { success: false, error: `Invalid data: ${validatedFields.error.errors.map(e => e.message).join(', ')}` };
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
            console.log('Found existing user with ID:', existingUser._id.toString());
            console.log('Existing user details:', {
                email: existingUser.email,
                emailVerified: existingUser.emailVerified,
                hasVerificationToken: !!existingUser.verificationToken,
                firstName: existingUser.firstName,
                lastName: existingUser.lastName,
                name: existingUser.name,
                hasPassword: !!existingUser.password
            });
            
            // Check if user has real data and is properly completed
            const hasRealData = existingUser.firstName !== 'temp' && existingUser.lastName !== 'temp' && existingUser.name !== 'temp temp';
            const hasPassword = !!existingUser.password;
            const isFullyRegistered = existingUser.emailVerified && hasRealData && hasPassword;
            
            console.log('Registration status:', { 
                hasRealData, 
                hasPassword, 
                isFullyRegistered 
            });
            
            if (isFullyRegistered) {
                console.log('User is fully registered - blocking signup');
                return { success: false, error: 'An account with this email already exists.' };
            } else {
                // User exists but is incomplete - update the existing record
                console.log('User is incomplete - updating record...');
                
                try {
                    const hashedPassword = await bcrypt.hash(password, 10);
                    const fullName = `${firstName} ${lastName}`;
                    
                    const updateResult = await usersCollection.updateOne(
                        { _id: existingUser._id },
                        {
                            $set: {
                                password: hashedPassword,
                                name: fullName,
                                firstName,
                                lastName,
                                restaurantId: restaurantId,
                                emailVerified: new Date(),
                                verified: true,
                                updatedAt: new Date()
                            },
                            $unset: {
                                verificationToken: ""
                            }
                        }
                    );
                    
                    console.log('Update result:', {
                        acknowledged: updateResult.acknowledged,
                        modifiedCount: updateResult.modifiedCount
                    });
                    
                    if (updateResult.modifiedCount === 0) {
                        console.error('Failed to update existing user record');
                        return { success: false, error: 'Failed to complete registration. Please try again.' };
                    }
                    
                    console.log('Successfully updated user registration');
                    
                    // Log the user in immediately
                    const cookieStore = await cookies();
                    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
                    session.isLoggedIn = true;
                    session.username = email; // FIXED: Use email instead of fullName
                    session.displayName = fullName;
                    session.firstName = firstName;
                    session.lastName = lastName;
                    session.role = 'customer';
                    await session.save();
                    
                    return { success: true };
                    
                } catch (updateError) {
                    console.error('Error updating user:', updateError);
                    return { success: false, error: 'Database error occurred. Please try again.' };
                }
            }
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
            restaurantId: restaurantId, // Save restaurant ID directly on user
            createdAt: new Date(),
        };

        const result = await usersCollection.insertOne(newUser);
        
        if (!result.acknowledged) {
            return { success: false, error: 'Failed to create user account.' };
        }
        
        // Log the user in immediately
        session.isLoggedIn = true;
        session.username = email; // FIXED: Use email instead of fullName
        session.displayName = fullName;
        session.firstName = firstName;
        session.lastName = lastName;
        session.role = 'customer';
        await session.save();

        return { success: true };
        
    } catch (e) {
        console.error(e);
        return { success: false, error: 'An unexpected server error occurred.' };
    }
}

export async function checkUserExistsAction(email: string): Promise<{ exists: boolean; hasPassword?: boolean; error?: string }> {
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
      
      if (!user) {
          return { exists: false };
      }

      // Check if user is verified/activated
      const isVerified = user.emailVerified || !user.verificationToken;
      
      if (!isVerified) {
          // User exists but is not verified - treat as "doesn't exist" so they can complete signup
          return { exists: false };
      }

      return { 
          exists: true, 
          hasPassword: !!user.password // Check if user has a password
      };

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
    console.log('🟠 customerLoginAction called with:', data);
    
    const validatedFields = CustomerLoginSchema.safeParse(data);
    if (!validatedFields.success) {
        console.log('🔴 Validation failed:', validatedFields.error);
        return { success: false, error: 'Invalid login data.' };
    }
  
    const { email, password } = validatedFields.data;
    console.log('🟠 Looking up user:', email);
    
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');
  
    const user = await usersCollection.findOne({ email, role: 'customer' });
    console.log('🟠 Found user:', user ? 'YES' : 'NO');
    
    if (!user) {
        return { success: false, error: 'Invalid credentials.' };
    }
  
    console.log('🟠 User addresses:', user.addresses?.length || 0);
    alert(`DEBUG: Found user with ${user.addresses?.length || 0} addresses`);
  
    if (!user.password) {
        return { success: false, error: 'Account was created without a password. Please sign up again.' };
    }
  
    if (!(await bcrypt.compare(password, user.password))) {
        return { success: false, error: 'Invalid credentials.' };
    }
    
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
    session.isLoggedIn = true;
    session.username = user.email; // Use email for consistency with address lookup
    session.role = 'customer';
    session.displayName = user.name;
    session.firstName = user.firstName;
    session.lastName = user.lastName;
    session.phoneNumber = user.phoneNumber;
    
    // LOAD ADDRESSES INTO SESSION
    if (user.addresses && Array.isArray(user.addresses)) {
        session.addresses = user.addresses;
        console.log('🟠 Loaded addresses into session:', session.addresses.length);
        alert(`SUCCESS: Loaded ${session.addresses.length} addresses into session`);
    } else {
        console.log('🔴 No addresses found to load');
        alert('WARNING: No addresses found in database');
    }
    
    // Legacy address support
    if (user.address) {
        session.address = user.address;
    }
    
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

        session.displayName = fullName; // FIXED: Update displayName instead of username
        session.firstName = firstName;
        session.lastName = lastName;
        session.phoneNumber = phoneNumber;
        await session.save();

        revalidatePath('/account');
        return { success: true };
    } catch (e: any) {
        console.error(e);
        return { success: false, error: 'Failed to update details.' };
    }
}

// UPDATED VERIFY EMAIL ACTION - This fixes the name issue
export async function verifyEmailAction(
  token: string, 
  firstName?: string, 
  lastName?: string
): Promise<{ success: boolean; message: string; email?: string }> {
  noStore();
  if (!token) return { success: false, message: 'No verification token provided.' };

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    
    // Get all users with verification tokens (since tokens are hashed)
    const usersWithTokens = await usersCollection.find({ 'verificationToken.token': { $exists: true } }).toArray();
    
    let userToVerify = null;
    for (const user of usersWithTokens) {
      if (await bcrypt.compare(token, user.verificationToken.token)) {
        userToVerify = user;
        break;
      }
    }

    if (!userToVerify) {
      return { success: false, message: 'This verification link is invalid.' };
    }

    if (new Date() > new Date(userToVerify.verificationToken.expires)) {
       await usersCollection.updateOne({ _id: userToVerify._id }, { $unset: { verificationToken: '' } });
       return { success: false, message: 'This verification link has expired. Please try signing up again.' };
    }
    
    // Use provided names or fall back to stored data
    const userData = userToVerify.verificationToken.userData;
    const finalFirstName = firstName || userData.firstName || 'User';
    const finalLastName = lastName || userData.lastName || 'User';
    const fullName = `${finalFirstName} ${finalLastName}`;
    
    // Update user with verification and proper name, including restaurant ID
    await usersCollection.updateOne(
      { _id: userToVerify._id },
      { 
        $set: { 
          emailVerified: new Date(),
          name: fullName,
          firstName: finalFirstName,
          lastName: finalLastName,
          role: 'customer',
          restaurantId: userData.restaurantId // Save the restaurant ID to the user
        },
        $unset: { verificationToken: '' }
      }
    );
    
    // Log the user in with the correct session setup
    session.isLoggedIn = true;
    session.username = userToVerify.email; // FIXED: Use email instead of fullName
    session.displayName = fullName;
    session.firstName = finalFirstName;
    session.lastName = finalLastName;
    session.role = 'customer';
    await session.save();

    return { 
      success: true, 
      message: 'Your email has been successfully verified! You are now logged in.',
      email: userToVerify.email
    };
  } catch (error) {
    console.error('Email verification error:', error);
    return { success: false, message: 'An unexpected error occurred during verification.' };
  }
}

export async function sendVerificationEmailAction(data: z.infer<typeof SendVerificationSchema>) {
  noStore();
  const validatedFields = SendVerificationSchema.safeParse(data);
  if (!validatedFields.success) {
    return { success: false, error: 'Invalid data.' };
  }

  const { email, firstName, lastName, restaurantId } = validatedFields.data;

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    // Check if user already exists
    const existingUser = await usersCollection.findOne({ email, role: 'customer' });
    if (existingUser) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    // Generate verification token
    const token = randomBytes(32).toString('hex');
    const verificationToken = {
      token: await bcrypt.hash(token, 10),
      expires: new Date(Date.now() + 3600000), // 1 hour
      userData: {
        email,
        firstName,
        lastName,
        restaurantId,
        role: 'customer'
      }
    };

    // Store verification token with restaurant ID (we'll create the user after verification)
    await usersCollection.insertOne({
      email,
      role: 'customer',
      verificationToken: {
        ...verificationToken,
        restaurantId // Store the restaurant ID they were on when signing up
      },
      verified: false,
      createdAt: new Date(),
    });

    // Send verification email - take them back to the same restaurant page
    const verificationUrl = `https://deegwa.com/${restaurantId}?verify=${token}`;
    const { subject, text } = emailTemplates.verification(firstName, verificationUrl);
    await sendEmail({ to: email, subject, text });

    return { success: true, token };
  } catch (error) {
    console.error('Email verification sending error:', error);
    return { success: false, error: 'Failed to send verification email.' };
  }
}

export async function sendPasswordlessLoginAction(email: string, restaurantId: number): Promise<{ success: boolean; error?: string }> {
  noStore();
  
  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    // Find the user
    const user = await usersCollection.findOne({ email, role: 'customer' });
    if (!user) {
      return { success: false, error: 'User not found.' };
    }

    // Generate login token
    const token = randomBytes(32).toString('hex');
    const loginToken = {
      token: await bcrypt.hash(token, 10),
      expires: new Date(Date.now() + 3600000), // 1 hour
    };

    // Store the login token
    await usersCollection.updateOne(
      { _id: user._id },
      { $set: { loginToken } }
    );

    // Send login email - take them back to the same restaurant page
    const loginUrl = `https://deegwa.com/${restaurantId}?login=${token}`;
    const { subject, text } = emailTemplates.passwordlessLogin(user.firstName || user.name || 'User', loginUrl);
    await sendEmail({ to: email, subject, text });

    return { success: true };
  } catch (error) {
    console.error('Passwordless login error:', error);
    return { success: false, error: 'Failed to send login link.' };
  }
}

export async function verifyLoginTokenAction(token: string): Promise<{ success: boolean; message: string; email?: string }> {
  noStore();
  if (!token) return { success: false, message: 'No login token provided.' };

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    
    // Get all users with login tokens (since tokens are hashed)
    const usersWithTokens = await usersCollection.find({ 'loginToken.token': { $exists: true } }).toArray();
    
    let userToLogin = null;
    for (const user of usersWithTokens) {
      if (await bcrypt.compare(token, user.loginToken.token)) {
        userToLogin = user;
        break;
      }
    }

    if (!userToLogin) {
      return { success: false, message: 'This login link is invalid or has already been used.' };
    }

    if (new Date() > new Date(userToLogin.loginToken.expires)) {
       await usersCollection.updateOne({ _id: userToLogin._id }, { $unset: { loginToken: '' } });
       return { success: false, message: 'This login link has expired. Please request a new one.' };
    }
    
    // Remove the login token (one-time use)
    await usersCollection.updateOne(
      { _id: userToLogin._id },
      { $unset: { loginToken: '' } }
    );
    
    // Log the user in
    session.isLoggedIn = true;
    session.username = userToLogin.email; // FIXED: Use email instead of name
    session.displayName = userToLogin.name;
    session.firstName = userToLogin.firstName;
    session.lastName = userToLogin.lastName;
    session.phoneNumber = userToLogin.phoneNumber;
    session.role = 'customer';
    if (userToLogin.address) {
        session.address = userToLogin.address;
    }
    await session.save();

    return { 
      success: true, 
      message: 'You have been successfully logged in!',
      email: userToLogin.email
    };
  } catch (error) {
    console.error('Login token verification error:', error);
    return { success: false, message: 'An unexpected error occurred during login.' };
  }
}

export async function getEmailFromVerificationToken(token: string): Promise<{ success: boolean; email?: string; error?: string }> {
  noStore();
  if (!token) return { success: false, error: 'No verification token provided.' };

  try {
    const usersCollection = (await clientPromise).db('Deegwa').collection('users');
    
    // Get all users with verification tokens (since tokens are hashed)
    const usersWithTokens = await usersCollection.find({ 'verificationToken.token': { $exists: true } }).toArray();
    
    for (const user of usersWithTokens) {
      if (user.verificationToken?.token) {
        const isValid = await bcrypt.compare(token, user.verificationToken.token);
        
        if (isValid) {
          // Check if token hasn't expired
          if (user.verificationToken.expires && new Date() > user.verificationToken.expires) {
            return { success: false, error: 'Verification token has expired.' };
          }
          
          // Return the email without modifying the user record
          return { success: true, email: user.email };
        }
      }
    }
    
    return { success: false, error: 'Invalid verification token.' };
  } catch (error) {
    console.error('Get email from token error:', error);
    return { success: false, error: 'Server error occurred.' };
  }
}

const AddressSchema = z.object({
  address: z.string().min(1, 'Address is required.'),
  unit: z.string().optional(),
  roomNumber: z.string().optional(),
  postcode: z.string().min(1, 'Postcode is required.'),
});
const MultipleAddressSchema = z.object({
  address: z.string().min(1, 'Address is required.'),
  unit: z.string().optional(),
  roomNumber: z.string().optional(),
  postcode: z.string().min(1, 'Postcode is required.'),
  type: z.enum(['home', 'work', 'other']).default('home'),
  label: z.string().optional(),
  isDefault: z.boolean().default(false),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export async function updateUserAddressAction(data: z.infer<typeof AddressSchema>) {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  if (!session.isLoggedIn || session.role !== 'customer') {
      return { success: false, error: 'Unauthorized' };
  }

  const validatedFields = AddressSchema.safeParse(data);
  if (!validatedFields.success) {
      const errors = validatedFields.error.flatten().fieldErrors;
      const firstError = Object.values(errors)[0]?.[0] || 'Invalid address data.';
      return { success: false, error: firstError };
  }

  try {
      const address = validatedFields.data;
      
      const mongo = await clientPromise;
      const db = mongo.db('Deegwa');
      const usersCollection = db.collection('users');
      
      // Debug: Let's see what's in the session
      console.log('Session data:', {
        username: session.username,
        isLoggedIn: session.isLoggedIn,
        role: session.role
      });

      // Debug: Let's see if we can find the user
      const user = await usersCollection.findOne({ email: session.username, role: 'customer' });
      console.log('Found user:', user ? 'YES' : 'NO');
      if (user) {
        console.log('User details:', { email: user.email, role: user.role });
      }

      const result = await usersCollection.updateOne(
        { email: session.username, role: 'customer' },
        { $set: { address } }
      );

      if (result.matchedCount === 0) {
          return { success: false, error: 'User not found.' };
      }

      // Update session with the new address
      session.address = address;
      await session.save();

      return { success: true };
  } catch (e: any) {
      console.error('Error saving address:', e);
      return { success: false, error: 'Failed to save address.' };
  }
}
// REPLACE the stub functions at the end of your auth.actions.ts with these complete implementations:

export async function addUserAddressAction(data: z.infer<typeof MultipleAddressSchema>) {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  
  if (!session.isLoggedIn || session.role !== 'customer') {
    return { success: false, error: 'Unauthorized' };
  }

  const validatedFields = MultipleAddressSchema.safeParse(data);
  if (!validatedFields.success) {
    const errors = validatedFields.error.flatten().fieldErrors;
    const firstError = Object.values(errors)[0]?.[0] || 'Invalid address data.';
    return { success: false, error: firstError };
  }

  try {
    const addressData = validatedFields.data;
    const newAddress = {
      id: randomBytes(16).toString('hex'), // Generate unique ID
      ...addressData,
    };

    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    // Get current user to check existing addresses
    const user = await usersCollection.findOne({ email: session.username, role: 'customer' });
    if (!user) {
      return { success: false, error: 'User not found.' };
    }

    let addresses = user.addresses || [];

    // If this is set as default, unset other defaults
    if (addressData.isDefault) {
      addresses = addresses.map((addr: any) => ({ ...addr, isDefault: false }));
    }

    // If this is the first address, make it default
    if (addresses.length === 0) {
      newAddress.isDefault = true;
    }

    addresses.push(newAddress);

    const result = await usersCollection.updateOne(
      { email: session.username, role: 'customer' },
      { $set: { addresses } }
    );

    if (result.matchedCount === 0) {
      return { success: false, error: 'Failed to add address.' };
    }

    // Update session
    session.addresses = addresses;
    await session.save();

    return { success: true, address: newAddress };
  } catch (error) {
    console.error('Error adding address:', error);
    return { success: false, error: 'Failed to add address. Please try again.' };
  }
}

export async function updateUserAddressAction_Multiple(addressId: string, data: z.infer<typeof MultipleAddressSchema>) {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  
  if (!session.isLoggedIn || session.role !== 'customer') {
    return { success: false, error: 'Unauthorized' };
  }

  const validatedFields = MultipleAddressSchema.safeParse(data);
  if (!validatedFields.success) {
    const errors = validatedFields.error.flatten().fieldErrors;
    const firstError = Object.values(errors)[0]?.[0] || 'Invalid address data.';
    return { success: false, error: firstError };
  }

  try {
    const addressData = validatedFields.data;
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ email: session.username, role: 'customer' });
    if (!user) {
      return { success: false, error: 'User not found.' };
    }

    let addresses = user.addresses || [];
    const addressIndex = addresses.findIndex((addr: any) => addr.id === addressId);
    
    if (addressIndex === -1) {
      return { success: false, error: 'Address not found.' };
    }

    // If this is set as default, unset other defaults
    if (addressData.isDefault) {
      addresses = addresses.map((addr: any, index: number) => 
        index === addressIndex ? addr : { ...addr, isDefault: false }
      );
    }

    // Update the specific address
    addresses[addressIndex] = { ...addresses[addressIndex], ...addressData };

    const result = await usersCollection.updateOne(
      { email: session.username, role: 'customer' },
      { $set: { addresses } }
    );

    if (result.matchedCount === 0) {
      return { success: false, error: 'Failed to update address.' };
    }

    // Update session
    session.addresses = addresses;
    await session.save();

    return { success: true };
  } catch (error) {
    console.error('Error updating address:', error);
    return { success: false, error: 'Failed to update address. Please try again.' };
  }
}

export async function deleteUserAddressAction(addressId: string) {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  
  if (!session.isLoggedIn || session.role !== 'customer') {
    return { success: false, error: 'Unauthorized' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ email: session.username, role: 'customer' });
    if (!user) {
      return { success: false, error: 'User not found.' };
    }

    let addresses = user.addresses || [];
    const addressToDelete = addresses.find((addr: any) => addr.id === addressId);
    
    if (!addressToDelete) {
      return { success: false, error: 'Address not found.' };
    }

    // Remove the address
    addresses = addresses.filter((addr: any) => addr.id !== addressId);

    // If we deleted the default address and there are other addresses, make the first one default
    if (addressToDelete.isDefault && addresses.length > 0) {
      addresses[0].isDefault = true;
    }

    const result = await usersCollection.updateOne(
      { email: session.username, role: 'customer' },
      { $set: { addresses } }
    );

    if (result.matchedCount === 0) {
      return { success: false, error: 'Failed to delete address.' };
    }

    // Update session
    session.addresses = addresses;
    await session.save();

    return { success: true };
  } catch (error) {
    console.error('Error deleting address:', error);
    return { success: false, error: 'Failed to delete address. Please try again.' };
  }
}

export async function setDefaultAddressAction(addressId: string) {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  
  if (!session.isLoggedIn || session.role !== 'customer') {
    return { success: false, error: 'Unauthorized' };
  }

  try {
    const mongo = await clientPromise;
    const db = mongo.db('Deegwa');
    const usersCollection = db.collection('users');

    const user = await usersCollection.findOne({ email: session.username, role: 'customer' });
    if (!user) {
      return { success: false, error: 'User not found.' };
    }

    let addresses = user.addresses || [];
    
    // Set all addresses to non-default, then set the specified one as default
    addresses = addresses.map((addr: any) => ({
      ...addr,
      isDefault: addr.id === addressId
    }));

    const result = await usersCollection.updateOne(
      { email: session.username, role: 'customer' },
      { $set: { addresses } }
    );

    if (result.matchedCount === 0) {
      return { success: false, error: 'Failed to set default address.' };
    }

    // Update session
    session.addresses = addresses;
    await session.save();

    return { success: true };
  } catch (error) {
    console.error('Error setting default address:', error);
    return { success: false, error: 'Failed to set default address. Please try again.' };
  }
}