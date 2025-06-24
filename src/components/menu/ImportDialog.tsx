
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parse, unparse } from 'papaparse';
import { importMenuItemsAction } from '@/lib/actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, Download, FileCheck2, Loader2, Upload, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { Label } from '../ui/label';
import { Switch } from '../ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useTranslations } from '@/hooks/use-translations';

interface ImportDialogProps {
  restaurantId: number;
  allSections: string[];
}

const MenuItemImportSchema = z.object({
  item_name: z.string().min(1),
  item_name_th: z.string().optional(),
  item_description: z.string().optional(),
  item_description_th: z.string().optional(),
  section: z.string().min(1),
  image_url: z.string().optional(),
  variations: z.array(z.object({
    name: z.string().min(1),
    price: z.number().min(0),
  })).min(1),
  choice_groups: z.string().optional(),
});
type MenuItemImportData = z.infer<typeof MenuItemImportSchema>;


export function ImportDialog({ restaurantId, allSections }: ImportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<MenuItemImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ items: 0, variations: 0 });
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const { t } = useTranslations();

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setError(null);
    setCounts({ items: 0, variations: 0 });
    setWipeData(false);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    resetState();
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
        if (selectedFile.type !== 'text/csv') {
            setError('Please upload a valid CSV file.');
            return;
        }
        setFile(selectedFile);
        parse(selectedFile, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                processParsedData(results.data);
            },
            error: (err) => {
                setError(`Error parsing CSV: ${err.message}`);
            }
        });
    }
  };

  const processParsedData = (data: any[]) => {
    if (data.length === 0) {
        setError('CSV file is empty or invalid.');
        return;
    }
    const headers = Object.keys(data[0]);

    if (headers.includes('variations')) { // Single row per item format
      const required = ['item_name', 'section', 'variations'];
      if (!required.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers for this format. Required: ${required.join(', ')}`);
        return;
      }
      try {
        const normalizedData = data.map(row => {
          if (!row.item_name || !row.section || !row.variations) return null;
          let variations;
          try {
            variations = JSON.parse(row.variations);
          } catch(e) {
            throw new Error(`Invalid JSON in 'variations' column for item "${row.item_name}"`);
          }

          if (!Array.isArray(variations) || variations.length === 0) return null;
          
          return {
            item_name: row.item_name,
            item_name_th: row.item_name_th || '',
            item_description: row.item_description || '',
            item_description_th: row.item_description_th || '',
            section: row.section,
            image_url: row.image_url || '',
            variations: variations.map((v: any) => ({ name: v.name, price: parseFloat(v.price) || 0 })),
            choice_groups: row.choice_groups || '',
          };
        }).filter(Boolean) as MenuItemImportData[];

        if(normalizedData.length === 0) {
            setError("No valid items found in the CSV file.");
            return;
        }
        setParsedData(normalizedData);
        setCounts({
            items: normalizedData.length,
            variations: normalizedData.reduce((acc, item) => acc + item.variations.length, 0),
        });
      } catch (e: any) {
        setError(e.message || 'Failed to parse the "variations" JSON column. Please ensure it is correctly formatted.');
      }
    } else { // Variation per row format
      const required = ['item_name', 'section', 'variation_name', 'price'];
      if (!required.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers for this format. Required: ${required.join(', ')}`);
        return;
      }
      const itemsMap = new Map<string, MenuItemImportData>();
      for (const row of data) {
        if (!row.item_name || !row.section) continue;

        if (!itemsMap.has(row.item_name)) {
          itemsMap.set(row.item_name, {
            item_name: row.item_name,
            item_name_th: row.item_name_th || '',
            item_description: row.item_description || '',
            item_description_th: row.item_description_th || '',
            section: row.section,
            image_url: row.image_url || '',
            variations: [],
            choice_groups: row.choice_groups || '',
          });
        }

        const item = itemsMap.get(row.item_name)!;
        if (row.variation_name && row.price !== undefined) {
          item.variations.push({
            name: row.variation_name,
            price: parseFloat(row.price) || 0,
          });
        }
      }
      const normalizedData = Array.from(itemsMap.values()).filter(item => item.variations.length > 0);
       if(normalizedData.length === 0) {
            setError("No valid items with variations found in the CSV file.");
            return;
        }
      setParsedData(normalizedData);
      setCounts({
        items: normalizedData.length,
        variations: normalizedData.reduce((acc, item) => acc + item.variations.length, 0),
      });
    }
  };

  const handleImport = () => {
    if (parsedData.length === 0) {
      toast({ variant: 'destructive', title: 'No data to import' });
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await importMenuItemsAction(restaurantId, parsedData, { wipeData });
      if (result?.error) {
        setError(result.error);
      } else {
        let description = `Created ${result.created} new items and updated ${result.updated} existing items.`;
        if (result.wiped) {
            description = `Replaced the entire menu with ${result.created} new items.`
        }
        toast({
          title: 'Import Successful',
          description,
        });
        setIsOpen(false);
        router.refresh();
      }
    });
  };

  const handleWipeToggle = (checked: boolean) => {
    if (checked) {
        setShowWipeConfirm(true);
    } else {
        setWipeData(false);
    }
  }
  
  const downloadTemplate = (format: 'single-row' | 'multi-row') => {
    let templateData, columns;
    if (format === 'single-row') {
        templateData = [{
            item_name: "Margherita Pizza",
            item_name_th: "พิซซ่ามาการิต้า",
            item_description: "Classic pizza with tomato, mozzarella, and basil.",
            item_description_th: "พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และใบโหระพา",
            section: "Pizza",
            image_url: "https://placehold.co/600x400.png",
            variations: JSON.stringify([{name: "Medium 10\"", price: 250}, {name: "Large 12\"", price: 350}]),
            choice_groups: "Size,Extra Toppings",
        }];
        columns = ['item_name', 'item_name_th', 'item_description', 'item_description_th', 'section', 'image_url', 'variations', 'choice_groups'];
    } else {
        templateData = [{
            item_name: "Margherita Pizza",
            item_name_th: "พิซซ่ามาการิต้า",
            item_description: "Classic pizza with tomato, mozzarella, and basil.",
            item_description_th: "พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และใบโหระพา",
            section: "Pizza",
            image_url: "https://placehold.co/600x400.png",
            variation_name: "Medium 10\"",
            price: 250,
            choice_groups: "Size,Extra Toppings",
        }, {
            item_name: "Margherita Pizza",
            item_name_th: "", item_description: "", item_description_th: "", section: "", image_url: "",
            variation_name: "Large 12\"",
            price: 350,
            choice_groups: "Size,Extra Toppings",
        }];
        columns = ['item_name', 'item_name_th', 'item_description', 'item_description_th', 'section', 'image_url', 'variation_name', 'price', 'choice_groups'];
    }

    const csvString = unparse(templateData, { columns });
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `menu_import_template_${format}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
        if(!open) resetState();
        setIsOpen(open);
    }}>
      <DialogTrigger asChild>
        <Button className="bg-green-600 hover:bg-green-700 text-white h-12 w-full sm:w-auto">
            <Upload className="mr-2 h-4 w-4" />
            {t('IMPORT_CSV')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Menu from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV to create or update menu items. By default, items are matched by name and existing items will be overwritten.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-2">
              <label htmlFor="csv-upload" className="text-sm font-medium">CSV File</label>
              <Input id="csv-upload" type="file" accept=".csv" onChange={handleFileChange} />
          </div>
          <Separator />
            <div className="flex items-center justify-between space-x-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-3">
                <div className="flex flex-col space-y-1">
                    <Label htmlFor="wipe-data-switch" className="font-semibold text-yellow-900">Wipe and Replace</Label>
                    <p className="text-sm text-yellow-800/80">Delete all current menu items and replace them with the uploaded file.</p>
                </div>
                <Switch id="wipe-data-switch" checked={wipeData} onCheckedChange={handleWipeToggle} className="flex-shrink-0" aria-label="Wipe and replace all existing menu items"/>
            </div>
           <div className="space-y-2">
                <p className="text-sm font-medium">Download a template:</p>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => downloadTemplate('multi-row')}>
                        <Download className="mr-2 h-4 w-4" />
                        Variation per Row
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => downloadTemplate('single-row')}>
                        <Download className="mr-2 h-4 w-4" />
                        Single Item per Row
                    </Button>
                </div>
            </div>

          {error && (
              <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  <span>{error}</span>
              </div>
          )}
          {file && !error && parsedData.length > 0 && (
              <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm flex items-start gap-2">
                  <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  {wipeData ? (
                    <span>Ready to <strong>replace the entire menu</strong> with <strong>{counts.items} items</strong> and <strong>{counts.variations} variations</strong> from the file.</span>
                  ) : (
                    <span>Ready to import <strong>{counts.items} items</strong> with a total of <strong>{counts.variations} variations</strong>.</span>
                  )}
              </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleImport} disabled={isPending || parsedData.length === 0 || !!error}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {wipeData ? 'Wipe & Import' : 'Import Menu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <AlertDialog open={showWipeConfirm} onOpenChange={setShowWipeConfirm}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <div className="flex items-center space-x-2">
                    <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                        <Trash2 className="w-6 h-6 text-destructive" />
                    </div>
                    <div className="flex-1">
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription className="pt-1">
                            This action cannot be undone. This will permanently remove all existing menu items and replace them with the content from your file.
                        </AlertDialogDescription>
                    </div>
                </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => {
                    setShowWipeConfirm(false);
                    setWipeData(false);
                }}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                    className={buttonVariants({ variant: "destructive" })}
                    onClick={() => {
                        setWipeData(true);
                        setShowWipeConfirm(false);
                    }}
                >
                    Yes, Wipe and Replace
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
