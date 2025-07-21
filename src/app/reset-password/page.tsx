
import { resetPasswordAction, verifyResetTokenAction } from '@/lib/actions/auth.actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyRound, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: { token?: string; error?: string };
}) {
  const token = searchParams.token;
  const error = searchParams.error;
  
  if (!token) {
    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
            <Card className="w-full max-w-lg text-center">
                <CardHeader>
                    <div className="flex items-center justify-center mb-4">
                        <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-red-500/20 text-red-700">
                           <ShieldAlert className="h-6 w-6" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl">Missing Token</CardTitle>
                    <CardDescription>
                        The password reset link is missing a required token.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button asChild>
                        <Link href="/forgot-password">Request a new link</Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
  }
  
  const { isValid, message } = await verifyResetTokenAction(token);

  if (!isValid) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
            <Card className="w-full max-w-lg text-center">
                <CardHeader>
                    <div className="flex items-center justify-center mb-4">
                        <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-red-500/20 text-red-700">
                           <ShieldAlert className="h-6 w-6" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl">Invalid Link</CardTitle>
                    <CardDescription>
                        {message}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button asChild>
                        <Link href="/forgot-password">Request a new link</Link>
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
                    <KeyRound className="h-6 w-6" />
                </div>
            </div>
          <CardTitle className="text-2xl">Reset Your Password</CardTitle>
          <CardDescription>Enter a new password for your account.</CardDescription>
        </CardHeader>
        <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                  <ShieldAlert className="h-4 w-4" />
                  <AlertTitle>Reset Failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          <ResetPasswordForm token={token} />
        </CardContent>
      </Card>
    </div>
  );
}
