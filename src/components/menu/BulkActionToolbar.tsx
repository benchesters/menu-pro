
'use client';

import { Button } from '@/components/ui/button';
import { Trash2, X } from 'lucide-react';

interface BulkActionToolbarProps {
  selectedCount: number;
  onDelete: () => void;
  onClear: () => void;
}

export function BulkActionToolbar({ selectedCount, onDelete, onClear }: BulkActionToolbarProps) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-auto">
      <div className="bg-card text-card-foreground rounded-lg shadow-2xl p-2 flex items-center gap-4 border animate-in fade-in-0 slide-in-from-bottom-5">
        <span className="font-semibold text-sm pl-2">{selectedCount} item{selectedCount > 1 ? 's' : ''} selected</span>
        <Button variant="destructive" onClick={onDelete}>
          <Trash2 className="mr-2 h-4 w-4" />
          Move to Trash
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClear}>
          <X className="h-5 w-5" />
          <span className="sr-only">Clear selection</span>
        </Button>
      </div>
    </div>
  );
}
