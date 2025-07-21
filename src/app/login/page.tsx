
import { loginAction } from '@/lib/actions/auth.actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ClipboardList, PartyPopper, Hourglass, ShieldAlert } from 'lucide-react';
import { LoginButton } from '@/components/auth/LoginButton';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const redirectTo = (params?.redirect_to as string) ?? '/admin';
  const status = (params?.status as string) ?? '';
  const error = (params?.error as string) ?? '';

  if (status === 'signup_success' || status === 'pending_approval' || status === 'password_reset_success') {
    const isPending = status === 'pending_approval';
    const isPasswordReset = status === 'password_reset_success';

    let title = 'Sign-up Successful!';
    let description = 'Your account has been created successfully. You can now log in.';
    if (isPending) {
        title = 'Account Pending Approval';
        description = 'Your account is pending review. We will notify you by email once it has been approved.';
    } else if (isPasswordReset) {
        title = 'Password Reset Successful';
        description = 'Your password has been changed. You can now log in with your new password.';
    }

    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
            <Card className="w-full max-w-lg text-center">
                <CardHeader>
                    <div className="flex items-center justify-center mb-4">
                        <div className={cn(
                            "flex items-center justify-center h-12 w-12 rounded-lg",
                            isPending ? "bg-yellow-500/20 text-yellow-700" : "bg-green-500/20 text-green-700"
                        )}>
                            {isPending ? <Hourglass className="h-6 w-6" /> : <PartyPopper className="h-6 w-6" />}
                        </div>
                    </div>
                    <CardTitle className="text-2xl">
                         {title}
                    </CardTitle>
                    <CardDescription>
                        {description}
                    </CardDescription>
                </CardHeader>
                <CardContent>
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
                    <ClipboardList className="h-6 w-6" />
                </div>
            </div>
          <CardTitle className="text-2xl">Admin Login</CardTitle>
          <CardDescription>Enter your credentials to access the dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
              <Alert variant="destructive" className="mb-4">
                  <ShieldAlert className="h-4 w-4" />
                  <AlertTitle>Login Failed</AlertTitle>
                  <AlertDescription>{decodeURIComponent(error)}</AlertDescription>
              </Alert>
          )}
          <form action={loginAction} className="space-y-4">
            <input type="hidden" name="redirect_to" value={redirectTo} />
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" placeholder="admin@example.com" required />
            </div>
            <div className="space-y-2">
                <div className="flex items-center">
                    <Label htmlFor="password">Password</Label>
                    <Link href="/forgot-password" className="ml-auto inline-block text-sm underline">
                        Forgot password?
                    </Link>
                </div>
              <Input id="password" name="password" type="password" required />
            </div>
            <LoginButton />
          </form>
           <div className="mt-4 text-center text-sm">
              Don&apos;t have an account?{' '}
              <Link href="/signup" className="underline">
                Sign up
              </Link>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
