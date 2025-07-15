
'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { bulkUpdateChoiceGroupOptionPricesAction, bulkRestoreChoiceGroupOptionPricesAction } from '@/lib/actions/choice-group.actions';
import { Loader2, TrendingUp, TrendingDown, Percent, Coins } from 'lucide-react';
import { Separator } from '../ui/separator';
import { useTranslations } from '@/hooks/use-translations';

const PriceEditorSchema = z.object({
  type: z.enum(['increase', 'decrease']),
  valueType: z.enum(['fixed', 'percentage']),
  amount: z.string().transform(val => Number(val)).refine(val => val > 0, { message: 'Amount must be greater than 0.' }),
});
type PriceEditorFormValues = z.infer<typeof PriceEditorSchema>;

interface BulkOptionPriceEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
  groupId: number;
  selectedOptionIds: number[];
}

export function BulkOptionPriceEditorDialog({ isOpen, onOpenChange, restaurantId, groupId, selectedOptionIds }: BulkOptionPriceEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const { t } = useTranslations();

  const form = useForm<PriceEditorFormValues>({
    resolver: zodResolver(PriceEditorSchema),
    defaultValues: {
      type: 'increase',
      valueType: 'fixed',
      amount: '0',
    },
  });

  const onSubmit = (data: PriceEditorFormValues) => {
    startTransition(async () => {
      // @ts-ignore
      const result = await bulkUpdateChoiceGroupOptionPricesAction(restaurantId, groupId, selectedOptionIds, data);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error updating prices', description: result.error });
      } else {
        toast({
          title: 'Prices Updated',
          description: `Successfully updated prices for ${selectedOptionIds.length} options.`,
        });
        if (result.originalOptions) {
            setUndoAction({
                description: `Bulk updated prices for ${selectedOptionIds.length} options.`,
                execute: async () => {
                    await bulkRestoreChoiceGroupOptionPricesAction(restaurantId, groupId, result.originalOptions!);
                }
            });
        }
        onOpenChange(false);
      }
    });
  };
  
  const watchedValues = form.watch();
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
        if (!isPending) {
            onOpenChange(open);
            form.reset({
                type: 'increase',
                valueType: 'fixed',
                amount: '0',
            });
        }
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('BULK_EDIT_OPTION_PRICES_TITLE')}</DialogTitle>
          <DialogDescription>
            {t('BULK_EDIT_OPTION_PRICES_DESC', { count: selectedOptionIds.length })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="price-editor-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>{t('ADJUSTMENT_TYPE')}</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex gap-4"
                    >
                      <FormItem className="flex-1">
                        <FormControl>
                            <RadioGroupItem value="increase" id="increase" className="sr-only" />
                        </FormControl>
                        <FormLabel htmlFor="increase" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <TrendingUp className="mb-3 h-6 w-6" />
                            {t('INCREASE')}
                        </FormLabel>
                      </FormItem>
                      <FormItem className="flex-1">
                        <FormControl>
                            <RadioGroupItem value="decrease" id="decrease" className="sr-only" />
                        </FormControl>
                         <FormLabel htmlFor="decrease" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <TrendingDown className="mb-3 h-6 w-6" />
                            {t('DECREASE')}
                        </FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="valueType"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>{t('VALUE_TYPE')}</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex gap-4"
                    >
                      <FormItem className="flex-1">
                        <FormControl>
                            <RadioGroupItem value="fixed" id="fixed" className="sr-only" />
                        </FormControl>
                         <FormLabel htmlFor="fixed" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <Coins className="mb-3 h-6 w-6" />
                            {t('FIXED_AMOUNT')}
                        </FormLabel>
                      </FormItem>
                      <FormItem className="flex-1">
                        <FormControl>
                            <RadioGroupItem value="percentage" id="percentage" className="sr-only" />
                        </FormControl>
                         <FormLabel htmlFor="percentage" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <Percent className="mb-3 h-6 w-6" />
                            {t('PERCENTAGE')}
                        </FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <Separator />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount to {watchedValues.type}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      {watchedValues.valueType === 'fixed' && <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>}
                      <Input type="number" step="0.01" className={watchedValues.valueType === 'fixed' ? 'pl-8' : 'pr-8'} {...field} />
                      {watchedValues.valueType === 'percentage' && <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground">%</span>}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{t('CANCEL')}</Button>
          <Button type="submit" form="price-editor-form" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('SAVE_CHANGES')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
