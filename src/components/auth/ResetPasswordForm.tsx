
'use client';

import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordAction } from '@/lib/actions/auth.actions';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Progress } from '../ui/progress';
import { cn } from '@/lib/utils';


// Schemas & Types
const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const ResetPasswordSchema = z.object({
  password: passwordSchema,
  passwordConfirmation: z.string(),
  token: z.string(),
}).refine(data => data.password === data.passwordConfirmation, {
    message: 'Passwords do not match.',
    path: ['passwordConfirmation'],
});

type ResetPasswordFormValues = z.infer<typeof ResetPasswordSchema>;


// Password Strength Utility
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

interface ResetPasswordFormProps {
    token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
    const form = useForm<ResetPasswordFormValues>({
        resolver: zodResolver(ResetPasswordSchema),
        defaultValues: {
            password: '',
            passwordConfirmation: '',
            token: token,
        },
        mode: 'onChange'
    });

    const password = form.watch('password');

    return (
        <Form {...form}>
            <form action={resetPasswordAction} className="space-y-4">
                <input type="hidden" name="token" value={token} />
                <FormField control={form.control} name="password" render={({ field }) => (
                    <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <FormControl>
                            <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
                <PasswordStrengthMeter password={password} />
                <FormField control={form.control} name="passwordConfirmation" render={({ field }) => (
                    <FormItem>
                        <FormLabel>Confirm New Password</FormLabel>
                        <FormControl>
                            <Input type="password" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )} />

                <SubmitButton>Reset Password</SubmitButton>
            </form>
        </Form>
    );
}
