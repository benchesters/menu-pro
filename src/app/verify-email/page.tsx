
import { verifyEmailAction } from '@/lib/actions/auth.actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function VerifyEmailPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> 
}) {
  const params = await searchParams;
  const token = (params?.token as string) ?? '';
  const restaurantId = (params?.restaurantId as string) ?? '';
  const returnUrl = restaurantId ? `/${restaurantId}` : '/';

  let verificationResult;

  if (token) {
    verificationResult = await verifyEmailAction(token);
  } else {
    verificationResult = { success: false, message: 'No verification token provided.' };
  }
  
  if (!verificationResult.success) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted/40 py-12">
        <Card className="w-full max-w-lg text-center">
          <CardHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-red-500/20 text-red-700">
                <ShieldAlert className="h-6 w-6" />
              </div>
            </div>
            <CardTitle className="text-2xl">
              Verification Failed
            </CardTitle>
            <CardDescription>
              {verificationResult.message || 'An unknown error occurred.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href={returnUrl}>Return to Store</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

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
            Email Verified!
          </CardTitle>
          <CardDescription>
            {verificationResult.message}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href={returnUrl}>Return to Store</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
