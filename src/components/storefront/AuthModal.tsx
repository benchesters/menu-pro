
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
import { ArrowLeft, Mail, Loader2, Check, X } from 'lucide-react';
import { sendVerificationCodeAction, verifyCodeAndLoginAction, completeRegistrationAction } from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import validator from 'validator';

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

export function AuthModal({ isOpen, onOpenChange, restaurantId }: AuthModalProps) {
  const [step, setStep] = useState<'phone' | 'code' | 'details'>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const router = useRouter();

  const phoneForm = useForm<z.infer<typeof PhoneSchema>>({
    resolver: zodResolver(PhoneSchema),
  });

  const codeForm = useForm<z.infer<typeof VerificationCodeSchema>>({
    resolver: zodResolver(VerificationCodeSchema),
  });
  
  const detailsForm = useForm<z.infer<typeof DetailsSchema>>({
    resolver: zodResolver(DetailsSchema),
    defaultValues: { firstName: '', lastName: '', email: ''}
  });

  const handlePhoneSubmit = async (data: z.infer<typeof PhoneSchema>) => {
    setIsPending(true);
    setError('');
    const result = await sendVerificationCodeAction(data.phoneNumber);
    if (result.success) {
      setPhoneNumber(data.phoneNumber);
      setStep('code');
    } else {
      setError(result.error || 'An unknown error occurred.');
    }
    setIsPending(false);
  };

  const handleCodeSubmit = async (data: z.infer<typeof VerificationCodeSchema>) => {
    setIsPending(true);
    setError('');
    const result = await verifyCodeAndLoginAction(phoneNumber, data.code);
    if (result.success) {
        if (result.isNewUser) {
            setStep('details');
        } else {
            toast({ title: 'Login Successful', description: 'Welcome back!' });
            onOpenChange(false);
            router.refresh();
        }
    } else {
      setError(result.error || 'An unknown error occurred.');
    }
    setIsPending(false);
  };
  
  const handleDetailsSubmit = async (data: z.infer<typeof DetailsSchema>) => {
      setIsPending(true);
      setError('');
      const result = await completeRegistrationAction({ ...data, phoneNumber });
      if (result.success) {
        toast({ title: 'Registration Complete!', description: "You're now logged in." });
        onOpenChange(false);
        router.refresh();
      } else {
        setError(result.error || 'An unknown error occurred.');
      }
      setIsPending(false);
  }

  const handleBack = () => {
    setError('');
    if (step === 'code' || step === 'details') {
      setStep('phone');
      return;
    }
    onOpenChange(false);
  };

  const renderContent = () => {
    switch (step) {
      case 'phone':
        return (
          <>
            <h2 className="text-xl font-bold mb-4">What's your number?</h2>
            <p className="text-muted-foreground mb-6">We'll text you a code to confirm your number.</p>
            <Form {...phoneForm}>
              <form onSubmit={phoneForm.handleSubmit(handlePhoneSubmit)} className="space-y-4">
                <FormField
                  control={phoneForm.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">+66</span>
                        <Input placeholder="Enter your phone number" className="pl-12" {...field} />
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Continue
                </Button>
              </form>
            </Form>
          </>
        );
      case 'code':
        return (
          <>
            <h2 className="text-xl font-bold mb-4">Enter your code</h2>
            <p className="text-muted-foreground mb-6">We sent a 6-digit code to {phoneNumber}.</p>
            <Form {...codeForm}>
              <form onSubmit={codeForm.handleSubmit(handleCodeSubmit)} className="space-y-4">
                <FormField
                  control={codeForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <Input placeholder="6-digit code" {...field} />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Verify
                </Button>
              </form>
            </Form>
            <Button variant="link" className="w-full mt-2" onClick={handleBack}>Resend code</Button>
          </>
        );
      case 'details':
        return (
            <>
                <h2 className="text-xl font-bold mb-4">Almost done!</h2>
                <p className="text-muted-foreground mb-6">Phone number verified successfully. Please enter your details to complete registration.</p>
                <Form {...detailsForm}>
                <form onSubmit={detailsForm.handleSubmit(handleDetailsSubmit)} className="space-y-4">
                     <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={detailsForm.control}
                            name="firstName"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>First Name</FormLabel>
                                <FormControl>
                                    <Input placeholder="John" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={detailsForm.control}
                            name="lastName"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Last Name</FormLabel>
                                <FormControl>
                                    <Input placeholder="Doe" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <FormField
                        control={detailsForm.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Email (Optional)</FormLabel>
                            <FormControl>
                                <Input placeholder="you@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                    {error && <p className="text-sm text-destructive">{error}</p>}
                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Complete Registration
                    </Button>
                </form>
                </Form>
            </>
        )
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <div className="flex items-center gap-4 mb-2">
            <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                <ArrowLeft className="h-5 w-5" />
            </Button>
        </div>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
