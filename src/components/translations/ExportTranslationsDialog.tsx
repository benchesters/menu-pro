
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { unparse } from 'papaparse';
import { Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { TranslationDict } from '@/lib/i18n';
import { useTranslations } from '@/hooks/use-translations';

interface ExportTranslationsDialogProps {
  translations: TranslationDict;
}

export function ExportTranslationsDialog({ translations }: ExportTranslationsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslations();

  const handleExport = () => {
    const itemsToExport = Object.entries(translations).map(([key, value]) => ({
        key,
        en: value.en,
        th: value.th,
    }));

    if (itemsToExport.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No items to export',
      });
      return;
    }
    
    const csvString = unparse(itemsToExport, {
      header: true,
      columns: ['key', 'en', 'th']
    });
    
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `translations_export.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Translations to CSV</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground">
            Download all UI translations as a CSV. You can then import this file into a Google Sheet.
          </p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleExport}>
            Export All
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
