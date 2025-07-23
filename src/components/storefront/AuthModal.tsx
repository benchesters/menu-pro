'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Loader2, Mail, Lock, User, X, CheckCircle, ExternalLink } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { checkUserExistsAction, registerUserAction, customerLoginAction } from '@/lib/actions/auth.actions';

const EmailCheckSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
});

const LoginSchema = z.object({
  password: z.string().min(1, 'Password is required.'),
});

const passwordSchema = z.string().min(8, { message: 'Must be at least 8 characters.' })
  .regex(/[a-z]/, { message: 'Must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Must contain at least one number.' });

const RegisterUserSchema = z.object({
  email: z.string().email(),
  password: passwordSchema,
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  restaurantId: z.number(),
});

const SignUpSchema = z.object({
    password: passwordSchema,
    firstName: z.string().min(1, 'First name is required.'),
    lastName: z.string().min(1, 'Last name is required.'),
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [view, setView] = useState<'welcome' | 'email_check' | 'login' | 'signup' | 'verification_sent'>('welcome');
  const [email, setEmail] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const [verificationData, setVerificationData] = useState<{ token: string; restaurantId: number } | null>(null);

  useEffect(() => {
      if (isOpen) {
          setView('welcome');
          setError('');
          setEmail('');
      }
  }, [isOpen]);

  const SocialButton = ({ provider, icon, children, className }: { provider: string, icon: React.ReactNode, children: React.ReactNode, className?: string }) => (
    <Button variant="outline" className={`w-full h-12 text-base justify-center gap-3 ${className}`}>
        {icon}
        {children}
    </Button>
  );
  
  const GoogleIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="none" d="M1 1h22v22H1z"/></svg>
  );

  const FacebookIcon = () => (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
  );

  const AppleIcon = () => (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M16.155 4.885C15.013 3.824 13.427 3.5 12.27 3.5c-1.652 0-3.111.83-4.148 2.153-1.218 1.55-2.238 3.844-2.022 6.13.208 2.203 1.531 4.39 3.046 5.646.992.83 2.152 1.455 3.52 1.455.22 0 .44-.027.659-.081.992-.234 1.848-.962 2.519-1.876.8-.95 1.155-2.052 1.155-3.136 0-2.08-1.28-3.753-3.134-4.649-.133.207-.26.42-.38.632-.56.933-.872 1.953-.872 3.004 0 1.026.313 2.046.873 2.98.08.134.16.26.253.38.22.287.533.474.887.474.287 0 .56-.107.773-.32.08-.08.147-.174.207-.26.586-.8.92-1.78.92-2.825.001-1.125-.333-2.227-.92-3.185l-.053-.08c-.427-.639-.56-1.425-.353-2.198M13.257.066C11.597.14 10.02.83 9.002 2.053c-.347.42-.64.88-.88 1.36-.26.507-.467 1.053-.594 1.638-.133.56-.146 1.133-.026 1.693.12.56.36 1.1.72 1.613.346.506.786 1.026 1.332 1.412.374.26.774.494 1.2.68.22.093.44.18.66.26.234.08.474.153.72.213.246.06.506.094.766.094 1.293 0 2.493-.533 3.33-1.425.866-.893 1.36-2.12 1.36-3.41 0-1.786-1.146-3.37-2.73-3.953-1.027-.373-2.134-.347-3.13-.08Z"/></svg>
  );

  const WelcomeView = () => (
    <>
      <DialogTitle className="text-4xl font-bold text-center">Welcome!</DialogTitle>
      <p className="text-muted-foreground text-center -mt-2">Sign up or log in to continue</p>
      <div className="flex flex-col gap-3 pt-6">
        <SocialButton provider="facebook" icon={<FacebookIcon />} className="bg-[#1877F2] text-white hover:bg-[#1877F2]/90 border-[#1877F2]">
            Continue with Facebook
        </SocialButton>
        <SocialButton provider="google" icon={<GoogleIcon />}>
            Continue with Google
        </SocialButton>
         <SocialButton provider="apple" icon={<AppleIcon />} className="bg-black text-white hover:bg-black/90">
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

  // Separate component for email input to isolate re-renders
  const EmailCheckView = () => {
    const emailForm = useForm<z.infer<typeof EmailCheckSchema>>({
      resolver: zodResolver(EmailCheckSchema),
      defaultValues: { email: '' },
    });

    const handleSubmit = async (data: z.infer<typeof EmailCheckSchema>) => {
      console.log('Email check - handleSubmit called!');
      console.log('Form data:', data);
      
      setIsPending(true);
      setError('');
      setEmail(data.email);
      
      try {
        const result = await checkUserExistsAction(data.email);
        console.log('checkUserExistsAction result:', result);
        
        if (result.error) {
          setError(result.error);
        } else {
          if (result.exists) {
            setView('login');
          } else {
            setView('signup');
          }
        }
      } catch (err) {
        console.error('Error in email check:', err);
        setError('An error occurred. Please try again.');
      }
      setIsPending(false);
    };

    return (
      <>
        <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('welcome')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-8 w-8 -mr-2">
                <X className="h-5 w-5" />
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

  const LoginView = () => {
    const loginForm = useForm<z.infer<typeof LoginSchema>>({
      resolver: zodResolver(LoginSchema),
    });

    const handleSubmit = async (data: z.infer<typeof LoginSchema>) => {
      console.log('Login - handleSubmit called!');
      console.log('Login form data:', data);
      console.log('Email from state:', email);
      
      setIsPending(true);
      setError('');
      
      try {
        const result = await customerLoginAction({
          email: email,
          password: data.password
        });
        
        console.log('Login result:', result);
        
        if(result.success) {
            console.log('Login successful, closing modal');
            onOpenChange(false);
        } else {
            console.log('Login failed:', result.error);
            setError(result.error || 'An unknown error occurred.');
        }
      } catch (err) {
        console.error('Login error:', err);
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    return (
      <>
          <div className="flex items-center justify-between mb-4">
              <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                  <ArrowLeft className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-8 w-8 -mr-2">
                  <X className="h-5 w-5" />
              </Button>
          </div>
          <div className="text-center space-y-4">
              <div className="inline-block bg-pink-100 p-3 rounded-full">
                  <div className="inline-block bg-pink-200 p-3 rounded-full">
                      <Lock className="h-8 w-8 text-primary" />
                  </div>
              </div>
              <h2 className="text-3xl font-bold">Enter your password</h2>
              <p className="text-muted-foreground">Welcome back! You're logging in as <strong className="text-foreground">{email}</strong>.</p>
          </div>
          <Form {...loginForm}>
              <form onSubmit={loginForm.handleSubmit(handleSubmit)} className="space-y-4 mt-8">
                  <FormField control={loginForm.control} name="password" render={({ field }) => (
                      <FormItem className="floating-label-input">
                          <div className="relative control-wrapper">
                            <FormControl>
                               <Input type="password" placeholder=" " {...field} />
                            </FormControl>
                             <Label className="label pointer-events-none">Password</Label>
                          </div>
                          <FormMessage className="pt-1 pl-3"/>
                      </FormItem>
                  )} />
                   {error && <p className="text-sm text-destructive">{error}</p>}
                  <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Log in
                  </Button>
              </form>
          </Form>
      </>
    );
  };

  const SignUpView = () => {
    const signUpForm = useForm<z.infer<typeof SignUpSchema>>({
        resolver: zodResolver(SignUpSchema),
    });

    const handleSubmit = async (data: z.infer<typeof SignUpSchema>) => {
      console.log('SignUp - handleSubmit called!');
      console.log('SignUp form data:', data);
      console.log('Email from state:', email);
      console.log('Restaurant ID:', restaurantId);
      
      setIsPending(true);
      setError('');
      
      try {
        const result = await registerUserAction({
          email: email,
          password: data.password,
          firstName: data.firstName,
          lastName: data.lastName,
          restaurantId: restaurantId
        });

        console.log('RegisterUser result:', result);

        if (result.error) {
          console.log('Registration failed:', result.error);
          setError(result.error);
        } else if(result.success) {
          console.log('Registration successful, closing modal');
          onOpenChange(false);
        }
      } catch (err) {
        console.error('Registration error:', err);
        setError('An error occurred. Please try again.');
      }
      
      setIsPending(false);
    };

    return (
      <>
         <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-8 w-8 -mr-2">
                <X className="h-5 w-5" />
            </Button>
        </div>
        <div className="text-center space-y-4">
              <div className="inline-block bg-pink-100 p-3 rounded-full">
                  <div className="inline-block bg-pink-200 p-3 rounded-full">
                      <User className="h-8 w-8 text-primary" />
                  </div>
              </div>
              <h2 className="text-3xl font-bold">Create an account</h2>
              <p className="text-muted-foreground">You're creating a new account for <strong className="text-foreground">{email}</strong>.</p>
          </div>
           <Form {...signUpForm}>
              <form onSubmit={signUpForm.handleSubmit(handleSubmit)} className="space-y-4 mt-8">
                  <div className="grid grid-cols-2 gap-4">
                      <FormField control={signUpForm.control} name="firstName" render={({ field }) => (
                           <FormItem className="floating-label-input">
                              <div className="relative control-wrapper">
                                <FormControl>
                                   <Input placeholder=" " {...field} />
                                </FormControl>
                                 <Label className="label pointer-events-none">First Name</Label>
                              </div>
                              <FormMessage className="pt-1 pl-3"/>
                          </FormItem>
                      )} />
                      <FormField control={signUpForm.control} name="lastName" render={({ field }) => (
                           <FormItem className="floating-label-input">
                              <div className="relative control-wrapper">
                                <FormControl>
                                   <Input placeholder=" " {...field} />
                                </FormControl>
                                 <Label className="label pointer-events-none">Last Name</Label>
                              </div>
                              <FormMessage className="pt-1 pl-3"/>
                          </FormItem>
                      )} />
                  </div>
                  <FormField control={signUpForm.control} name="password" render={({ field }) => (
                       <FormItem className="floating-label-input">
                          <div className="relative control-wrapper">
                            <FormControl>
                               <Input type="password" placeholder=" " {...field} />
                            </FormControl>
                             <Label className="label pointer-events-none">Password</Label>
                          </div>
                          <FormMessage className="pt-1 pl-3"/>
                      </FormItem>
                  )} />
                   {error && <p className="text-sm text-destructive">{error}</p>}
                  <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Create account
                  </Button>
              </form>
          </Form>
      </>
    );
  };

  const VerificationSentView = () => (
    <div className="text-center">
      <div className="flex items-center justify-center mb-4">
          <div className="flex items-center justify-center h-16 w-16 rounded-full bg-green-100 text-green-700">
              <CheckCircle className="h-8 w-8" />
          </div>
      </div>
      <h2 className="text-2xl font-bold">Verification Email Sent</h2>
      <p className="text-muted-foreground mt-2">A verification link has been sent to {email}.</p>
      
      {process.env.NODE_ENV === 'development' && verificationData && (
          <div className="p-4 bg-blue-500/10 rounded-md border border-blue-500/20 mt-6">
              <p className="text-sm text-blue-800 text-left">
                  This is a development environment. The verification link would normally be sent via email.
              </p>
              <div className="mt-2 text-left">
                  <Link 
                      href={`/verify-email?token=${verificationData.token}&restaurantId=${verificationData.restaurantId}`}
                      className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                  >
                      Click here to verify your email <ExternalLink className="ml-1.5 h-4 w-4"/>
                  </Link>
              </div>
          </div>
      )}
      <Button onClick={() => onOpenChange(false)} className="mt-6 w-full">Got it</Button>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-8">
        {view === 'welcome' && <WelcomeView />}
        {view === 'email_check' && <EmailCheckView />}
        {view === 'login' && <LoginView />}
        {view === 'signup' && <SignUpView />}
        {view === 'verification_sent' && <VerificationSentView />}
      </DialogContent>
    </Dialog>
  );
}
