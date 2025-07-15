
'use client';

import { useState, useTransition, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { updateItemAction } from '@/lib/actions/item.actions';
import { Loader2 } from 'lucide-react';
import { MenuItem, ProductVariation } from '@/lib/types';
import _isEqual from 'lodash/isEqual';
import { Input } from '@/components/ui/input';
import { useTranslations } from '@/hooks/use-translations';

interface BulkItemEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  items: MenuItem[];
  restaurantId: number;
}

type EditableVariationForDialog = Pick<ProductVariation, 'id' | 'name'> & { price: string | number };
type EditableMenuItemForDialog = Pick<MenuItem, 'id' | 'name' | 'name_th'> & {
  variations: EditableVariationForDialog[];
};

export function BulkItemEditorDialog({ isOpen, onOpenChange, items, restaurantId }: BulkItemEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const [editedItems, setEditedItems] = useState<EditableMenuItemForDialog[]>([]);
  const { t } = useTranslations();

  useEffect(() => {
    if (isOpen) {
      setEditedItems(items.map(item => ({
        id: item.id,
        name: item.name,
        name_th: item.name_th,
        variations: item.variations.map(v => ({id: v.id, name: v.name, price: v.price})),
      })));
    }
  }, [items, isOpen]);

  const handleItemChange = (itemId: string, field: 'name' | 'name_th', value: string) => {
    setEditedItems(currentItems =>
      currentItems.map(item =>
        item.id === itemId ? { ...item, [field]: value } : item
      )
    );
  };
  
  const handlePriceChange = (itemId: string, variationId: number, value: string) => {
    setEditedItems(currentItems =>
        currentItems.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    variations: item.variations.map(v => 
                        v.id === variationId ? { ...v, price: value } : v
                    )
                };
            }
            return item;
        })
    );
  };

  const handleSaveChanges = () => {
    startTransition(async () => {
      const changedItems: { id: string, data: Partial<MenuItem> }[] = [];
      const originalItemsPayload: { id: string, data: Partial<MenuItem> }[] = [];

      editedItems.forEach(editedItem => {
        const originalItem = items.find(i => i.id === editedItem.id);
        if (!originalItem) return;

        // Normalize edited item's prices to numbers for comparison and saving
        const normalizedVariations = editedItem.variations.map(v => ({
            ...v,
            price: parseFloat(String(v.price).trim() || '0'),
        }));
        
        const comparableEditedItem = {
            id: editedItem.id,
            name: editedItem.name,
            name_th: editedItem.name_th,
            variations: normalizedVariations,
        };

        // Create a comparable version of original item
        const comparableOriginalItem = {
            id: originalItem.id,
            name: originalItem.name,
            name_th: originalItem.name_th,
            variations: originalItem.variations.map(v => ({id: v.id, name: v.name, price: v.price}))
        };

        if (!_isEqual(comparableOriginalItem, comparableEditedItem)) {
          changedItems.push({ id: editedItem.id, data: { name: editedItem.name, name_th: editedItem.name_th, variations: comparableEditedItem.variations } });
          originalItemsPayload.push({ id: originalItem.id, data: { name: originalItem.name, name_th: originalItem.name_th, variations: originalItem.variations } });
        }
      });

      if (changedItems.length === 0) {
        toast({ description: 'No changes to save.' });
        onOpenChange(false);
        return;
      }

      const updatePromises = changedItems.map(item =>
        updateItemAction(item.id, restaurantId, item.data)
      );

      const results = await Promise.all(updatePromises);
      const errors = results.filter(r => r?.error);

      if (errors.length > 0) {
        toast({ variant: 'destructive', title: 'Error saving changes', description: errors.map(e => e?.error).join(', ') });
      } else {
        toast({ title: 'Changes Saved', description: `Successfully updated ${changedItems.length} items.` });
        
        setUndoAction({
          description: `Bulk edited ${changedItems.length} items.`,
          execute: async () => {
            const restorePromises = originalItemsPayload.map(item =>
              updateItemAction(item.id, restaurantId, item.data)
            );
            await Promise.all(restorePromises);
          },
        });
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t('BULK_EDIT_ITEMS_TITLE')}</DialogTitle>
          <DialogDescription>
            {t('BULK_EDIT_ITEMS_DESC', { count: items.length })}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Name (EN)</TableHead>
                    <TableHead>Name (TH)</TableHead>
                    <TableHead className="w-[150px] text-right">Price</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {editedItems.map(item => (
                    <TableRow key={item.id}>
                        <TableCell>
                           <Input
                                value={item.name}
                                onChange={(e) => handleItemChange(item.id, 'name', e.target.value)}
                            />
                        </TableCell>
                        <TableCell>
                           <Input
                                value={item.name_th}
                                onChange={(e) => handleItemChange(item.id, 'name_th', e.target.value)}
                            />
                        </TableCell>
                        <TableCell className="text-right">
                           {item.variations.length === 1 ? (
                                <div className="relative w-32 inline-block">
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                                    <Input
                                        type="number"
                                        value={item.variations[0].price}
                                        onChange={(e) => handlePriceChange(item.id, item.variations[0].id, e.target.value)}
                                        className="pl-7 text-right"
                                    />
                                </div>
                            ) : (
                                <div className="text-muted-foreground text-sm px-2 py-1.5" title="Use the 'Edit Prices' bulk action for items with multiple variations.">
                                    Multiple Prices
                                </div>
                            )}
                        </TableCell>
                    </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSaveChanges} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
