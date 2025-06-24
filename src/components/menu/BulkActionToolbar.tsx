
'use client';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Trash2, Pencil, X, DollarSign } from 'lucide-react';

interface BulkActionToolbarProps {
  selectedCount: number;
  onDelete: () => void;
  onClear: () => void;
  onEditPrices?: () => void;
  onEditInTable?: () => void;
}

export function BulkActionToolbar({ selectedCount, onDelete, onClear, onEditPrices, onEditInTable }: BulkActionToolbarProps) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-auto">
      <TooltipProvider delayDuration={100}>
        <div className="bg-card text-card-foreground rounded-lg shadow-2xl p-1.5 flex items-center gap-2 border animate-in fade-in-0 slide-in-from-bottom-5">
          <div className="flex items-center">
            <span className="font-semibold text-sm pl-3 pr-2">{selectedCount} selected</span>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClear}>
                        <X className="h-4 w-4" />
                        <span className="sr-only">Clear selection</span>
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Clear selection</TooltipContent>
            </Tooltip>
          </div>
          
          <Separator orientation="vertical" className="h-6" />

          <div className="flex items-center gap-0">
              {onEditInTable && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEditInTable}>
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">Edit in Table</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>Edit in Table</TooltipContent>
                  </Tooltip>
              )}
              {onEditPrices && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEditPrices}>
                              <DollarSign className="h-4 w-4" />
                              <span className="sr-only">Edit Prices</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>Edit Prices</TooltipContent>
                  </Tooltip>
              )}
              <Tooltip>
                  <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/80 hover:text-destructive hover:bg-destructive/10" onClick={onDelete}>
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Move to Trash</span>
                      </Button>
                  </TooltipTrigger>
                  <TooltipContent>Move to Trash</TooltipContent>
              </Tooltip>
          </div>
        </div>
      </TooltipProvider>
    </div>
  );
}
