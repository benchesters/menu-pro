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
import { EditableField } from './EditableField';
import _isEqual from 'lodash/isEqual';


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
        variations: item.variations,
    })), [items]);

  const [editedItems, setEditedItems] = useState<EditableMenuItem[]>(initialItems);

  useEffect(() => {
    if (isOpen) {
      setEditedItems(items.map(item => ({
        id: item.id,
        name: item.name,
        name_th: item.name_th,
        variations: [...item.variations],
      })));
    }
  }, [items, isOpen]);

  const handleFieldUpdate = (itemId: string, field: keyof EditableMenuItem, value: any) => {
    setEditedItems(currentItems =>
      currentItems.map(item =>
        item.id === itemId ? { ...item, [field]: value } : item
      )
    );
  };
  
  const handlePriceUpdate = (itemId: string, variationId: number, newPrice: number) => {
    setEditedItems(currentItems =>
        currentItems.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    variations: item.variations.map(v => v.id === variationId ? { ...v, price: newPrice } : v)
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
                    <TableHead>Price</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {editedItems.map(item => (
                    <TableRow key={item.id}>
                        <TableCell className="align-top">
                        <EditableField
                            initialValue={item.name}
                            onSave={async (value) => handleFieldUpdate(item.id, 'name', value)}
                            label="Item Name (EN)"
                            textClassName="font-medium"
                        />
                        </TableCell>
                        <TableCell className="align-top">
                        <EditableField
                            initialValue={item.name_th}
                            onSave={async (value) => handleFieldUpdate(item.id, 'name_th', value)}
                            label="Item Name (TH)"
                        />
                        </TableCell>
                        <TableCell>
                            {item.variations.length === 1 ? (
                                <EditableField
                                    initialValue={item.variations[0].price}
                                    onSave={async (value) => handlePriceUpdate(item.id, item.variations[0].id, value as number)}
                                    label="Price"
                                    inputType="number"
                                    isCurrency
                                    textClassName="text-right px-2"
                                />
                            ) : (
                                <div className="space-y-2">
                                    {item.variations.map(variation => (
                                        <div key={variation.id} className="flex justify-between items-center gap-2">
                                            <span className="text-muted-foreground text-sm">{variation.name}</span>
                                            <EditableField
                                                initialValue={variation.price}
                                                onSave={async (value) => handlePriceUpdate(item.id, variation.id, value as number)}
                                                label={`Price for ${variation.name}`}
                                                inputType="number"
                                                isCurrency
                                                textClassName="text-right px-2"
                                                className="w-32"
                                            />
                                        </div>
                                    ))}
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
