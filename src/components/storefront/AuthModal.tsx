
'use client';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Mail, Loader2, Check, X, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { sendVerificationCodeAction, verifyCodeAndLoginAction, registerUserAction, checkEmailExists, modalLoginAction, requestPasswordResetAction } from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import validator from 'validator';
import Link from 'next/link';

const PhoneSchema = z.object({
  phoneNumber: z.string().refine(validator.isMobilePhone),
});

const VerificationCodeSchema = z.object({
  code: z.string().length(6, 'Code must be 6 digits.'),
});

const DetailsSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  email: z.string().email('Please enter a valid email.').optional().or(z.literal('')),
});

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<'initial' | 'login' | 'signup' | 'phone' | 'verify' | 'details' | 'password' | 'verify-email' | 'verify-new-email' | 'one-time-code'>('initial');
  const [authMethod, setAuthMethod] = useState<'login' | 'signup'>('login');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');

  const phoneForm = useForm<z.infer<typeof PhoneSchema>>({
    resolver: zodResolver(PhoneSchema),
    defaultValues: { phoneNumber: '' },
  });

  const codeForm = useForm<z.infer<typeof VerificationCodeSchema>>({
    resolver: zodResolver(VerificationCodeSchema),
    defaultValues: { code: '' },
  });
  
  const detailsForm = useForm<z.infer<typeof DetailsSchema>>({
    resolver: zodResolver(DetailsSchema),
    defaultValues: { firstName: '', lastName: '', email: '' },
  });
  
  const handleEmailContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validator.isEmail(userEmail)) {
        setError("Please enter a valid email address.");
        return;
    }
    setError('');
    setIsPending(true);

    const { exists, hasPassword } = await checkEmailExists(userEmail);

    if (exists) {
        if (hasPassword) {
            setStep('password');
        } else {
            // Existing user, but no password set. Send them a one-time code.
            await handleSendOneTimeCode();
        }
    } else {
        setStep('details');
    }
    setIsPending(false);
  }

  const handlePasswordContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPassword) {
        setError("Please enter your password.");
        return;
    }
    setError('');
    setIsPending(true);
    const result = await modalLoginAction(userEmail, userPassword);
    if(result.success) {
        toast({ title: 'Login Successful', description: `Welcome back!`});
        onOpenChange(false);
        router.refresh();
    } else {
        setError(result.error || 'Login failed. Please check your password.');
    }
    setIsPending(false);
  }
  
  const handleSendOneTimeCode = async () => {
    setError('');
    setIsPending(true);
    const result = await requestPasswordResetAction({ email: userEmail });
    if(result.token) {
        setVerificationToken(result.token);
        setStep('one-time-code');
    } else {
        setError("Could not send one-time code. Please try again.");
    }
    setIsPending(false);
  }

  const handleBack = () => {
    setError('');
    if (step === 'details') { setStep('initial'); return; }
    if (step === 'password' || step === 'one-time-code') { setStep('initial'); return; }
    if (step === 'login' || step === 'signup') { setStep('initial'); return; }
    setStep('initial');
  }

  const renderContent = () => {
    switch (step) {
      case 'one-time-code':
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                </div>
                 <div className="text-center p-4">
                    <Mail className="h-10 w-10 mx-auto text-primary mb-4" />
                    <h2 className="text-xl font-bold">Check your email</h2>
                    <p className="text-muted-foreground mt-2">
                        We sent a login link to {userEmail}. Click the link to log in or switch to a different account.
                    </p>
                    {verificationToken && (
                        <div className="mt-4 p-4 bg-blue-500/10 rounded-md border border-blue-500/20">
                            <p className="text-sm text-blue-800 text-left">
                                This is a development environment. The reset link would normally be sent via email.
                            </p>
                            <div className="mt-2 text-left">
                                <Link 
                                    href={`/reset-password?token=${verificationToken}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                                >
                                    Click here to log in <ExternalLink className="ml-1.5 h-4 w-4"/>
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
                 <DialogFooter className="mt-4 p-4 pt-0">
                    <Button variant="outline" className="w-full" onClick={handleBack}>
                        I didn’t receive an email
                    </Button>
                </DialogFooter>
             </>
        )
      case 'password':
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h2 className="text-xl font-bold">Welcome back</h2>
                </div>
                 <form onSubmit={handlePasswordContinue} className="space-y-4">
                    <p>Enter your password to log in as <span className="font-bold">{userEmail}</span></p>
                    <Input type="password" placeholder="Password" value={userPassword} onChange={(e) => setUserPassword(e.target.value)} />
                    {error && (
                        <div className="text-sm text-destructive flex flex-col gap-2">
                            <span>{error}</span>
                             <button type="button" className="text-left font-semibold underline" onClick={handleSendOneTimeCode}>Forgot password?</button>
                        </div>
                    )}
                    <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isPending}>
                        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Continue
                    </Button>
                     {authMethod === 'login' && !error && (
                        <>
                            <div className="flex items-center py-2">
                                <Separator className="flex-1" />
                                <span className="px-2 text-xs text-muted-foreground">or</span>
                                <Separator className="flex-1" />
                            </div>
                            <Button type="button" onClick={handleSendOneTimeCode} variant="outline" className="w-full justify-center gap-2" disabled={isPending}>
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Send a one-time code
                            </Button>
                        </>
                     )}
                </form>
             </>
        )
      case 'initial':
      default:
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} className="h-8 w-8 -ml-2">
                        <X className="h-5 w-5" />
                    </Button>
                    <h2 className="text-xl font-bold">{authMethod === 'login' ? "Log in" : "Sign up"}</h2>
                </div>
                 <form onSubmit={handleEmailContinue} className="space-y-4">
                    <Input type="email" placeholder="Email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)} />
                     {error && <p className="text-sm text-destructive">{error}</p>}
                    <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isPending}>
                         {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Continue
                    </Button>
                </form>
                 <div className="flex items-center py-4">
                    <Separator className="flex-1" />
                    <span className="px-2 text-xs text-muted-foreground">or</span>
                    <Separator className="flex-1" />
                </div>
                <div className="space-y-2">
                    <Button variant="outline" className="w-full">Continue with Google</Button>
                    <Button variant="outline" className="w-full">Continue with Facebook</Button>
                </div>
                 <div className="mt-4 text-center text-sm">
                    {authMethod === 'login' ? "Don't have an account?" : "Already have an account?"}{' '}
                    <button onClick={() => setAuthMethod(authMethod === 'login' ? 'signup' : 'login')} className="underline font-semibold">
                       {authMethod === 'login' ? "Sign up" : "Log in"}
                    </button>
                </div>
             </>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
        if (!open) {
            setStep('initial');
            setUserEmail('');
            setUserPassword('');
            setError('');
            setIsPending(false);
        }
        onOpenChange(open);
    }}>
      <DialogContent className="sm:max-w-sm p-6">
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
