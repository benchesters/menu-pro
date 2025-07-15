
'use client';

import { useState, useTransition, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { updateChoiceGroupOptionAction } from '@/lib/actions/choice-group.actions';
import { Loader2 } from 'lucide-react';
import { ToppingOption } from '@/lib/types';
import _isEqual from 'lodash/isEqual';
import { Input } from '@/components/ui/input';
import { useTranslations } from '@/hooks/use-translations';

interface BulkOptionEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  options: ToppingOption[];
  restaurantId: number;
  groupId: number;
}

type EditableOptionForDialog = Omit<ToppingOption, 'price'> & { price: string | number };

export function BulkOptionEditorDialog({ isOpen, onOpenChange, options, restaurantId, groupId }: BulkOptionEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const [editedOptions, setEditedOptions] = useState<EditableOptionForDialog[]>([]);
  const { t } = useTranslations();

  useEffect(() => {
    if (isOpen) {
      setEditedOptions(options.map(o => ({...o})));
    }
  }, [options, isOpen]);

  const handleOptionChange = (optionId: number, field: 'name' | 'name_th' | 'price', value: string) => {
    setEditedOptions(currentOptions =>
      currentOptions.map(opt => {
        if (opt.id === optionId) {
          return { ...opt, [field]: value };
        }
        return opt;
      })
    );
  };
  

  const handleSaveChanges = () => {
    startTransition(async () => {
      const changedOptionsData: { original: Partial<ToppingOption>, new: Partial<ToppingOption>, id: number }[] = [];
      
      editedOptions.forEach(editedOption => {
        const originalOption = options.find(o => o.id === editedOption.id);
        
        const normalizedEditedOption = {
            ...editedOption,
            price: parseFloat(String(editedOption.price).trim() || '0')
        };

        if (originalOption && !_isEqual(originalOption, normalizedEditedOption)) {
            changedOptionsData.push({
                original: { name: originalOption.name, name_th: originalOption.name_th, price: originalOption.price },
                new: { name: normalizedEditedOption.name, name_th: normalizedEditedOption.name_th, price: normalizedEditedOption.price },
                id: originalOption.id
            });
        }
      });
      
      if (changedOptionsData.length === 0) {
        toast({ description: t('NO_CHANGES_TO_SAVE') });
        onOpenChange(false);
        return;
      }
      
      const updatePromises = changedOptionsData.map(change => {
          return updateChoiceGroupOptionAction(restaurantId, groupId, change.id, change.new);
      });


      const results = await Promise.all(updatePromises);
      const errors = results.filter(r => r?.error);

      if (errors.length > 0) {
        toast({ variant: 'destructive', title: 'Error saving changes', description: errors.map(e => e?.error).join(', ') });
      } else {
        toast({ title: 'Changes Saved', description: `Successfully updated ${changedOptionsData.length} options.` });
        
        const optionsToRestore = options.filter(opt => changedOptionsData.some(c => c.id === opt.id));
        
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
          <DialogTitle>{t('BULK_EDIT_OPTIONS_TITLE')}</DialogTitle>
          <DialogDescription>
            {t('BULK_EDIT_OPTIONS_DESC', { count: options.length })}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
            <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('NAME_EN')}</TableHead>
                    <TableHead>{t('NAME_TH')}</TableHead>
                    <TableHead className="text-right w-[150px]">{t('PRICE')}</TableHead>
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
                                type="text"
                                inputMode="decimal"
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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleSaveChanges} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('SAVE_CHANGES')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
