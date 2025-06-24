
'use client';

import { useState, useTransition, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { updateChoiceGroupOptionAction } from '@/lib/actions';
import { Loader2 } from 'lucide-react';
import { ToppingOption } from '@/lib/types';
import _isEqual from 'lodash/isEqual';
import { Input } from '@/components/ui/input';

interface BulkOptionEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  options: ToppingOption[];
  restaurantId: number;
  groupId: number;
}

export function BulkOptionEditorDialog({ isOpen, onOpenChange, options, restaurantId, groupId }: BulkOptionEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const [editedOptions, setEditedOptions] = useState(options);

  useEffect(() => {
    if (isOpen) {
      setEditedOptions(options);
    }
  }, [options, isOpen]);

  const handleOptionChange = (optionId: number, field: keyof Omit<ToppingOption, 'id' | 'product_id' | 'description' | 'description_th'>, value: string) => {
    setEditedOptions(currentOptions =>
      currentOptions.map(opt => {
        if (opt.id === optionId) {
          const updatedValue = field === 'price' ? parseFloat(value) || 0 : value;
          return { ...opt, [field]: updatedValue };
        }
        return opt;
      })
    );
  };
  

  const handleSaveChanges = () => {
    startTransition(async () => {
      const changedOptionsData: { original: Partial<ToppingOption>, new: Partial<ToppingOption> }[] = [];
      
      editedOptions.forEach(editedOption => {
        const originalOption = options.find(o => o.id === editedOption.id);
        if (originalOption && !_isEqual(originalOption, editedOption)) {
          changedOptionsData.push({
            original: { name: originalOption.name, name_th: originalOption.name_th, price: originalOption.price },
            new: { name: editedOption.name, name_th: editedOption.name_th, price: editedOption.price }
          });
        }
      });
      
      if (changedOptionsData.length === 0) {
        toast({ description: 'No changes to save.' });
        onOpenChange(false);
        return;
      }
      
      const updatePromises = editedOptions.map(editedOption => {
          const originalOption = options.find(o => o.id === editedOption.id);
          if (originalOption && !_isEqual(originalOption, editedOption)) {
              return updateChoiceGroupOptionAction(restaurantId, groupId, editedOption.id, {
                  name: editedOption.name,
                  name_th: editedOption.name_th,
                  price: editedOption.price,
              });
          }
          return Promise.resolve(null);
      }).filter(Boolean);


      const results = await Promise.all(updatePromises);
      const errors = results.filter(r => r?.error);

      if (errors.length > 0) {
        toast({ variant: 'destructive', title: 'Error saving changes', description: errors.map(e => e?.error).join(', ') });
      } else {
        toast({ title: 'Changes Saved', description: `Successfully updated ${changedOptionsData.length} options.` });
        
        const optionsToRestore = options.filter(opt => changedOptionsData.some(c => c.new.name === opt.name));
        
        setUndoAction({
            description: `Bulk edited ${changedOptionsData.length} options.`,
            execute: async () => {
                 const restorePromises = optionsToRestore.map(opt => 
                    updateChoiceGroupOptionAction(restaurantId, groupId, opt.id, { name: opt.name, name_th: opt.name_th, price: opt.price })
                 );
                 await Promise.all(restorePromises);
            }
        });
        onOpenChange(false);
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bulk Edit Options</DialogTitle>
          <DialogDescription>
            Quickly edit details for the {options.length} selected options. Changes will be saved for all items at once.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
            <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Name (EN)</TableHead>
                    <TableHead>Name (TH)</TableHead>
                    <TableHead className="text-right w-[150px]">Price</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {editedOptions.map(option => (
                <TableRow key={option.id}>
                    <TableCell>
                        <Input
                            value={option.name}
                            onChange={(e) => handleOptionChange(option.id, 'name', e.target.value)}
                            className="font-medium"
                        />
                    </TableCell>
                    <TableCell>
                        <Input
                            value={option.name_th}
                            onChange={(e) => handleOptionChange(option.id, 'name_th', e.target.value)}
                        />
                    </TableCell>
                    <TableCell>
                         <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                            <Input
                                type="number"
                                value={option.price}
                                onChange={(e) => handleOptionChange(option.id, 'price', e.target.value)}
                                className="pl-7 text-right"
                            />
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
