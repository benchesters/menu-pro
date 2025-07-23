'use client';

import { useState, useEffect, useCallback } from 'react';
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
import { checkUserExistsAction, registerUserAction, customerLoginAction, requestPasswordResetAction } from '@/lib/actions/auth.actions';

const EmailCheckSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
});

const LoginSchema = z.object({
  password: z.string().min(1, 'Password is required.'),
});

const passwordSchema = z.string().min(8, { message: 'Must be at least 8 characters.' });
const SignUpSchema = z.object({
    firstName: z.string().min(1, 'First name is required.'),
    lastName: z.string().min(1, 'Last name is required.'),
    password: passwordSchema,
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [view, setView] = useState<'welcome' | 'email_check' | 'login' | 'signup' | 'forgot_password' | 'reset_link_sent'>('welcome');
  const [email, setEmail] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);

  useEffect(() => {
      if (isOpen) {
          resetToWelcome();
      }
  }, [isOpen]);

  const resetToWelcome = () => {
    setView('welcome');
    setError('');
    setEmail('');
  };
  
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      resetToWelcome();
    }
    onOpenChange(open);
  };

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
      <div className="text-center space-y-4">
            <div className="inline-block bg-pink-100 p-3 rounded-full">
                <div className="inline-block bg-pink-200 p-3 rounded-full">
                    <User className="h-8 w-8 text-primary" />
                </div>
            </div>
          <h2 className="text-3xl font-bold">Welcome</h2>
          <p className="text-muted-foreground">Sign up or log in to continue</p>
      </div>
      <div className="flex flex-col gap-3 pt-6">
        <SocialButton provider="facebook" icon={<FacebookIcon />} className="bg-[#1877F2] text-white hover:bg-[#1877F2]/90 border-[#1877F2]">
            Continue with Facebook
        </SocialButton>
        <SocialButton provider="google" icon={<GoogleIcon />}>
            Continue with Google
        </SocialButton>
      </div>
      <div className="flex items-center gap-4 my-4">
        <Separator className="flex-1" />
        <span className="text-muted-foreground text-sm">or</span>
        <Separator className="flex-1" />
      </div>
      <Button className="w-full h-12 text-base font-semibold" onClick={() => setView('email_check')}>Continue with email</Button>
    </>
  );

  const EmailCheckView = () => {
    const form = useForm<z.infer<typeof EmailCheckSchema>>({ resolver: zodResolver(EmailCheckSchema), defaultValues: { email } });
    const onSubmit = async (data: z.infer<typeof EmailCheckSchema>) => {
      setIsPending(true);
      setError('');
      try {
        const result = await checkUserExistsAction(data.email);
        if (result.error) {
          setError(result.error);
        } else {
          setEmail(data.email);
          setView(result.exists ? 'login' : 'signup');
        }
      } catch (e) {
        setError('An unexpected error occurred.');
      }
      setIsPending(false);
    };
    return (
      <ViewWrapper onBack={() => setView('welcome')}>
        <IconHeader icon={Mail} title="What's your email?" description="We'll check if you have an account." />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-8">
            <FormField control={form.control} name="email" render={({ field }) => (
              <FloatingLabelInput formLabel="Email" field={field} />
            )} />
            {error && <p className="text-sm text-destructive pl-3">{error}</p>}
            <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Continue
            </Button>
          </form>
        </Form>
      </ViewWrapper>
    );
  };
  
  const LoginView = () => {
    const form = useForm<z.infer<typeof LoginSchema>>({ resolver: zodResolver(LoginSchema) });
    const onSubmit = async (data: z.infer<typeof LoginSchema>) => {
      setIsPending(true);
      setError('');
      const result = await customerLoginAction({ email, password: data.password });
      if (result.success) {
        window.location.reload();
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
      setIsPending(false);
    };
    return (
      <ViewWrapper onBack={() => setView('email_check')}>
        <IconHeader icon={Lock} title="Enter your password" description={`Welcome back! Logging in as ${email}`} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-8">
            <FormField control={form.control} name="password" render={({ field }) => (
              <FloatingLabelInput formLabel="Password" field={field} type="password" />
            )} />
            {error && <p className="text-sm text-destructive pl-3">{error}</p>}
            <div className="text-right">
                <Button variant="link" className="p-0 h-auto" onClick={() => setView('forgot_password')}>
                    Forgot password?
                </Button>
            </div>
            <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Log in
            </Button>
          </form>
        </Form>
      </ViewWrapper>
    );
  };

  const SignUpView = () => {
    const form = useForm<z.infer<typeof SignUpSchema>>({ resolver: zodResolver(SignUpSchema) });
    const onSubmit = async (data: z.infer<typeof SignUpSchema>) => {
      setIsPending(true);
      setError('');
      // @ts-ignore
      const result = await registerUserAction({ email, restaurantId, ...data });
      if (result.success) {
        window.location.reload();
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
      setIsPending(false);
    };
    return (
      <ViewWrapper onBack={() => setView('email_check')}>
        <IconHeader icon={User} title="Create an account" description={`You're creating a new account for ${email}`} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-8">
            <div className="flex gap-4">
              <FormField control={form.control} name="firstName" render={({ field }) => (
                <FloatingLabelInput formLabel="First Name" field={field} />
              )} />
              <FormField control={form.control} name="lastName" render={({ field }) => (
                <FloatingLabelInput formLabel="Last Name" field={field} />
              )} />
            </div>
            <FormField control={form.control} name="password" render={({ field }) => (
              <FloatingLabelInput formLabel="Password" field={field} type="password" />
            )} />
            {error && <p className="text-sm text-destructive pl-3">{error}</p>}
            <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create account
            </Button>
          </form>
        </Form>
      </ViewWrapper>
    );
  };
  
  const ForgotPasswordView = () => {
    const form = useForm<z.infer<typeof EmailCheckSchema>>({ resolver: zodResolver(EmailCheckSchema), defaultValues: { email } });
    const onSubmit = async (data: z.infer<typeof EmailCheckSchema>) => {
      setIsPending(true);
      setError('');
      const result = await requestPasswordResetAction(data);
      if (result.error) {
        setError(result.error);
      } else {
        setResetToken(result.token || null);
        setView('reset_link_sent');
      }
      setIsPending(false);
    };
    return (
      <ViewWrapper onBack={() => setView('login')}>
        <IconHeader icon={Mail} title="Forgot Password?" description="Enter your email to receive a reset link." />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-8">
            <FormField control={form.control} name="email" render={({ field }) => (
              <FloatingLabelInput formLabel="Email" field={field} />
            )} />
            {error && <p className="text-sm text-destructive pl-3">{error}</p>}
            <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Send Reset Link
            </Button>
          </form>
        </Form>
      </ViewWrapper>
    );
  };
  
  const ResetLinkSentView = () => (
    <ViewWrapper onBack={() => setView('login')}>
      <div className="text-center">
        <IconHeader icon={CheckCircle} title="Check Your Email" description={`If an account exists for ${email}, we've sent a link.`} />
        {resetToken && (
            <div className="p-4 bg-blue-500/10 rounded-md border border-blue-500/20 mt-6">
                <p className="text-sm text-blue-800 text-left">This is a sandbox. The reset link is shown below.</p>
                <div className="mt-2 text-left">
                    <Link href={`/reset-password?token=${resetToken}`} className="font-medium text-blue-600 hover:underline break-all inline-flex items-center">
                        Click here to reset your password <ExternalLink className="ml-1.5 h-4 w-4"/>
                    </Link>
                </div>
            </div>
        )}
        <Button onClick={() => setView('login')} className="mt-6 w-full">Return to Login</Button>
      </div>
    </ViewWrapper>
  );

  const ViewWrapper = ({ children, onBack }: { children: React.ReactNode, onBack?: () => void }) => (
    <>
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="icon" onClick={onBack} className="h-8 w-8 -ml-2" disabled={!onBack}>
          {onBack && <ArrowLeft className="h-5 w-5" />}
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-8 w-8 -mr-2">
          <X className="h-5 w-5" />
        </Button>
      </div>
      {children}
    </>
  );

  const IconHeader = ({ icon: Icon, title, description }: { icon: React.ElementType, title: string, description: string }) => (
     <div className="text-center space-y-4">
        <div className="inline-block bg-pink-100 p-3 rounded-full">
            <div className="inline-block bg-pink-200 p-3 rounded-full">
                <Icon className="h-8 w-8 text-primary" />
            </div>
        </div>
        <h2 className="text-3xl font-bold">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
     </div>
  );
  
  const FloatingLabelInput = ({ formLabel, field, type = 'text' }: { formLabel: string, field: any, type?: string }) => (
    <FormItem className="floating-label-input">
        <div className="relative control-wrapper">
          <FormControl>
            <Input type={type} placeholder=" " {...field} />
          </FormControl>
          <Label className="label pointer-events-none">{formLabel}</Label>
        </div>
        <FormMessage className="pt-1 pl-3" />
    </FormItem>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-8">
        {view === 'welcome' && <WelcomeView />}
        {view === 'email_check' && <EmailCheckView />}
        {view === 'login' && <LoginView />}
        {view === 'signup' && <SignUpView />}
        {view === 'forgot_password' && <ForgotPasswordView />}
        {view === 'reset_link_sent' && <ResetLinkSentView />}
      </DialogContent>
    </Dialog>
  );
}