'use client';

import { Button } from '@/components/ui/button';
import { Trash2, Pencil } from 'lucide-react';

interface BulkActionToolbarProps {
  selectedCount: number;
  onDelete: () => void;
  onClear: () => void;
  onEditPrices?: () => void;
  noun?: string;
}

export function BulkActionToolbar({ selectedCount, onDelete, onClear, onEditPrices, noun = 'item' }: BulkActionToolbarProps) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-auto">
      <div className="bg-card text-card-foreground rounded-lg shadow-2xl p-2 flex items-center gap-4 border animate-in fade-in-0 slide-in-from-bottom-5">
        <span className="font-semibold text-sm pl-2">{selectedCount} {noun}{selectedCount > 1 ? 's' : ''} selected</span>
        {onEditPrices && (
            <Button variant="outline" onClick={onEditPrices}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit Prices
            </Button>
        )}
        <Button variant="destructive" onClick={onDelete}>
          <Trash2 className="mr-2 h-4 w-4" />
          Move to Trash
        </Button>
        <Button variant="ghost" onClick={onClear}>
          Clear All
        </Button>
      </div>
    </div>
  );
}
