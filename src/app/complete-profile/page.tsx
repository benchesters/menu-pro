'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, User, Check, Smartphone } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { verifyEmailAction } from '@/lib/actions/auth.actions';

const CompleteProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  usePassword: z.boolean(),
  password: z.string().optional(),
}).refine((data) => {
  if (data.usePassword && (!data.password || data.password.length < 8)) {
    return false;
  }
  return true;
}, {
  message: "Password must be at least 8 characters when password option is selected",
  path: ["password"],
});

function VerifySignupContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState('');
  const [usePasswordless, setUsePasswordless] = useState(true);
  const [isVerifying, setIsVerifying] = useState(true);

  const token = searchParams.get('token');

  const form = useForm<z.infer<typeof CompleteProfileSchema>>({
    resolver: zodResolver(CompleteProfileSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      usePassword: false,
      password: '',
    },
  });

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setError('No verification token provided');
        setIsVerifying(false);
        return;
      }

      try {
        // This will verify the token and get user data - token is guaranteed to be string here
        const result = await verifyEmailAction(token as string);
        if (result.success) {
          // Extract email from token/user data - you might need to modify verifyEmailAction to return email
          setEmail('user@example.com'); // Placeholder - get this from the verification result
          setIsVerifying(false);
        } else {
          setError(result.message);
          setIsVerifying(false);
        }
      } catch (err) {
        setError('Invalid or expired verification link');
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [token]);

  const handleSubmit = async (data: z.infer<typeof CompleteProfileSchema>) => {
    setIsPending(true);
    setError('');

    try {
      if (usePasswordless) {
        // Complete passwordless signup
        const response = await fetch('/api/complete-passwordless-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token,
            firstName: data.firstName,
            lastName: data.lastName,
          }),
        });

        const result = await response.json();
        if (result.success) {
          // Redirect to homepage - user is now logged in
          router.push('/');
        } else {
          setError(result.error || 'Failed to complete signup');
        }
      } else {
        // Complete signup with password
        const response = await fetch('/api/complete-password-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token,
            firstName: data.firstName,
            lastName: data.lastName,
            password: data.password,
          }),
        });

        const result = await response.json();
        if (result.success) {
          router.push('/');
        } else {
          setError(result.error || 'Failed to complete signup');
        }
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    }

    setIsPending(false);
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Verifying your email...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md mx-auto text-center">
          <div className="bg-white p-8 rounded-lg shadow-sm">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Verification Failed</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => router.push('/')} className="w-full">
              Go to Homepage
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-lg p-8">
          {/* Header */}
          <div className="text-center space-y-4 mb-8">
            <div className="inline-block bg-pink-100 p-3 rounded-full">
              <div className="inline-block bg-pink-200 p-3 rounded-full">
                <Smartphone className="h-8 w-8 text-primary" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Let's get you started!</h1>
            <p className="text-gray-600">
              First, let's create your Deegwa account with{' '}
              <span className="font-semibold text-gray-900">{email}</span>
            </p>
          </div>

          {/* Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
              {/* Name Fields */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div className="relative">
                          <Input
                            placeholder="First name"
                            className="h-14 text-base border-gray-300 rounded-xl"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <div className="relative">
                          <Input
                            placeholder="Last name"
                            className="h-14 text-base border-gray-300 rounded-xl"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Password Option */}
              {!usePasswordless && (
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Password"
                          className="h-14 text-base border-gray-300 rounded-xl"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* Passwordless Benefits */}
              {usePasswordless && (
                <div className="bg-gray-50 p-4 rounded-xl space-y-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-black rounded-md flex items-center justify-center">
                      <Check className="h-4 w-4 text-white" />
                    </div>
                    <span className="font-medium text-gray-900">Continue without a password</span>
                  </div>
                  <div className="space-y-2 ml-9">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Check className="h-4 w-4 text-green-600" />
                      <span>No need to remember your password</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Check className="h-4 w-4 text-green-600" />
                      <span>Log in using your email</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Check className="h-4 w-4 text-green-600" />
                      <span>Fast, reliable & secure experience every time</span>
                    </div>
                  </div>
                </div>
              )}

              {error && <p className="text-sm text-red-600">{error}</p>}

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full h-14 text-base font-semibold rounded-xl"
                disabled={isPending}
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create account
              </Button>

              {/* Password Toggle */}
              {usePasswordless && (
                <div className="text-center">
                  <Button
                    type="button"
                    variant="link"
                    className="text-primary hover:underline"
                    onClick={() => setUsePasswordless(false)}
                  >
                    Continue with a password instead
                  </Button>
                </div>
              )}

              {!usePasswordless && (
                <div className="text-center">
                  <Button
                    type="button"
                    variant="link"
                    className="text-primary hover:underline"
                    onClick={() => setUsePasswordless(true)}
                  >
                    Continue without a password
                  </Button>
                </div>
              )}
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
}

export default function VerifySignupPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    }>
      <VerifySignupContent />
    </Suspense>
  );
}