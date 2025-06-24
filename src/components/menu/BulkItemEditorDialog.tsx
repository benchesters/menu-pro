
'use client';

import { useState, useTransition, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { updateItemAction } from '@/lib/actions';
import { Loader2 } from 'lucide-react';
import { MenuItem } from '@/lib/types';
import _isEqual from 'lodash/isEqual';
import { Input } from '@/components/ui/input';

interface BulkItemEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  items: MenuItem[];
  restaurantId: number;
}

type EditableMenuItem = Pick<MenuItem, 'id' | 'name' | 'name_th' | 'variations'>;

export function BulkItemEditorDialog({ isOpen, onOpenChange, items, restaurantId }: BulkItemEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();

  const initialItems = useMemo(() => 
    items.map(item => ({
        id: item.id,
        name: item.name,
        name_th: item.name_th,
        variations: item.variations.map(v => ({...v})),
    })), [items]);

  const [editedItems, setEditedItems] = useState<EditableMenuItem[]>([]);

  useEffect(() => {
    if (isOpen) {
      setEditedItems(items.map(item => ({
        id: item.id,
        name: item.name,
        name_th: item.name_th,
        variations: item.variations.map(v => ({...v})),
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
    const newPrice = parseFloat(value);
    
    setEditedItems(currentItems =>
        currentItems.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    variations: item.variations.map(v => 
                        v.id === variationId ? { ...v, price: isNaN(newPrice) ? v.price : newPrice } : v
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
        const originalItem = initialItems.find(i => i.id === editedItem.id);
        if (originalItem && !_isEqual(originalItem, editedItem)) {
          changedItems.push({ id: editedItem.id, data: { name: editedItem.name, name_th: editedItem.name_th, variations: editedItem.variations } });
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
          <DialogTitle>Bulk Edit Items</DialogTitle>
          <DialogDescription>
            Quickly edit details for the {items.length} selected items. Changes will be saved for all items at once.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Name (EN)</TableHead>
                    <TableHead>Name (TH)</TableHead>
                    <TableHead className="w-[200px]">Price</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {editedItems.map(item => (
                    <TableRow key={item.id}>
                        <TableCell className="align-top font-medium">
                           <Input
                                value={item.name}
                                onChange={(e) => handleItemChange(item.id, 'name', e.target.value)}
                            />
                        </TableCell>
                        <TableCell className="align-top">
                           <Input
                                value={item.name_th}
                                onChange={(e) => handleItemChange(item.id, 'name_th', e.target.value)}
                            />
                        </TableCell>
                        <TableCell>
                            <div className="space-y-2">
                                {item.variations.map(variation => (
                                    <div key={variation.id} className="flex items-center gap-2">
                                        {item.variations.length > 1 && (
                                            <span className="text-muted-foreground text-sm flex-1 truncate">{variation.name}</span>
                                        )}
                                        <div className="relative w-32">
                                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                                            <Input
                                                type="number"
                                                value={variation.price}
                                                onChange={(e) => handlePriceChange(item.id, variation.id, e.target.value)}
                                                className="pl-7 text-right"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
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
