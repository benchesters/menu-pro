
'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Loader2, Mail, Lock, User, X } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { checkUserExistsAction } from '@/lib/actions/auth.actions';

const EmailCheckSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required.'),
});

const SignUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [view, setView] = useState<'welcome' | 'email_check' | 'login' | 'signup'>('welcome');
  const [authMethod, setAuthMethod] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');

  const emailCheckForm = useForm<z.infer<typeof EmailCheckSchema>>({
    resolver: zodResolver(EmailCheckSchema),
    mode: 'onChange',
  });

  const loginForm = useForm<z.infer<typeof LoginSchema>>({
    resolver: zodResolver(LoginSchema),
  });

  const signUpForm = useForm<z.infer<typeof SignUpSchema>>({
    resolver: zodResolver(SignUpSchema),
  });
  
  useEffect(() => {
      if (isOpen) {
          resetToWelcome();
      }
  }, [isOpen]);

  const handleEmailCheckSubmit = async (data: z.infer<typeof EmailCheckSchema>) => {
    setIsPending(true);
    setError('');
    setEmail(data.email);
    const result = await checkUserExistsAction(data.email);
    if (result.error) {
      setError(result.error);
    } else {
      setView(result.exists ? 'login' : 'signup');
    }
    setIsPending(false);
  };
  
  const handleLoginSubmit = (data: z.infer<typeof LoginSchema>) => {
    console.log('Login attempt:', data);
  };
  
  const handleSignUpSubmit = (data: z.infer<typeof SignUpSchema>) => {
    console.log('Sign up attempt:', data);
  };

  const resetToWelcome = () => {
    setView('welcome');
    setError('');
    emailCheckForm.reset();
    loginForm.reset();
    signUpForm.reset();
  }
  
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      resetToWelcome();
    }
    onOpenChange(open);
  }

  const SocialButton = ({ provider, icon, children, className }: { provider: string, icon: React.ReactNode, children: React.ReactNode, className?: string }) => (
    <Button variant="outline" className={`w-full h-12 text-base justify-center gap-3 ${className}`}>
        {icon}
        {children}
    </Button>
  );
  
  const GoogleIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="none" d="M1 1h22v22H1z"/></svg>
  );

  const WelcomeView = () => (
    <>
      <DialogTitle className="text-4xl font-bold text-center">Welcome!</DialogTitle>
      <p className="text-muted-foreground text-center -mt-2">Sign up or log in to continue</p>
      <div className="flex flex-col gap-3 pt-6">
        <SocialButton provider="google" icon={<GoogleIcon />}>
            Continue with Google
        </SocialButton>
      </div>
      <div className="flex items-center gap-4 my-4">
        <Separator className="flex-1" />
        <span className="text-muted-foreground text-sm">or</span>
        <Separator className="flex-1" />
      </div>
       <Button className="w-full h-12 text-base font-semibold" onClick={() => { setView('email_check'); setAuthMethod('login'); }}>Log in or sign up</Button>
    </>
  );
  
  const EmailCheckView = () => (
      <>
        <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" onClick={resetToWelcome} className="h-8 w-8 -ml-2">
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

        <Form {...emailCheckForm}>
            <form onSubmit={emailCheckForm.handleSubmit(handleEmailCheckSubmit)} className="space-y-4 mt-8">
                <FormField control={emailCheckForm.control} name="email" render={({ field }) => (
                    <FormItem className="floating-label-input">
                        <FormControl>
                          <Input placeholder=" " {...field} />
                        </FormControl>
                        <Label className="label">Email</Label>
                        <FormMessage className="pt-1 pl-3" />
                    </FormItem>
                )} />
                <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={isPending || !emailCheckForm.formState.isValid}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Continue
                </Button>
            </form>
        </Form>
    </>
  );

  const LoginView = () => (
    <>
        <div className="flex items-center gap-2 mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
             <DialogTitle className="text-2xl font-bold">Log in</DialogTitle>
        </div>
        <p className="text-sm text-muted-foreground mb-4">Logging in as <span className="font-semibold text-foreground">{email}</span>.</p>
        <Form {...loginForm}>
            <form onSubmit={loginForm.handleSubmit(handleLoginSubmit)} className="space-y-4">
                <input type="hidden" {...loginForm.register("email")} value={email} />
                <FormField control={loginForm.control} name="password" render={({ field }) => (
                    <FormItem>
                        <Label>Password</Label>
                        <FormControl><Input type="password" {...field} /></FormControl>
                        <FormMessage />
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
  
  const SignUpView = () => (
     <>
        <div className="flex items-center gap-2 mb-4">
            <Button variant="ghost" size="icon" onClick={() => setView('email_check')} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
             <DialogTitle className="text-2xl font-bold">Sign up</DialogTitle>
        </div>
        <p className="text-sm text-muted-foreground mb-4">Creating a new account for <span className="font-semibold text-foreground">{email}</span>.</p>
        <Form {...signUpForm}>
            <form onSubmit={signUpForm.handleSubmit(handleSignUpSubmit)} className="space-y-4">
                <input type="hidden" {...signUpForm.register("email")} value={email} />
                <FormField control={signUpForm.control} name="password" render={({ field }) => (
                    <FormItem>
                        <Label>Password</Label>
                        <FormControl><Input type="password" placeholder="Must be at least 8 characters" {...field} /></FormControl>
                        <FormMessage />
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

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md p-8">
        {view === 'welcome' && <WelcomeView />}
        {view === 'email_check' && <EmailCheckView />}
        {view === 'login' && <LoginView />}
        {view === 'signup' && <SignUpView />}
      </DialogContent>
    </Dialog>
  );
}
