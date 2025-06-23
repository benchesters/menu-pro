'use client';

import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, Info } from 'lucide-react';
import { AlertDialogCancel } from '@radix-ui/react-alert-dialog';

const HideReasonSchema = z.object({
  reason: z.string().min(1, { message: 'Reason is required.' }),
  notes: z.string().optional(),
});

type HideReasonFormValues = z.infer<typeof HideReasonSchema>;

interface HideSectionDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  sectionName: string;
  onConfirm: (reason: string, notes?: string) => void;
  isPending: boolean;
}

const quickReasons = [
  'Promotion ended',
  'Seasonal menu change',
  'Ingredients unavailable',
  'Staff training required',
  'Equipment maintenance',
  'Low demand',
  'Cost optimization',
];

export function HideSectionDialog({ isOpen, onOpenChange, sectionName, onConfirm, isPending }: HideSectionDialogProps) {
  const form = useForm<HideReasonFormValues>({
    resolver: zodResolver(HideReasonSchema),
    defaultValues: {
      reason: '',
      notes: '',
    },
  });

  const onSubmit = (data: HideReasonFormValues) => {
    onConfirm(data.reason, data.notes);
  };
  
  const handleQuickReasonClick = (reason: string) => {
      form.setValue('reason', reason, { shouldValidate: true });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => {
        if (!isPending) {
            onOpenChange(open);
            form.reset();
        }
    }}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
            <div className="flex items-start gap-2.5">
                <div className="pt-1">
                    <Info className="h-5 w-5 text-blue-500" />
                </div>
                <div className='text-left'>
                    <AlertDialogTitle>Hide Section</AlertDialogTitle>
                    <AlertDialogDescription className="mt-1">
                        You're about to hide the "{sectionName}" section. Please provide a reason for this change.
                    </AlertDialogDescription>
                </div>
            </div>
        </AlertDialogHeader>
        <Form {...form}>
          <form id="hide-section-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <FormLabel className="text-sm font-medium">Quick Reasons:</FormLabel>
              <div className="flex flex-wrap gap-2 mt-2">
                {quickReasons.map((reason) => (
                  <Button
                    key={reason}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleQuickReasonClick(reason)}
                    className="rounded-full font-normal"
                  >
                    {reason}
                  </Button>
                ))}
              </div>
            </div>
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (required)</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter reason for this change..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Additional Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any additional context or notes..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onOpenChange(false)}>Cancel</AlertDialogCancel>
          <Button type="submit" form="hide-section-form" disabled={isPending} variant="destructive">
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Hide Section
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
