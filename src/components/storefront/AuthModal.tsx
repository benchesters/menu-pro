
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
import { ArrowLeft, Facebook, Mail, Loader2, Check, X, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { sendVerificationCodeAction, verifyCodeAndLoginAction, registerUserAction, checkEmailExists, modalLoginAction, requestPasswordResetAction } from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import validator from 'validator';
import Link from 'next/link';
import Image from 'next/image';
import { Checkbox } from '../ui/checkbox';

const GoogleIcon = () => (
    <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        <path d="M1 1h22v22H1z" fill="none"/>
    </svg>
);
const AppleIcon = () => (
    <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M15.226 14.225c-.958 2.659-3.34 3.311-4.226 3.311-.887 0-1.896-.53-3.286-1.593-1.446-1.033-2.834-2.846-2.834-5.327 0-2.876 1.638-4.404 3.458-4.404 1.157 0 2.055.635 2.922.635.81 0 1.954-.69 3.286-.635 1.02.043 2.876.53 3.684 2.219-.18.106-1.157.635-1.157 1.831 0 1.186.921 1.697 1.061 1.782-.12.213-.25.426-.407.635a4.23 4.23 0 0 1-2.486 1.545zm-1.85-8.599c.64-.737 1.06-1.766.97-2.77-.852.072-1.92.65-2.618 1.4-1.114 1.157-2.228 2.988-1.157 4.545.922.015 1.83-.555 2.805-3.175z"/>
    </svg>
);

const passwordSchema = z.string().min(8, 'At least 8 characters')
  .refine(val => validator.isStrongPassword(val, { minSymbols: 1, minNumbers: 1, minLength: 1, minLowercase: 0, minUppercase: 0 }), {
    message: 'Contains a number or symbol'
  });

const RegistrationSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  email: z.string().email('Please enter a valid email.'),
  password: z.string().optional(),
  passwordConfirmation: z.string().optional(),
  usePassword: z.boolean(),
}).refine(data => {
    if (data.usePassword) {
        return data.password && data.password === data.passwordConfirmation;
    }
    return true;
}, {
    message: "Passwords do not match.",
    path: ["passwordConfirmation"],
}).refine(data => {
     if (data.usePassword && data.password) {
        if (data.password.toLowerCase().includes(data.firstName.toLowerCase()) && data.firstName) return false;
        if (data.password.toLowerCase().includes(data.lastName.toLowerCase()) && data.lastName) return false;
        if (data.password.toLowerCase().includes(data.email.toLowerCase())) return false;
    }
    return true;
}, {
    message: "Can’t contain your name or email address",
    path: ["password"],
});

type RegistrationFormValues = z.infer<typeof RegistrationSchema>;

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [step, setStep] = useState<'options' | 'phone' | 'verify' | 'details' | 'email' | 'password' | 'verify-email' | 'verify-new-email' | 'one-time-code'>('options');
  const [authMethod, setAuthMethod] = useState<'login' | 'signup'>('login');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [simulatedCode, setSimulatedCode] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verificationToken, setVerificationToken] = useState('');

  const registrationForm = useForm<RegistrationFormValues>({
    resolver: zodResolver(RegistrationSchema),
    defaultValues: { firstName: '', lastName: '', email: '', usePassword: false, password: '', passwordConfirmation: '' },
    mode: 'onChange'
  });

  const { password, firstName, lastName, email, usePassword } = registrationForm.watch();

  const passwordChecks = [
    {
      label: 'Can’t contain your name or email address',
      isValid: password && firstName && lastName && email ? !password.toLowerCase().includes(firstName.toLowerCase()) && !password.toLowerCase().includes(lastName.toLowerCase()) && !password.toLowerCase().includes(email.toLowerCase()) : false,
    },
    {
      label: 'At least 8 characters',
      isValid: (password?.length || 0) >= 8,
    },
    {
      label: 'Contains a number or symbol',
      isValid: validator.isStrongPassword(password || '', { minSymbols: 1, minNumbers: 1, minLength: 1, minLowercase: 0, minUppercase: 0 }),
    },
  ];
  
  const handleEmailContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validator.isEmail(userEmail)) {
        setError("Please enter a valid email address.");
        return;
    }
    setError('');
    setIsPending(true);

    const { exists } = await checkEmailExists(userEmail);

    if (exists) {
        setStep('password');
    } else {
        setStep('verify-new-email');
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

  const handleSendCode = async () => {
    if (phoneNumber.length === 0) { // Simplified check
        setError('Please enter a valid phone number.');
        return;
    }
    setError('');
    setIsPending(true);

    const result = await sendVerificationCodeAction(phoneNumber);

    if (result.success && result.code) {
      setSimulatedCode(result.code);
      setStep('verify');
    } else {
      setError(result.error || 'Failed to send verification code. Please try again.');
    }
    setIsPending(false);
  };
  
  const handleVerifyCode = async () => {
    if (verificationCode.length !== 6) {
        setError('Please enter the 6-digit code.');
        return;
    }
    setError('');
    setIsPending(true);
    
    const result = await verifyCodeAndLoginAction(phoneNumber, verificationCode, simulatedCode);

    if(result.success) {
        if(result.needsDetails) {
            setStep('details');
        } else {
            toast({ title: 'Login Successful', description: `Welcome back, ${result.user?.name}!`});
            onOpenChange(false);
            router.refresh();
        }
    } else {
        setError(result.error || 'An unknown error occurred.');
    }
    setIsPending(false);
  };
  
  const handleRegister = async (data: RegistrationFormValues) => {
    setError('');
    setIsPending(true);
    
    const registrationData = { ...data, restaurantId };
    const result = await registerUserAction(registrationData);

    if (result.success && result.token) {
        setRegisteredEmail(data.email);
        setVerificationToken(result.token);
        setStep('verify-email');
    } else {
        setError(result.error || 'An unexpected error occurred.');
    }
    setIsPending(false);
  };

  const handleBack = () => {
    setError('');
    if (step === 'details') { setStep('verify-new-email'); return; }
    if (step === 'verify') { setVerificationCode(''); setSimulatedCode(''); setStep('phone'); return; }
    if (step === 'email' || step === 'phone' || step === 'password' || step === 'verify-new-email' || step === 'one-time-code') { setStep('options'); return; }
    setStep('options');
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
                 <div className="text-center p-4 pt-8">
                    <Image src="https://www.det-5.com/wp-content/uploads/2021/03/email-marketing.png" alt="Email verification" width={100} height={100} className="mx-auto mb-4" data-ai-hint="email envelope"/>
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
             </>
        )
      case 'verify-new-email':
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                </div>
                 <div className="text-center p-4 pt-8">
                    <Image src="https://www.det-5.com/wp-content/uploads/2021/03/email-marketing.png" alt="Email verification" width={100} height={100} className="mx-auto mb-4" data-ai-hint="email envelope"/>
                    <h2 className="text-xl font-bold">Verify your email address to get started</h2>
                    <p className="text-muted-foreground mt-2">
                        This helps us mitigate fraud and keep your personal data safe
                    </p>
                </div>
                <DialogFooter className="mt-4 p-4 pt-0">
                    <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => {
                        registrationForm.setValue('email', userEmail);
                        setStep('details')
                    }}>
                        Send verification email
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
                     {!error && (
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
      case 'verify-email':
        return (
          <>
            <DialogClose className="absolute top-4 right-4 z-10 rounded-full p-1.5 transition-colors text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
            </DialogClose>
            <div className="text-center p-4 pt-8">
              <h2 className="text-xl font-bold">Verify Your Email</h2>
              <p className="text-muted-foreground mt-2">
                  We've sent a verification email to {registeredEmail}. Please check your inbox and click the link to verify your account. Be sure to check your junk or spam folder if you don't see it.
              </p>
              {verificationToken && (
                <div className="mt-4 p-4 bg-blue-500/10 rounded-md border border-blue-500/20">
                    <p className="text-sm text-blue-800 text-left">
                        This is a development environment. The verification link would normally be sent via email.
                    </p>
                    <div className="mt-2 text-left">
                        <Link 
                            href={`/verify-email?token=${verificationToken}&restaurantId=${restaurantId}`}
                            className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                        >
                            Click here to verify <ExternalLink className="ml-1.5 h-4 w-4"/>
                        </Link>
                    </div>
                </div>
              )}
            </div>
             <DialogFooter className="mt-4 p-4 pt-0">
                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            </DialogFooter>
          </>
        )
      case 'details':
        const formValues = registrationForm.getValues();
        const isFormValid = formValues.firstName && formValues.lastName && (!formValues.usePassword || (formValues.password && formValues.password === formValues.passwordConfirmation && passwordChecks.every(c => c.isValid)));
        return (
          <>
             <div className="text-center space-y-2 mb-6">
                <Image src="https://placehold.co/80x80.png" data-ai-hint="avatar user" alt="Avatar" width={80} height={80} className="mx-auto rounded-full"/>
                <h2 className="text-2xl font-bold">Let's get you started!</h2>
                <p className="text-muted-foreground px-4">
                    First, let's create your account with {userEmail}
                </p>
            </div>
            <Form {...registrationForm}>
                <form onSubmit={registrationForm.handleSubmit(handleRegister)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <FormField control={registrationForm.control} name="firstName" render={({ field }) => (
                            <FormItem><FormControl><Input placeholder="First Name" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField control={registrationForm.control} name="lastName" render={({ field }) => (
                            <FormItem><FormControl><Input placeholder="Last Name" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                    </div>

                    <div className="p-4 bg-muted rounded-lg space-y-3">
                        <FormField
                            control={registrationForm.control}
                            name="usePassword"
                            render={({ field }) => (
                                <FormItem className="flex items-center gap-3">
                                    <FormControl>
                                        <Checkbox checked={!field.value} onCheckedChange={(checked) => field.onChange(!checked)} id="no-password" />
                                    </FormControl>
                                    <Label htmlFor="no-password" className="font-bold text-base cursor-pointer">Continue without a password</Label>
                                </FormItem>
                            )}
                        />
                         <ul className="space-y-1 pl-7 text-sm text-muted-foreground">
                            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary"/> No need to remember your password</li>
                            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary"/> Log in using your email</li>
                            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary"/> Fast, reliable & secure experience every time</li>
                        </ul>
                    </div>

                    {usePassword && (
                        <div className="space-y-4 pt-2">
                           <FormField control={registrationForm.control} name="password" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Password</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Input type={showPassword ? "text" : "password"} {...field} />
                                            <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8" onClick={() => setShowPassword(p => !p)}>
                                                {showPassword ? <EyeOff /> : <Eye />}
                                            </Button>
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={registrationForm.control} name="passwordConfirmation" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Confirm Password</FormLabel>
                                    <FormControl>
                                        <div className="relative">
                                            <Input type={showConfirmPassword ? "text" : "password"} {...field} />
                                            <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8" onClick={() => setShowConfirmPassword(p => !p)}>
                                                {showConfirmPassword ? <EyeOff /> : <Eye />}
                                            </Button>
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <div className="space-y-2 pt-2">
                                <ul className="space-y-1">
                                    {passwordChecks.map(check => (
                                        <li key={check.label} className={cn("flex items-center text-sm", check.isValid ? "text-green-600" : "text-muted-foreground")}>
                                            {check.isValid ? <Check className="h-4 w-4 mr-2" /> : <div className="h-1 w-1 rounded-full bg-muted-foreground mr-3" />}
                                            <span>{check.label}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}
                    
                     {error && <p className="text-sm text-destructive">{error}</p>}
                    <DialogFooter className="mt-4">
                        <Button type="submit" className="w-full" disabled={isPending || !isFormValid}>
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Create account
                        </Button>
                    </DialogFooter>
                </form>
            </Form>
          </>
        )
      case 'verify':
        return (
          <>
             <div className="flex items-center gap-4 mb-6">
                <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h2 className="text-xl font-bold">Enter verification code</h2>
                    <p className="text-sm text-muted-foreground">We sent a code to {phoneNumber}</p>
                </div>
            </div>
             <div className="space-y-4">
              <Label htmlFor="verification-code">Verification Code</Label>
              <Input
                id="verification-code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Enter 6-digit code"
                disabled={isPending}
              />
               {simulatedCode && (
                <div className="text-center text-sm text-muted-foreground pt-2">
                    <p>Enter this code (for prototype):</p>
                    <p className="font-bold text-lg tracking-widest">{simulatedCode}</p>
                </div>
                )}
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter className="mt-6">
              <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={handleVerifyCode} disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Verify and Continue
              </Button>
            </DialogFooter>
          </>
        )
      case 'phone': 
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h2 className="text-xl font-bold">Log in or sign up</h2>
                </div>
                 <div className="space-y-4">
                  <div className="relative">
                    <Input id="phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder=" " ref={phoneInputRef} />
                    <Label htmlFor="phone" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none transition-all duration-200 ease-in-out">
                        Mobile number
                    </Label>
                  </div>
                  {error && <p className="text-sm text-destructive">{error}</p>}
                  <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={handleSendCode} disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Continue
                  </Button>
                </div>
             </>
        );
      case 'email':
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h2 className="text-xl font-bold">{authMethod === 'login' ? 'Log in' : 'Sign up'}</h2>
                </div>
                 <form onSubmit={handleEmailContinue} className="space-y-4">
                    <Input type="email" placeholder="Email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)} />
                     {error && <p className="text-sm text-destructive">{error}</p>}
                    <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isPending}>
                         {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Continue
                    </Button>
                    {authMethod === 'login' && (
                        <>
                            <div className="flex items-center py-2">
                                <Separator className="flex-1" />
                                <span className="px-2 text-xs text-muted-foreground">or</span>
                                <Separator className="flex-1" />
                            </div>
                            <Button type="button" onClick={handleSendOneTimeCode} variant="outline" className="w-full justify-center gap-2">Send a one-time code</Button>
                        </>
                    )}
                </form>
             </>
        );
      case 'options':
      default:
        return (
          <>
            <DialogClose className="absolute top-4 right-4 z-10 rounded-full p-1.5 transition-colors text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
            </DialogClose>
            <h2 className="text-2xl font-bold text-center">Welcome!</h2>
            <p className="text-center text-sm text-muted-foreground mt-1">Sign up or log in to continue</p>
            <div className="space-y-2 mt-6">
               <Button variant="outline" className="w-full justify-center gap-2 bg-blue-600 text-white hover:bg-blue-700 hover:text-white">
                    <Facebook className="text-white fill-white" /> Continue with Facebook
                </Button>
               <Button variant="outline" className="w-full justify-center gap-2">
                    <GoogleIcon /> Continue with Google
                </Button>
                <Button variant="outline" className="w-full justify-center gap-2 bg-black text-white hover:bg-gray-800 hover:text-white">
                    <AppleIcon /> Continue with Apple
                </Button>

              <div className="flex items-center py-2">
                <Separator className="flex-1" />
                <span className="px-2 text-xs text-muted-foreground">or</span>
                <Separator className="flex-1" />
              </div>

              <Button className="w-full justify-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => { setAuthMethod('login'); setStep('email'); }}>
                Log in
              </Button>
              <Button variant="outline" className="w-full justify-center gap-2" onClick={() => { setAuthMethod('signup'); setStep('email'); }}>
                Sign up
              </Button>
            </div>
          </>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm p-6" onInteractOutside={(e) => e.preventDefault()}>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
