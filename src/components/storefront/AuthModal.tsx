
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Loader2, Mail, Lock, User } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';

const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});

const SignUpSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [view, setView] = useState<'welcome' | 'login' | 'signup'>('welcome');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');

  const loginForm = useForm<z.infer<typeof LoginSchema>>({
    resolver: zodResolver(LoginSchema),
  });

  const signUpForm = useForm<z.infer<typeof SignUpSchema>>({
    resolver: zodResolver(SignUpSchema),
  });

  const handleLoginSubmit = (data: z.infer<typeof LoginSchema>) => {
    console.log('Login attempt:', data);
    // Placeholder for login action
  };
  
  const handleSignUpSubmit = (data: z.infer<typeof SignUpSchema>) => {
    console.log('Sign up attempt:', data);
    // Placeholder for sign up action
  };

  const resetToWelcome = () => {
    setView('welcome');
    setError('');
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

  const FacebookIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="white" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.879V14.89h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89c1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.989C18.343 21.128 22 16.991 22 12z"/></svg>
  );

  const AppleIcon = () => (
     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path fill="white" d="M15.225 1.764c-2.344 0-3.623 1.34-4.622 1.34-1.02 0-2.52-1.4-4.238-1.4-2.835 0-4.994 2.22-4.994 6.216c0 3.342 1.987 5.253 2.92 6.339.75.86 1.83 2.04 3.518 2.04.18 0 .34-.02.48-.04a1.88 1.88 0 0 1 .46-.06c.14 0 .3.02.48.04.12.02.26.04.42.04 1.708 0 2.62-1.12 3.368-1.92.939-1.02 2.148-2.64 2.148-4.816c0-4.037-2.42-6.735-5.35-6.735zm-4.238 16.276a1.53 1.53 0 0 1-.36.96c-.63.88-1.65.88-2.25.88-.63 0-1.7-.8-2.88-2.22-.96-1.22-1.88-3.08-1.88-5.18c0-1.8.81-3.64 2.25-4.66.75-.53 1.63-.8 2.45-.82.2-.02.4-.02.6-.02.85 0 1.95.45 2.7 1.25.34.34.66.86.84 1.41a.54.54 0 0 1-1.02.32c-.1-.36-.3-.68-.52-.92-.52-.56-1.17-.85-1.77-.85-.18 0-.34 0-.5.02-.63.02-1.25.26-1.79.7-.98.82-1.57 2.2-1.57 3.86c0 2.25.96 4.16 2.02 5.48.5.6 1.14 1.28 2.2 1.28.48 0 .85-.2 1.1-.46.25-.26.5-.71.58-1.04a.54.54 0 0 1 1.02.32z"/></svg>
  );

  const WelcomeView = () => (
    <>
      <DialogTitle className="text-4xl font-bold text-center">Welcome!</DialogTitle>
      <p className="text-muted-foreground text-center -mt-2">Sign up or log in to continue</p>
      <div className="flex flex-col gap-3 pt-6">
        <SocialButton provider="facebook" className="bg-[#1877F2] text-white hover:bg-[#1877F2]/90 border-transparent" icon={<FacebookIcon />}>
            Continue with Facebook
        </SocialButton>
        <SocialButton provider="google" icon={<GoogleIcon />}>
            Continue with Google
        </SocialButton>
        <SocialButton provider="apple" className="bg-black text-white hover:bg-black/90 border-transparent" icon={<AppleIcon />}>
            Continue with Apple
        </SocialButton>
      </div>
      <div className="flex items-center gap-4 my-4">
        <Separator className="flex-1" />
        <span className="text-muted-foreground text-sm">or</span>
        <Separator className="flex-1" />
      </div>
      <div className="flex flex-col gap-3">
        <Button className="w-full h-12 text-base font-semibold" onClick={() => setView('login')}>Log in</Button>
        <Button variant="outline" className="w-full h-12 text-base font-semibold" onClick={() => setView('signup')}>Sign up</Button>
      </div>
    </>
  );

  const LoginView = () => (
    <>
        <div className="flex items-center gap-2 mb-4">
            <Button variant="ghost" size="icon" onClick={resetToWelcome} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
             <DialogTitle className="text-2xl font-bold">Log in</DialogTitle>
        </div>
        <Form {...loginForm}>
            <form onSubmit={loginForm.handleSubmit(handleLoginSubmit)} className="space-y-4">
                <FormField control={loginForm.control} name="email" render={({ field }) => (
                    <FormItem>
                        <Label>Email</Label>
                        <FormControl><Input placeholder="you@example.com" {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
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
            <Button variant="ghost" size="icon" onClick={resetToWelcome} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
             <DialogTitle className="text-2xl font-bold">Sign up</DialogTitle>
        </div>
        <Form {...signUpForm}>
            <form onSubmit={signUpForm.handleSubmit(handleSignUpSubmit)} className="space-y-4">
                <FormField control={signUpForm.control} name="email" render={({ field }) => (
                    <FormItem>
                        <Label>Email</Label>
                        <FormControl><Input placeholder="you@example.com" {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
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
        {view === 'login' && <LoginView />}
        {view === 'signup' && <SignUpView />}
      </DialogContent>
    </Dialog>
  );
}

