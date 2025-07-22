
'use client';

import { useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Facebook, Mail } from 'lucide-react';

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


interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<'options' | 'phone' | 'verify' | 'email'>('options');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [error, setError] = useState('');

  const handleSendCode = () => {
    // In a real app, this would call an API to send an SMS.
    // For now, we'll simulate it and move to the verification step.
    if (phoneNumber.length < 9) {
        setError('Please enter a valid phone number.');
        return;
    }
    setError('');
    console.log(`Simulating sending verification code to +66${phoneNumber}`);
    setStep('verify');
  };
  
  const handleVerifyCode = () => {
    // Simulate code verification
    console.log(`Simulating verifying code: ${verificationCode}`);
    onOpenChange(false); // Close modal on success
  };
  
  const handleBack = () => {
    setError('');
    if(step === 'verify') setStep('phone');
    else setStep('options');
  }

  const renderContent = () => {
    switch (step) {
      case 'verify':
        return (
          <>
             <div className="flex items-center gap-4 mb-6">
                <Button variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-2">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h2 className="text-xl font-bold">Enter verification code</h2>
                    <p className="text-sm text-muted-foreground">We sent a code to +66 {phoneNumber}</p>
                </div>
            </div>
             <div className="space-y-4">
              <Label htmlFor="verification-code">Verification Code</Label>
              <Input
                id="verification-code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Enter 6-digit code"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter className="mt-6">
              <Button className="w-full" onClick={handleVerifyCode}>Verify and Continue</Button>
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
                <div>
                    <h2 className="text-xl font-bold">Sign up with your mobile</h2>
                    <p className="text-sm text-muted-foreground">Enter your number to continue</p>
                </div>
            </div>
            <div className="space-y-4">
              <div>
                  <Label htmlFor="country">Country/Region</Label>
                  <Input id="country" value="Thailand (+66)" readOnly />
              </div>
              <div>
                  <Label htmlFor="phone">Phone number</Label>
                  <Input 
                      id="phone" 
                      placeholder="Enter phone number" 
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                    />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <p className="text-xs text-muted-foreground">
                We'll call or text you to confirm your number. Standard message and data rates apply. <a href="#" className="underline">Privacy Policy</a>
              </p>
            </div>
            <DialogFooter className="mt-6">
              <Button className="w-full" onClick={handleSendCode}>Send Code</Button>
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
              <Button variant="outline" className="w-full justify-center gap-2" onClick={() => setStep('phone')}>
                <svg className="h-5 w-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M16.5 2h-9C6.67 2 6 2.67 6 3.5v17C6 21.33 6.67 22 7.5 22h9c.83 0 1.5-.67 1.5-1.5v-17C18 2.67 17.33 2 16.5 2zM12 20.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm3.5-4h-7V5h7v11.5z"/></svg>
                Sign up with your mobile number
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
      <DialogContent className="sm:max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        {renderContent()}
      </DialogContent>
    </Dialog>
  );
}
