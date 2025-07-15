
'use client';

import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { bulkMoveItemsAction, bulkRestoreItemsSectionAction } from '@/lib/actions/item.actions';
import { Loader2 } from 'lucide-react';
import type { MenuCategory } from '@/lib/types';
import { useTranslations } from '@/hooks/use-translations';

const MoveItemsSchema = z.object({
  sectionId: z.string().min(1, "Please select a destination section."),
});
type MoveItemsFormValues = z.infer<typeof MoveItemsSchema>;

interface BulkMoveDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
  selectedItemIds: string[];
  sections: Pick<MenuCategory, 'id' | 'name'>[];
}

export function BulkMoveDialog({ isOpen, onOpenChange, restaurantId, selectedItemIds, sections }: BulkMoveDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const { t } = useTranslations();

  const form = useForm<MoveItemsFormValues>({
    resolver: zodResolver(MoveItemsSchema),
  });

  const onSubmit = (data: MoveItemsFormValues) => {
    startTransition(async () => {
      const result = await bulkMoveItemsAction(restaurantId, selectedItemIds, data.sectionId);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error moving items', description: result.error });
      } else {
        toast({
          title: 'Items Moved',
          description: `Successfully moved ${selectedItemIds.length} items.`,
        });
        if (result.originalItems) {
            setUndoAction({
                description: `Bulk moved ${selectedItemIds.length} items.`,
                execute: async () => {
                    await bulkRestoreItemsSectionAction(restaurantId, result.originalItems!);
                }
            });
        }
        onOpenChange(false);
      }
    });
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
        if (!isPending) {
            onOpenChange(open);
            form.reset();
        }
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('BULK_MOVE_ITEMS_TITLE')}</DialogTitle>
          <DialogDescription>
            {t('BULK_MOVE_ITEMS_DESC', { count: selectedItemIds.length })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="move-items-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
            <FormField
              control={form.control}
              name="sectionId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('DESTINATION_SECTION')}</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a section" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        {sections.map(sec => (
                            <SelectItem key={sec.id} value={sec.id}>{sec.name}</SelectItem>
                        ))}
                        </SelectContent>
                    </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{t('CANCEL')}</Button>
          <Button type="submit" form="move-items-form" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('MOVE_ITEMS')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
