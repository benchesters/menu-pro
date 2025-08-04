'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeft, Loader2, Mail, Lock, User, X, CheckCircle, ExternalLink, Check, Shield, Smartphone } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { signIn } from 'next-auth/react';
import { checkUserExistsAction, registerUserAction, customerLoginAction, sendVerificationEmailAction, verifyEmailAction, sendPasswordlessLoginAction } from '@/lib/actions/auth.actions';

const EmailCheckSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
});

const LoginSchema = z.object({
  password: z.string().min(1, 'Password is required.'),
});

const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const RegisterUserSchema = z.object({
  email: z.string().email(),
  password: passwordSchema,
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  restaurantId: z.number(),
});

const CompleteProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  usePassword: z.boolean(),
  password: passwordSchema.optional(),
});

const PasswordlessSignUpSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
});

// Fixed schema for password signup
const ProfileCompletionSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  password: z.string().optional(),
}).refine((data) => {
  // If password is provided, it must meet the password requirements
  if (data.password && data.password.length > 0) {
    return passwordSchema.safeParse(data.password).success;
  }
  return true;
}, {
  message: "Password must meet requirements",
  path: ["password"]
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
  initialView?: 'welcome' | 'complete_profile';
  verifyToken?: string;
  userEmail?: string;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId, initialView = 'welcome', verifyToken = '', userEmail = '' }: AuthModalProps) {
  const [view, setView] = useState<'welcome' | 'email_check' | 'login' | 'verify_prompt' | 'email_sent' | 'complete_profile' | 'passwordless_login'>('welcome');
  const [email, setEmail] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const [verificationData, setVerificationData] = useState<{ token: string; restaurantId: number } | null>(null);
  const [verificationToken, setVerificationToken] = useState<string>('');
  const [loginLinkSent, setLoginLinkSent] = useState(false);

  useEffect(() => {
      if (isOpen) {
          setView(initialView);
          setError('');
          setEmail(userEmail || '');
          setVerificationToken(verifyToken);
          setLoginLinkSent(false); // Reset login link state when modal opens
      }
  }, [isOpen, initialView, userEmail, verifyToken]);

  const SocialButton = ({ provider, icon, children, className, onClick }: { 
    provider: string, 
    icon: React.ReactNode, 
    children: React.ReactNode, 
    className?: string,
    onClick?: () => void
  }) => {
    const baseClasses = "w-full h-12 text-base justify-center gap-3 flex items-center rounded-md px-3 font-medium transition-colors";
    
    return (
      <button onClick={onClick} className={`${baseClasses} border border-input bg-background hover:bg-accent hover:text-accent-foreground ${className}`}>
        {icon}
        {children}
      </button>
    );
  };
  
  const GoogleIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="none" d="M1 1h22v22H1z"/></svg>
  );

  const FacebookIcon = () => (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
  );

  const AppleIcon = () => (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M16.155 4.885C15.013 3.824 13.427 3.5 12.27 3.5c-1.652 0-3.111.83-4.148 2.153-1.218 1.55-2.238 3.844-2.022 6.13.208 2.203 1.531 4.39 3.046 5.646.992.83 2.152 1.455 3.52 1.455.22 0 .44-.027.659-.081.992-.234 1.848-.962 2.519-1.876.8-.95 1.155-2.052 1.155-3.136 0-2.08-1.28-3.753-3.134-4.649-.133.207-.26.42-.38.632-.56.933-.872 1.953-.872 3.004 0 1.026.313 2.046.873 2.98.08.134.16.26.253.38.22.287.533.474.887.474.287 0 .56-.107.773-.32.08-.08.147-.174.207-.26.586-.8.92-1.78.92-2.825.001-1.125-.333-2.227-.92-3.185l-.053-.08c-.427-.639-.56-1.425-.353-2.198M13.257.066C11.597.14 10.02.83 9.002 2.053c-.347.42-.64.88-.88 1.36-.26.507-.467 1.053-.594 1.638-.133.56-.146 1.133-.026 1.693.12.56.36 1.1.72 1.613.346.506.786 1.026 1.332 1.412.374.26.774.494 1.2.68.22.093.44.18.66.26.234.08.474.153.72.213.246.06.506.094.766.094 1.293 0 2.493-.533 3.33-1.425.866-.893 1.36-2.12 1.36-3.41 0-1.786-1.146-3.37-2.73-3.953-1.027-.373-2.134-.347-3.13-.08Z"/></svg>
  );

  const handleSocialLogin = (provider: string) => {
    signIn(provider, { 
      callbackUrl: `/${restaurantId}`,
      redirect: true 
    });
  };

  const WelcomeView = () => (
    <>
      <DialogTitle className="text-4xl font-bold text-center">Welcome!</DialogTitle>
      <p className="text-muted-foreground text-center -mt-2">Sign up or log in to continue</p>
      <div className="flex flex-col gap-3 pt-6">
        <SocialButton 
          provider="facebook" 
          onClick={() => handleSocialLogin('facebook')}
          icon={<FacebookIcon />} 
          className="bg-[#1877F2] text-white hover:bg-[#1877F2]/90 border-[#1877F2]"
        >
          Continue with Facebook
        </SocialButton>
        <SocialButton 
          provider="google" 
          onClick={() => handleSocialLogin('google')}
          icon={<GoogleIcon />}
        >
          Continue with Google
        </SocialButton>
        <SocialButton 
          provider="apple" 
          icon={<AppleIcon />} 
          className="bg-black text-white hover:bg-black/90"
        >
          Continue with Apple
        </SocialButton>
      </div>
      <div className="flex items-center gap-4 my-4">
        <Separator className="flex-1" />
        <span className="text-muted-foreground text-sm">or</span>
        <Separator className="flex-1" />
      </div>
      <div className="space-y-3">
         <Button className="w-full h-12 text-base font-semibold" onClick={() => setView('email_check')}>Log in</Button>
         <Button variant="outline" className="w-full h-12 text-base font-semibold" onClick={() => setView('email_check')}>Sign up</Button>
      </div>
    </>
  );

  // Step 1: Email Check
  const EmailCheckView = () => {
    const emailForm = useForm<z.infer<typeof EmailCheckSchema>>({
      resolver: zodResolver(EmailCheckSchema),
      defaultValues: { email: '' },
    });

    const handleSubmit = async (data: z.infer<typeof EmailCheckSchema>) => {
      setIsPending(true);
      setError('');
      setEmail(data.email);
      
      try {
        const result = await checkUserExistsAction(data.email);
        if (result.error) {
          setError(result.error);
        } else {
          if (result.exists) {
            // Check if user has a password or is passwordless
            if (result.hasPassword) {
              setView('login');
            } else {
              setView('passwordless_login');
            }
          } else {
            setView('verify_prompt');
          }
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      }
      setIsPending(false);
    };

    return (
      <>
        <DialogTitle className="sr-only">Enter Email</DialogTitle>
        <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('welcome')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
        </div>
         <div className="text-center space-y-4">
            <div className="inline-block bg-pink-100 p-3 rounded-full">
                <div className="inline-block bg-pink-200 p-3 rounded-full">
                    <Mail className="h-8 w-8 text-primary" />
                </div>
            </div>
            <h2 className="text-3xl font-bold">What's your email?</h2>
            <p className="text-muted-foreground">We'll check if you have an account</p>
         </div>

        <Form {...emailForm}>
            <form onSubmit={emailForm.handleSubmit(handleSubmit)} className="space-y-4 mt-8">
                <FormField control={emailForm.control} name="email" render={({ field }) => (
                    <FormItem className="floating-label-input">
                        <div className="relative control-wrapper">
                          <FormControl>
                            <Input placeholder=" " {...field} />
                          </FormControl>
                          <Label className="label pointer-events-none">Email</Label>
                        </div>
                        <FormMessage className="pt-1 pl-3" />
                    </FormItem>
                )} />
                {error && <p className="text-sm text-destructive pl-3">{error}</p>}
                <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Continue
                </Button>
            </form>
        </Form>
      </>
    );
  };

  // Passwordless Login View - "Good to see you again!"
  const PasswordlessLoginView = () => {
    const handleSendLoginLink = async () => {
      setIsPending(true);
      setError('');
      
      try {
        const result = await sendPasswordlessLoginAction(email, restaurantId);
        if (result.success) {
          setLoginLinkSent(true);
          setError('');
        } else {
          setError(result.error || 'Failed to send login link.');
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    return (
      <>
        <DialogTitle className="sr-only">Passwordless Login</DialogTitle>
        <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
        </div>
        <div className="text-center space-y-6">
            <div className="inline-block bg-blue-100 p-3 rounded-full">
                <div className="inline-block bg-blue-200 p-3 rounded-full">
                    <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-6 6c-2.22 0-4.22-.77-5.81-2.05L12 10l-3.19 3.95A6 6 0 016 9a6 6 0 016-6 2 2 0 012 2z" />
                    </svg>
                </div>
            </div>
            <div className="space-y-2">
                <h2 className="text-3xl font-bold">Good to see you again!</h2>
                <div className="space-y-1">
                  <p className="text-gray-600">We'll send a login link to</p>
                  <p className="font-semibold text-gray-900">{email}</p>
                  <p className="text-gray-600">Check your email, click the link, and you're in.</p>
                </div>
            </div>
            
            {loginLinkSent && (
              <p className="text-sm text-green-600 font-medium">Login link sent! Check your email.</p>
            )}
            
            <Button 
              onClick={handleSendLoginLink}
              className={`w-full h-14 text-base font-semibold rounded-xl ${loginLinkSent ? 'bg-gray-400' : ''}`}
              disabled={isPending || loginLinkSent}
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loginLinkSent ? 'Login link sent!' : 'Send a login link'}
            </Button>
        </div>
      </>
    );
  };

  // Complete Profile View (Step 5 & 6)
  const CompleteProfileView = () => {
    console.log('=== CompleteProfileView Debug ===');
    console.log('email state:', email);
    console.log('email length:', email?.length);
    console.log('================================');
    const [usePasswordless, setUsePasswordless] = useState(true);
    
    const completeForm = useForm<z.infer<typeof ProfileCompletionSchema>>({
      resolver: zodResolver(ProfileCompletionSchema),
      defaultValues: { firstName: '', lastName: '', password: '' },
    });

    const handleCompleteProfile = async (data: z.infer<typeof ProfileCompletionSchema>) => {
      setIsPending(true);
      setError('');

      try {
        if (usePasswordless) {
          // Complete passwordless signup with the actual names from the form
          const result = await verifyEmailAction(verificationToken, data.firstName, data.lastName);
          if (result.success) {
            // Set email if we got it from verification
            if (result.email && !email) {
              setEmail(result.email);
            }
            // User is now logged in with correct name, close modal and reload
            onOpenChange(false);
            window.location.reload();
          } else {
            setError(result.message || 'Verification failed. Please try again.');
          }
        } else {
          // Handle password signup using registerUserAction
          if (!data.password || data.password.trim() === '') {
            setError('Password is required when not using passwordless signup.');
            return;
          }
          
          // Validate password meets requirements
          const passwordValidation = passwordSchema.safeParse(data.password);
          if (!passwordValidation.success) {
            setError(passwordValidation.error.errors[0].message);
            return;
          }
          // Add this debugging code temporarily
console.log('=== DEBUG REGISTRATION DATA ===');
console.log('email:', email, typeof email);
console.log('password:', data.password, typeof data.password);
console.log('firstName:', data.firstName, typeof data.firstName);
console.log('lastName:', data.lastName, typeof data.lastName);
console.log('restaurantId (original):', restaurantId, typeof restaurantId);
console.log('restaurantId (converted):', Number(restaurantId), typeof Number(restaurantId));
console.log('================================');
          
console.log('About to call registerUserAction with:', {
  email: email,
  password: data.password,
  firstName: data.firstName,
  lastName: data.lastName,
  restaurantId: Number(restaurantId)
});

const result = await registerUserAction({
  email: email,  // Add this line!
  password: data.password,
  firstName: data.firstName,
  lastName: data.lastName,
  restaurantId: Number(restaurantId)
});
console.log('registerUserAction result:', result);

if (result.success) {
  // User is now registered and logged in
  onOpenChange(false);
  window.location.reload();
} else {
  console.error('Registration failed with:', result);
  setError(result.error || 'Registration failed. Please try again.');
}
        }
      } catch (err) {
        console.error('Complete profile error:', err);
        setError('An error occurred. Please try again.');
      }

      setIsPending(false);
    };

    return (
      <>
        <DialogTitle className="sr-only">Complete Profile</DialogTitle>
        <div className="text-center space-y-6">
          <div className="inline-block bg-pink-100 p-3 rounded-full">
            <div className="inline-block bg-pink-200 p-3 rounded-full">
              <Smartphone className="h-8 w-8 text-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-gray-900">Let's get you started!</h1>
            <p className="text-gray-600">
              First, let's create your Deegwa account with{' '}
              <span className="font-semibold text-gray-900">{email}</span>
            </p>
          </div>
        </div>

        <Form {...completeForm}>
          <form onSubmit={completeForm.handleSubmit(handleCompleteProfile)} className="space-y-6 mt-8">
            {/* Name Fields */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={completeForm.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        placeholder="First name"
                        className="h-14 text-base border-gray-300 rounded-xl"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={completeForm.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        placeholder="Last name"
                        className="h-14 text-base border-gray-300 rounded-xl"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Password Field - only show when checkbox is unchecked */}
            {!usePasswordless && (
              <FormField
                control={completeForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Password (min 8 chars, 1 upper, 1 lower, 1 number)"
                        className="h-14 text-base border-gray-300 rounded-xl"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Checkbox - Always show, but behavior changes based on state */}
            {usePasswordless ? (
              // When passwordless is selected - show checked box with benefits
              <div className="bg-gray-50 p-4 rounded-xl space-y-3">
                <div className="flex items-center space-x-3">
                  <div 
                    className="w-6 h-6 bg-black rounded-md flex items-center justify-center cursor-pointer"
                    onClick={() => setUsePasswordless(false)}
                  >
                    <Check className="h-4 w-4 text-white" />
                  </div>
                  <span 
                    className="font-medium text-gray-900 cursor-pointer"
                    onClick={() => setUsePasswordless(false)}
                  >
                    Continue without a password
                  </span>
                </div>
                
                <div className="space-y-2 ml-9">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="h-4 w-4 text-green-600" />
                    <span>No need to remember your password</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="h-4 w-4 text-green-600" />
                    <span>Log in using your email</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="h-4 w-4 text-green-600" />
                    <span>Fast, reliable & secure experience every time</span>
                  </div>
                </div>
              </div>
            ) : (
              // When password is selected - show unchecked box only
              <div className="flex items-center space-x-3">
                <div 
                  className="w-6 h-6 bg-gray-300 rounded-md flex items-center justify-center cursor-pointer"
                  onClick={() => setUsePasswordless(true)}
                >
                  {/* Empty checkbox */}
                </div>
                <span 
                  className="font-medium text-gray-900 cursor-pointer"
                  onClick={() => setUsePasswordless(true)}
                >
                  Continue without a password
                </span>
              </div>
            )}

            {error && <p className="text-sm text-red-600">{error}</p>}

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-14 text-base font-semibold rounded-xl"
              disabled={isPending}
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create account
            </Button>
          </form>
        </Form>
      </>
    );
  };

  // Step 2: Verify Email Prompt
  const VerifyPromptView = () => {
    const handleSendVerification = async () => {
      setIsPending(true);
      setError('');
      
      try {
        // Send verification email with placeholder names (will be filled later)
        const result = await sendVerificationEmailAction({
          email: email,
          firstName: 'User', // Placeholder - will be updated later
          lastName: 'User',  // Placeholder - will be updated later
          restaurantId: restaurantId
        });

        if (result.success) {
          setVerificationData({ token: result.token || '', restaurantId });
          setView('email_sent');
        } else {
          setError(result.error || 'Failed to send verification email');
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    return (
      <>
        <DialogTitle className="sr-only">Verify Email</DialogTitle>
        <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
        </div>
        <div className="text-center space-y-6">
            <div className="inline-block bg-blue-100 p-3 rounded-full">
                <div className="inline-block bg-blue-200 p-3 rounded-full">
                    <Shield className="h-8 w-8 text-blue-600" />
                </div>
            </div>
            <div className="space-y-2">
                <h2 className="text-3xl font-bold">Verify your email address to get started</h2>
                <p className="text-muted-foreground">This helps us mitigate fraud and keep your personal data safe</p>
            </div>
            
            {error && <p className="text-sm text-destructive">{error}</p>}
            
            <Button 
                onClick={handleSendVerification} 
                className="w-full h-12 text-base font-semibold" 
                disabled={isPending}
            >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send verification email
            </Button>
        </div>
      </>
    );
  };

  // Step 3: Email Sent Confirmation
  const EmailSentView = () => (
    <>
        <DialogTitle className="sr-only">Email Sent</DialogTitle>
        <div className="text-center space-y-6">
            <div className="flex items-center justify-center">
                <div className="flex items-center justify-center h-16 w-16 rounded-full bg-green-100 text-green-700">
                    <CheckCircle className="h-8 w-8" />
                </div>
            </div>
            <div className="space-y-2">
                <h2 className="text-2xl font-bold">We've sent a verification link to</h2>
                <p className="text-lg font-medium text-primary">{email}</p>
                <p className="text-muted-foreground text-sm">Please click the verification link in your inbox</p>
            </div>
            
            {process.env.NODE_ENV === 'development' && verificationData && (
                <div className="p-4 bg-blue-500/10 rounded-md border border-blue-500/20">
                    <p className="text-sm text-blue-800 text-left">
                        Development mode: Click the link below instead of checking email
                    </p>
                    <div className="mt-2 text-left">
                        <Link 
                            href={`/verify-signup?token=${verificationData.token}`}
                            className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                            onClick={() => onOpenChange(false)}
                        >
                            Complete your profile <ExternalLink className="ml-1.5 h-4 w-4"/>
                        </Link>
                    </div>
                </div>
            )}
            
            <Button onClick={() => onOpenChange(false)} className="w-full h-12 text-base font-semibold">
                Got it
            </Button>
        </div>
    </>
  );

  // Login view for existing users
  const LoginView = () => {
    const [password, setPassword] = useState('');
    const [showPasswordlessLogin, setShowPasswordlessLogin] = useState(false);
    
    const loginForm = useForm<z.infer<typeof LoginSchema>>({
      resolver: zodResolver(LoginSchema),
      defaultValues: { password: '' },
    });

    const handleSubmit = async (data: z.infer<typeof LoginSchema>) => {
      setIsPending(true);
      setError('');
      
      try {
        const result = await customerLoginAction({
          email: email,
          password: data.password
        });
        
        if(result.success) {
            onOpenChange(false);
            window.location.reload();
        } else {
            // Check if error is about passwordless account
            if (result.error?.includes('Account was created without a password')) {
              setShowPasswordlessLogin(true);
            } else {
              setError(result.error || 'An unknown error occurred.');
            }
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    const handleSendLoginLink = async () => {
      setIsPending(true);
      setError('');
      
      try {
        const result = await sendPasswordlessLoginAction(email, restaurantId);
        if (result.success) {
          setLoginLinkSent(true);
          setError('');
        } else {
          setError(result.error || 'Failed to send login link.');
        }
      } catch (err) {
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    // Show passwordless login screen
    if (showPasswordlessLogin) {
      return (
        <>
          <DialogTitle className="sr-only">Passwordless Login Alternative</DialogTitle>
          <div className="flex items-center justify-between mb-4">
              <Button variant="ghost" size="icon" onClick={() => setShowPasswordlessLogin(false)} className="h-8 w-8 -ml-2">
                  <ArrowLeft className="h-5 w-5" />
              </Button>
          </div>
          <div className="text-center space-y-6">
              <div className="inline-block bg-blue-100 p-3 rounded-full">
                  <div className="inline-block bg-blue-200 p-3 rounded-full">
                      <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-6 6c-2.22 0-4.22-.77-5.81-2.05L12 10l-3.19 3.95A6 6 0 016 9a6 6 0 016-6 2 2 0 012 2z" />
                      </svg>
                  </div>
              </div>
              <div className="space-y-2">
                  <h2 className="text-3xl font-bold">Good to see you again!</h2>
                  <div className="space-y-1">
                    <p className="text-gray-600">We'll send a login link to</p>
                    <p className="font-semibold text-gray-900">{email}</p>
                    <p className="text-gray-600">Check your email, click the link, and you're in.</p>
                  </div>
              </div>
              
              {loginLinkSent && (
                <p className="text-sm text-green-600 font-medium">Login link sent! Check your email.</p>
              )}
              
              <Button 
                onClick={handleSendLoginLink}
                className={`w-full h-14 text-base font-semibold rounded-xl ${loginLinkSent ? 'bg-gray-400' : ''}`}
                disabled={isPending || loginLinkSent}
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loginLinkSent ? 'Login link sent!' : 'Send a login link'}
              </Button>
          </div>
        </>
      );
    }

    return (
      <>
          <DialogTitle className="sr-only">Password Login</DialogTitle>
          <div className="flex items-center justify-between mb-4">
              <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                  <ArrowLeft className="h-5 w-5" />
              </Button>
          </div>
          <div className="text-center space-y-4">
              <div className="inline-block bg-blue-100 p-3 rounded-full">
                  <div className="inline-block bg-blue-200 p-3 rounded-full">
                      <Lock className="h-8 w-8 text-blue-600" />
                  </div>
              </div>
              <h2 className="text-3xl font-bold">Welcome back!</h2>
              <p className="text-muted-foreground">Log in by typing your password. We can also send a login link to your email.</p>
              <p className="font-medium text-gray-900">{email}</p>
          </div>
          
          <Form {...loginForm}>
              <form onSubmit={loginForm.handleSubmit(handleSubmit)} className="space-y-4 mt-8">
                  <FormField control={loginForm.control} name="password" render={({ field }) => (
                      <FormItem>
                          <FormControl>
                             <div className="relative">
                               <Input 
                                 type="password" 
                                 placeholder="Password" 
                                 className="h-14 text-base border-gray-300 rounded-xl pr-12"
                                 {...field}
                                 onChange={(e) => {
                                   field.onChange(e);
                                   setPassword(e.target.value);
                                 }}
                               />
                               <button type="button" className="absolute right-3 top-1/2 transform -translate-y-1/2">
                                 <svg className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                 </svg>
                               </button>
                             </div>
                          </FormControl>
                          <FormMessage />
                      </FormItem>
                  )} />
                  
                  <div className="text-left">
                    <Button type="button" variant="link" className="p-0 h-auto text-sm text-primary">
                      Forgot your password?
                    </Button>
                  </div>
                  
                  {/* Show passwordless account error if exists */}
                  {error?.includes('Account was created without a password') && (
                    <p className="text-sm text-red-600">Account was created without a password. Please sign up again.</p>
                  )}
                  {error && !error.includes('Account was created without a password') && (
                    <p className="text-sm text-red-600">{error}</p>
                  )}
                   
                  <Button 
                    type="submit" 
                    className="w-full h-14 text-base font-semibold rounded-xl" 
                    disabled={isPending || !password.trim()}
                    variant={password.trim() ? "default" : "secondary"}
                  >
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Log in with password
                  </Button>
                  
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => setShowPasswordlessLogin(true)}
                    className="w-full h-14 text-base font-semibold rounded-xl"
                    disabled={isPending}
                  >
                    Send me a login link
                  </Button>
              </form>
          </Form>
      </>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-8">
        {view === 'welcome' && <WelcomeView />}
        {view === 'email_check' && <EmailCheckView />}
        {view === 'verify_prompt' && <VerifyPromptView />}
        {view === 'email_sent' && <EmailSentView />}
        {view === 'login' && <LoginView />}
        {view === 'complete_profile' && <CompleteProfileView />}
        {view === 'passwordless_login' && <PasswordlessLoginView />}
      </DialogContent>
    </Dialog>
  );
}