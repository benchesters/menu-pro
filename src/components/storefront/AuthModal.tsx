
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { sendVerificationCodeAction, verifyCodeAndLoginAction, registerUserAction } from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import validator from 'validator';
import Link from 'next/link';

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

const countries = [
    { name: 'Thailand', code: '+66' },
    { name: 'United States', code: '+1' },
    { name: 'United Kingdom', code: '+44' },
    { name: 'Singapore', code: '+65' },
    { name: 'Malaysia', code: '+60' },
    { name: 'Japan', code: '+81' },
    { name: 'South Korea', code: '+82' },
    { name: 'Australia', code: '+61' },
];

const RegistrationSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  email: z.string().email('Please enter a valid email.'),
  password: z.string(),
});
type RegistrationFormValues = z.infer<typeof RegistrationSchema>;

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
}

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [step, setStep] = useState<'options' | 'phone' | 'verify' | 'details' | 'email' | 'verify-email'>('options');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [simulatedCode, setSimulatedCode] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const [selectedCountryCode, setSelectedCountryCode] = useState('+66');
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verificationToken, setVerificationToken] = useState('');

  const registrationForm = useForm<RegistrationFormValues>({
    resolver: zodResolver(RegistrationSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
    mode: 'onChange'
  });

  const { password, firstName, lastName, email } = registrationForm.watch();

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

  const passwordStrength = passwordChecks.filter(c => c.isValid).length;
  let strengthLabel = 'Weak';
  if (passwordStrength === 2) strengthLabel = 'Medium';
  if (passwordStrength === 3) strengthLabel = 'Strong';

  const handleSendCode = async () => {
    if (phoneNumber.length <= selectedCountryCode.length) {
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
    
    const registrationData = { ...data, phoneNumber, restaurantId };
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
    if (step === 'details') { setStep('verify'); return; }
    if (step === 'verify') { setVerificationCode(''); setSimulatedCode(''); setStep('phone'); return; }
    setStep('options');
  }
  
  const handleCountryChange = (code: string) => {
    setSelectedCountryCode(code);
    setPhoneNumber('');
  };
  
  const handlePhoneFocus = () => {
      if (phoneNumber === '') {
          setPhoneNumber(selectedCountryCode);
          setTimeout(() => {
              if (phoneInputRef.current) {
                  phoneInputRef.current.selectionStart = selectedCountryCode.length;
                  phoneInputRef.current.selectionEnd = selectedCountryCode.length;
              }
          }, 0);
      }
  };

  const handlePhoneBlur = () => {
      if (phoneNumber === selectedCountryCode) {
          setPhoneNumber('');
      }
  };

  const renderContent = () => {
    switch (step) {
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
                        This is a development environment. The reset link would normally be sent via email.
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
        return (
          <>
            <div className="flex items-center gap-4 mb-6">
                <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h2 className="text-xl font-bold">Sign Up for Auth Service</h2>
                    <p className="text-sm text-muted-foreground">Complete your details to create an account</p>
                </div>
            </div>
            <Form {...registrationForm}>
                <form onSubmit={registrationForm.handleSubmit(handleRegister)} className="space-y-4">
                    <FormField control={registrationForm.control} name="firstName" render={({ field }) => (
                        <FormItem><FormControl><Input placeholder="First Name" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={registrationForm.control} name="lastName" render={({ field }) => (
                        <FormItem><FormControl><Input placeholder="Last Name" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={registrationForm.control} name="email" render={({ field }) => (
                        <FormItem><FormControl><Input type="email" placeholder="Email" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={registrationForm.control} name="password" render={({ field }) => (
                        <FormItem>
                            <FormControl>
                                <div className="relative">
                                    <Input type={showPassword ? "text" : "password"} placeholder="Password" {...field} />
                                    <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8" onClick={() => setShowPassword(p => !p)}>
                                        {showPassword ? <EyeOff /> : <Eye />}
                                    </Button>
                                </div>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <div className="space-y-2 pt-2">
                        <p className="text-sm font-semibold">Password strength: <span className={cn(passwordStrength === 3 ? 'text-green-600' : 'text-yellow-600')}>{strengthLabel}</span></p>
                        <ul className="space-y-1">
                            {passwordChecks.map(check => (
                                <li key={check.label} className={cn("flex items-center text-sm", check.isValid ? "text-green-600" : "text-red-600")}>
                                    {check.isValid ? <Check className="h-4 w-4 mr-2" /> : <X className="h-4 w-4 mr-2" />}
                                    <span>{check.label}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                     {error && <p className="text-sm text-destructive">{error}</p>}
                    <p className="text-sm text-center text-muted-foreground pt-2">Phone number verified successfully</p>
                    <DialogFooter className="mt-4">
                        <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90" disabled={isPending}>
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Agree and continue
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
                <h2 className="text-xl font-bold">Continue with mobile</h2>
            </div>
            <div className="space-y-6">
               <div className="space-y-4">
                  <Label htmlFor="country" className="text-muted-foreground">Country/Region</Label>
                   <Select onValueChange={handleCountryChange} defaultValue={selectedCountryCode} disabled={isPending}>
                    <SelectTrigger id="country" className="mt-1">
                        <SelectValue placeholder="Select a country" />
                    </SelectTrigger>
                    <SelectContent>
                        {countries.map(country => (
                            <SelectItem key={country.code} value={country.code}>
                                {country.name} ({country.code})
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>

               <div className="floating-label-input mt-4">
                  <Input 
                      id="phone" 
                      ref={phoneInputRef}
                      placeholder=" "
                      value={phoneNumber}
                       onChange={(e) => {
                          if (e.target.value.startsWith(selectedCountryCode)) {
                              setPhoneNumber(e.target.value);
                          }
                      }}
                      onFocus={handlePhoneFocus}
                      onBlur={handlePhoneBlur}
                      disabled={isPending}
                    />
                  <label htmlFor="phone" className="label">Phone number</label>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}
              <p className="text-xs text-muted-foreground">
                We'll call or text you to confirm your number. Standard message and data rates apply. <a href="#" className="underline">Privacy Policy</a>
              </p>
            </div>
            <DialogFooter className="mt-6">
              <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={handleSendCode} disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Code
              </Button>
            </DialogFooter>
          </>
        )
      case 'email':
        return (
             <>
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h2 className="text-xl font-bold">Continue with Email</h2>
                </div>
                 <div className="space-y-4">
                    <p className="text-sm text-center text-muted-foreground">Email login is not implemented yet.</p>
                </div>
             </>
        );
      case 'options':
      default:
        return (
          <>
            <h2 className="text-2xl font-bold text-center">Welcome!</h2>
            <div className="space-y-2 mt-6">
              <Button className="w-full justify-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setStep('phone')}>
                Continue with mobile number
              </Button>
              <div className="flex items-center py-2">
                <Separator className="flex-1" />
                <span className="px-2 text-xs text-muted-foreground">or</span>
                <Separator className="flex-1" />
              </div>
               <Button variant="outline" className="w-full justify-center gap-2">
                    <GoogleIcon /> Continue with Google
                </Button>
                <Button variant="outline" className="w-full justify-center gap-2">
                    <AppleIcon /> Continue with Apple
                </Button>
                <Button variant="outline" className="w-full justify-center gap-2" onClick={() => setStep('email')}>
                    <Mail /> Continue with email
                </Button>
                <Button variant="outline" className="w-full justify-center gap-2">
                    <Facebook /> Continue with Facebook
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
