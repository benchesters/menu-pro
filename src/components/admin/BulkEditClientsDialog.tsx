
'use client';

import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { useTranslations } from '@/hooks/use-translations';
import { bulkUpdateClientsAction, bulkRestoreClientDetailsAction } from '@/lib/actions/restaurant.actions';
import { Loader2 } from 'lucide-react';

const BulkEditClientsSchema = z.object({
  field: z.enum(['isLive', 'subscription.amount'], { required_error: "Please select a field to edit." }),
  isLiveValue: z.boolean().optional(),
  subscriptionAmountValue: z.string().transform(val => Number(val)).optional(),
}).refine(data => {
    if (data.field === 'isLive') return typeof data.isLiveValue === 'boolean';
    if (data.field === 'subscription.amount') return typeof data.subscriptionAmountValue === 'number';
    return false;
}, {
    message: "A value is required for the selected field.",
    path: ["isLiveValue"], // Can point to any field, it's a general error
});

type BulkEditClientsFormValues = z.infer<typeof BulkEditClientsSchema>;

interface BulkEditClientsDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  selectedClientIds: number[];
}

export function BulkEditClientsDialog({ isOpen, onOpenChange, selectedClientIds }: BulkEditClientsDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const { t } = useTranslations();
  const router = useRouter();

  const form = useForm<BulkEditClientsFormValues>({
    resolver: zodResolver(BulkEditClientsSchema),
    defaultValues: {
        isLiveValue: false
    }
  });

  const onSubmit = (data: BulkEditClientsFormValues) => {
    const value = data.field === 'isLive' ? data.isLiveValue : data.subscriptionAmountValue;

    if (value === undefined || value === null) {
        form.setError('field', { message: 'Please set a value.' });
        return;
    }

    startTransition(async () => {
      const result = await bulkUpdateClientsAction(selectedClientIds, { field: data.field, value });
      
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error updating clients', description: result.error });
      } else {
        toast({
          title: 'Clients Updated',
          description: `Successfully updated ${selectedClientIds.length} clients.`,
        });
        if (result.originalClients) {
            setUndoAction({
                description: `Bulk updated ${selectedClientIds.length} clients.`,
                execute: async () => {
                    await bulkRestoreClientDetailsAction(result.originalClients!);
                    router.refresh();
                }
            });
        }
        onOpenChange(false);
        router.refresh();
      }
    });
  };

  const fieldToEdit = form.watch('field');
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
        if (!isPending) {
            onOpenChange(open);
            form.reset();
        }
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('BULK_EDIT_CLIENTS_TITLE')}</DialogTitle>
          <DialogDescription>
            {t('BULK_EDIT_CLIENTS_DESC', { count: selectedClientIds.length })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="bulk-edit-clients-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
            <FormField
              control={form.control}
              name="field"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('FIELD_TO_EDIT')}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a field" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="isLive">{t('STATUS')}</SelectItem>
                            <SelectItem value="subscription.amount">{t('SUBSCRIPTION_AMOUNT')}</SelectItem>
                        </SelectContent>
                    </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {fieldToEdit === 'isLive' && (
                <FormField
                    control={form.control}
                    name="isLiveValue"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                            <div className="space-y-0.5">
                                <FormLabel>{t('SET_STATUS_TO')}</FormLabel>
                            </div>
                            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                        </FormItem>
                    )}
                />
            )}

             {fieldToEdit === 'subscription.amount' && (
                <FormField
                    control={form.control}
                    name="subscriptionAmountValue"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('SET_AMOUNT_TO')}</FormLabel>
                             <FormControl>
                                <div className="relative">
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                                    <Input type="number" className="pl-7" {...field} />
                                </div>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            )}

          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{t('CANCEL')}</Button>
          <Button type="submit" form="bulk-edit-clients-form" disabled={isPending || !fieldToEdit}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('APPLY_CHANGES')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
