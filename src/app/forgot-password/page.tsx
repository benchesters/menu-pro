
import { requestPasswordResetAction } from '@/lib/actions/auth.actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Mail, CheckCircle, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { SubmitButton } from '@/components/auth/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function ForgotPasswordPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const status = (params?.status as string) ?? '';
  const token = (params?.token as string) ?? '';
  const isDevelopment = process.env.NODE_ENV === 'development';
  const resetUrl = `/reset-password?token=${token}`;


  if (status === 'success') {
    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
            <Card className="w-full max-w-lg text-center">
                <CardHeader>
                    <div className="flex items-center justify-center mb-4">
                        <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-green-500/20 text-green-700">
                            <CheckCircle className="h-6 w-6" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl">
                        Check Your Email
                    </CardTitle>
                    <CardDescription>
                        If an account with that email exists, we have sent a password reset link.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {isDevelopment && token && (
                        <div className="p-4 bg-blue-500/10 rounded-md border border-blue-500/20">
                            <p className="text-sm text-blue-800 text-left">
                                This is a development environment. The reset link would normally be sent via email.
                            </p>
                            <div className="mt-2 text-left">
                                <Link 
                                    href={resetUrl}
                                    className="font-medium text-blue-600 hover:underline break-all inline-flex items-center"
                                >
                                    Click here to reset your password <ExternalLink className="ml-1.5 h-4 w-4"/>
                                </Link>
                            </div>
                        </div>
                    )}
                    <Button asChild>
                        <Link href="/login">Return to Login</Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
            <div className="flex items-center justify-center mb-4">
                <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary text-primary-foreground">
                    <Mail className="h-6 w-6" />
                </div>
            </div>
          <CardTitle className="text-2xl">Forgot Password</CardTitle>
          <CardDescription>Enter your email to receive a reset link.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={requestPasswordResetAction} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" placeholder="admin@example.com" required />
            </div>
            <SubmitButton>Send Reset Link</SubmitButton>
          </form>
           <div className="mt-4 text-center text-sm">
              Remember your password?{' '}
              <Link href="/login" className="underline">
                Login
              </Link>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
