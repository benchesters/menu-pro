'use client';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Trash2, Pencil, X, DollarSign, FolderInput, Languages, Loader2 } from 'lucide-react';
import { useTranslations } from '@/hooks/use-translations';

interface BulkActionToolbarProps {
  selectedCount: number;
  onDelete: () => void;
  onClear: () => void;
  onEdit?: () => void;
  onEditPrices?: () => void;
  onEditInTable?: () => void;
  onMove?: () => void;
  onTranslate?: () => void;
  isTranslating?: boolean;
}

export function BulkActionToolbar({ selectedCount, onClear, onDelete, onEdit, onEditPrices, onEditInTable, onMove, onTranslate, isTranslating }: BulkActionToolbarProps) {
  const { t } = useTranslations();
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-auto">
      <TooltipProvider delayDuration={100}>
        <div className="bg-card text-card-foreground rounded-lg shadow-2xl p-1.5 flex items-center gap-2 border animate-in fade-in-0 slide-in-from-bottom-5">
          <div className="flex items-center">
            <span className="font-semibold text-sm pl-3 pr-2">{selectedCount} {t('SELECTED')}</span>
            <Button variant="ghost" className="text-sm font-semibold h-7 px-2" onClick={onClear}>{t('CLEAR_ALL')}</Button>
          </div>
          
          <Separator orientation="vertical" className="h-6" />

          <div className="flex items-center gap-0">
              {onTranslate && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onTranslate} disabled={isTranslating}>
                               {isTranslating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
                              <span className="sr-only">{t('AI_TRANSLATE')}</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('AI_TRANSLATE')}</TooltipContent>
                  </Tooltip>
              )}
              {onEdit && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">{t('BULK_EDIT')}</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('BULK_EDIT')}</TooltipContent>
                  </Tooltip>
              )}
              {onEditInTable && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEditInTable}>
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">{t('EDIT_IN_TABLE')}</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('EDIT_IN_TABLE')}</TooltipContent>
                  </Tooltip>
              )}
              {onEditPrices && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEditPrices}>
                              <DollarSign className="h-4 w-4" />
                              <span className="sr-only">{t('EDIT_PRICES')}</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('EDIT_PRICES')}</TooltipContent>
                  </Tooltip>
              )}
               {onMove && (
                  <Tooltip>
                      <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onMove}>
                              <FolderInput className="h-4 w-4" />
                              <span className="sr-only">{t('MOVE_TO_SECTION')}</span>
                          </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('MOVE_TO_SECTION')}</TooltipContent>
                  </Tooltip>
              )}
              <Tooltip>
                  <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/80 hover:text-destructive hover:bg-destructive/10" onClick={onDelete}>
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">{t('MOVE_TO_TRASH')}</span>
                      </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('MOVE_TO_TRASH')}</TooltipContent>
              </Tooltip>
          </div>
        </div>
      </TooltipProvider>
    </div>
  );
}
