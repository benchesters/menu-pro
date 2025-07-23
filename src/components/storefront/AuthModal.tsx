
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
import { Checkbox } from '../ui/checkbox';
import { Progress } from '../ui/progress';

const PhoneSchema = z.object({
  phoneNumber: z.string().refine(validator.isMobilePhone),
});

const VerificationCodeSchema = z.object({
  code: z.string().length(6, 'Code must be 6 digits.'),
});

const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const DetailsSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  email: z.string().email('Please enter a valid email.'),
  password: z.string().optional(),
  passwordConfirmation: z.string().optional(),
  continueWithoutPassword: z.boolean(),
  marketingConsent: z.boolean(),
}).refine(data => {
    if (!data.continueWithoutPassword) {
        return data.password && data.password.length > 0;
    }
    return true;
}, {
    message: "Password is required.",
    path: ["password"],
}).refine(data => {
    if (!data.continueWithoutPassword) {
        return passwordSchema.safeParse(data.password).success;
    }
    return true;
}, {
    message: "Password does not meet the requirements.",
    path: ["password"],
}).refine(data => {
    if (!data.continueWithoutPassword) {
        return data.password === data.passwordConfirmation;
    }
    return true;
}, {
    message: 'Passwords do not match.',
    path: ['passwordConfirmation'],
});


interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

const checkPasswordStrength = (password: string) => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;
    return score;
}

const PasswordStrengthMeter = ({ password }: { password?: string }) => {
    if (!password) return null;

    const score = checkPasswordStrength(password);
    const progressValue = score * 20;

    const strength = {
        0: { label: '', color: '' },
        1: { label: 'Weak', color: 'bg-destructive' },
        2: { label: 'Weak', color: 'bg-destructive' },
        3: { label: 'Medium', color: 'bg-yellow-500' },
        4: { label: 'Strong', color: 'bg-green-500' },
        5: { label: 'Very Strong', color: 'bg-green-500' },
    }[score];

    return (
        <div className="space-y-2">
            <Progress value={progressValue} className={cn("h-2", strength.color)} />
            <p className="text-sm text-muted-foreground">{strength.label}</p>
        </div>
    );
}

export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<'initial' | 'password' | 'details' | 'verify-email' | 'one-time-code'>('initial');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [verificationRestaurantId, setVerificationRestaurantId] = useState('');

  const detailsForm = useForm<z.infer<typeof DetailsSchema>>({
    resolver: zodResolver(DetailsSchema),
    defaultValues: { 
        firstName: '', 
        lastName: '', 
        email: '',
        continueWithoutPassword: true,
        marketingConsent: false,
    },
    mode: 'onChange'
  });

  const continueWithoutPassword = detailsForm.watch('continueWithoutPassword');
  const formPassword = detailsForm.watch('password');
  
  const handleEmailContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validator.isEmail(userEmail)) {
        setError("Please enter a valid email address.");
        return;
    }
    setError('');
    setIsPending(true);

    try {
      const { exists, hasPassword } = await checkEmailExists(userEmail);
      if (exists) {
          if (hasPassword) {
              setStep('password');
          } else {
              await handleSendOneTimeCode();
          }
      } else {
          const result = await registerUserAction({email: userEmail});
          if (result.success && result.token) {
              setVerificationToken(result.token);
              setVerificationRestaurantId(String(result.restaurantId || ''));
              setStep('verify-email');
          } else {
              setError(result.error || 'Could not start sign-up process.');
          }
      }
    } catch(err: any) {
       setError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsPending(false);
    }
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
    try {
        const result = await requestPasswordResetAction({ email: userEmail });
        if(result.token) {
            setVerificationToken(result.token);
            setStep('one-time-code');
        } else {
            setError("Could not send one-time code. Please try again.");
        }
    } catch (err: any) {
        setError(err.message || "Failed to send code.");
    } finally {
        setIsPending(false);
    }
  }
  
  const handleDetailsSubmit = async (data: z.infer<typeof DetailsSchema>) => {
      setIsPending(true);
      setError('');
      try {
        const result = await registerUserAction({
            firstName: data.firstName,
            lastName: data.lastName,
            email: userEmail,
            password: data.continueWithoutPassword ? undefined : data.password,
            marketingConsent: data.marketingConsent,
        });

        if (result.success) {
            toast({ title: 'Account Created!', description: "You are now logged in." });
            onOpenChange(false);
            router.refresh();
        } else {
            setError(result.error || 'An unknown error occurred.');
        }

      } catch (err: any) {
        setError(err.message || 'Failed to create account.');
      } finally {
        setIsPending(false);
      }
  }

  const handleBack = () => {
    setError('');
    if (step === 'details' || step === 'password' || step === 'one-time-code' || step === 'verify-email') {
        setStep('initial');
        return;
    }
  }

  const renderContent = () => {
    switch (step) {
      case 'verify-email':
         const verifyUrl = `/verify-email?token=${verificationToken}&restaurantId=${verificationRestaurantId}`;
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
                        We sent a verification link to {userEmail}. Click the link to complete your sign up.
                    </p>
                    {verificationToken && (
                        <div className="mt-4 p-4 bg-blue-500/10 rounded-md border border-blue-500/20">
                            <p className="text-sm text-blue-800 text-left">
                                This is a development environment. The verification link would normally be sent via email.
                            </p>
                            <div className="mt-2 text-left">
                                <Link 
                                    href={verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                                >
                                    Click here to verify your email <ExternalLink className="ml-1.5 h-4 w-4"/>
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
                                This is a development environment. The login link would normally be sent via email.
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
      case 'details':
        return (
            <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                     <h2 className="text-xl font-bold">Almost done!</h2>
                </div>
                <Form {...detailsForm}>
                    <form onSubmit={detailsForm.handleSubmit(handleDetailsSubmit)} className="space-y-4">
                        <p>Please enter your details for <span className="font-bold">{userEmail}</span></p>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={detailsForm.control} name="firstName" render={({ field }) => (
                                <FormItem><div className="floating-label-input"><Input {...field} placeholder=" " /><Label className="label">First name</Label></div><FormMessage /></FormItem>
                            )} />
                            <FormField control={detailsForm.control} name="lastName" render={({ field }) => (
                                <FormItem><div className="floating-label-input"><Input {...field} placeholder=" " /><Label className="label">Last name</Label></div><FormMessage /></FormItem>
                            )} />
                        </div>

                        <FormField control={detailsForm.control} name="continueWithoutPassword" render={({ field }) => (
                            <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                                <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                <FormLabel className="font-normal text-base">Continue without a password</FormLabel>
                            </FormItem>
                        )} />

                        {!continueWithoutPassword && (
                            <div className="space-y-4">
                                <FormField control={detailsForm.control} name="password" render={({ field }) => (
                                    <FormItem><div className="floating-label-input relative"><Input type={showPassword ? 'text' : 'password'} {...field} placeholder=" " /><Label className="label">Password</Label><Button type="button" variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff /> : <Eye />}</Button></div><FormMessage /></FormItem>
                                )} />
                                <PasswordStrengthMeter password={formPassword} />
                                <FormField control={detailsForm.control} name="passwordConfirmation" render={({ field }) => (
                                    <FormItem><div className="floating-label-input"><Input type="password" {...field} placeholder=" " /><Label className="label">Confirm Password</Label></div><FormMessage /></FormItem>
                                )} />
                            </div>
                        )}
                        
                        <FormField control={detailsForm.control} name="marketingConsent" render={({ field }) => (
                             <FormItem className="flex items-start space-x-3 space-y-0">
                                <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                <div className="space-y-1 leading-none">
                                    <FormLabel className="font-normal">I want to receive marketing emails</FormLabel>
                                    <p className="text-xs text-muted-foreground">You can unsubscribe at any time.</p>
                                </div>
                            </FormItem>
                        )} />

                        {error && <p className="text-sm text-destructive">{error}</p>}
                        
                        <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isPending || !detailsForm.formState.isValid}>
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Create account
                        </Button>
                    </form>
                </Form>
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
                    <div className="relative">
                        <Input type={showPassword ? 'text' : 'password'} placeholder="Password" value={userPassword} onChange={(e) => setUserPassword(e.target.value)} />
                        <Button type="button" variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setShowPassword(!showPassword)}>
                            {showPassword ? <EyeOff /> : <Eye />}
                        </Button>
                    </div>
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
                    <h2 className="text-xl font-bold">What's your email?</h2>
                </div>
                 <form onSubmit={handleEmailContinue} className="space-y-4">
                    <div className="floating-label-input">
                        <Input id="email-input" type="email" placeholder=" " value={userEmail} onChange={(e) => setUserEmail(e.target.value)} />
                        <Label htmlFor="email-input" className="label">Email address</Label>
                    </div>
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
            detailsForm.reset();
        }
        onOpenChange(open);
    }}>
      <DialogContent className="sm:max-w-sm p-6">
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
