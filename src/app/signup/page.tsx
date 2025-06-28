
import { SignUpForm } from '@/components/auth/SignUpForm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';

export default function SignUpPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
            <div className="flex items-center justify-center mb-4">
                <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary text-primary-foreground">
                    <ClipboardList className="h-6 w-6" />
                </div>
            </div>
          <CardTitle className="text-2xl">Create your Account</CardTitle>
          <CardDescription>Sign up to start managing your restaurant menu online.</CardDescription>
        </CardHeader>
        <CardContent>
          <SignUpForm />
           <div className="mt-4 text-center text-sm">
              Already have an account?{' '}
              <Link href="/login" className="underline">
                Login
              </Link>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
