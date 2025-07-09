'use client';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Loader2, AlertTriangle } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useTranslations } from '@/hooks/use-translations';

interface OverwriteConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  conflicts: { name: string; current_th: string }[];
  onConfirm: () => void;
  isPending: boolean;
}

export function OverwriteConfirmDialog({ isOpen, onOpenChange, conflicts, onConfirm, isPending }: OverwriteConfirmDialogProps) {
  const { t } = useTranslations();

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !isPending && onOpenChange(open)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-start gap-4">
            <div className="pt-1">
              <AlertTriangle className="h-6 w-6 text-yellow-500" />
            </div>
            <div className="text-left">
              <AlertDialogTitle>Overwrite Existing Translations?</AlertDialogTitle>
              <AlertDialogDescription className="mt-2">
                The following sections already have Thai translations. Do you want to overwrite them with new AI translations?
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        
        <ScrollArea className="max-h-60 w-full rounded-md border p-4 my-4">
          <ul className="space-y-2 text-sm">
            {conflicts.map(conflict => (
              <li key={conflict.name} className="flex justify-between items-center">
                <span className="font-semibold text-foreground">{conflict.name}</span>
                <span className="text-muted-foreground truncate max-w-[50%]">({conflict.current_th})</span>
              </li>
            ))}
          </ul>
        </ScrollArea>
        
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onOpenChange(false)}>Cancel</AlertDialogCancel>
          <Button onClick={onConfirm} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Overwrite ({conflicts.length})
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
