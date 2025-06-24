
'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parse } from 'papaparse';
import { importMenuItemsAction, saveImportUrlAction } from '@/lib/actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, FileCheck2, Loader2, Upload, Trash2, Link, FileUp, Save } from 'lucide-react';
import { z } from 'zod';
import { Label } from '../ui/label';
import { Switch } from '../ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  menuImportUrl?: string;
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

type DuplicateHandling = 'overwrite' | 'skip';

export function ImportDialog({ restaurantId, allSections, menuImportUrl }: ImportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [isSavingUrl, startSavingUrl] = useTransition();
  const [url, setUrl] = useState(menuImportUrl || '');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedData, setParsedData] = useState<MenuItemImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ items: 0, variations: 0 });
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [duplicateHandling, setDuplicateHandling] = useState<DuplicateHandling>('overwrite');
  const { toast } = useToast();
  const router = useRouter();
  const { t } = useTranslations();

  useEffect(() => {
    if (!isOpen) {
        setUrl(menuImportUrl || '');
    }
  }, [menuImportUrl, isOpen]);

  const resetState = () => {
    // Keep the URL
    setFile(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
    setParsedData([]);
    setError(null);
    setCounts({ items: 0, variations: 0 });
    setWipeData(false);
    setDuplicateHandling('overwrite');
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
        resetState();
        setUrl('');
        setFile(selectedFile);
        setIsFetching(true);
        parse(selectedFile, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                processParsedData(results.data);
                setIsFetching(false);
            },
            error: (err) => {
                setError(`Error parsing CSV file: ${err.message}`);
                setIsFetching(false);
            }
        });
    }
  };

  const handleUrlFetch = async () => {
    resetState();

    if (!url) {
      setError('Please enter a URL.');
      return;
    }
    setIsFetching(true);
    setError(null);
    try {
      // Use a proxy to bypass CORS issues if necessary.
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Could not fetch the URL. Status: ${response.status} ${response.statusText}`);
      }
      const csvText = await response.text();
      parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
            processParsedData(results.data);
        },
        error: (err) => {
            setError(`Error parsing CSV from URL: ${err.message}`);
        }
      });
    } catch (e: any) {
        setError(`Failed to fetch or parse from URL: ${e.message}`);
    } finally {
        setIsFetching(false);
    }
  };

  const handleSaveUrl = () => {
    startSavingUrl(async () => {
        const result = await saveImportUrlAction(restaurantId, 'menu', url);
        if (result.error) {
            toast({ variant: 'destructive', title: 'Error saving URL', description: result.error });
        } else {
            toast({ title: 'URL Saved', description: 'The menu import URL has been saved.' });
        }
    });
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
      const result = await importMenuItemsAction(restaurantId, parsedData, { wipeData, duplicateHandling });
      if (result?.error) {
        setError(result.error);
      } else {
        let description = `Created ${result.created} new items, updated ${result.updated}, and skipped ${result.skipped}.`;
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

  const isReadyToImport = parsedData.length > 0 || (wipeData && (url || file));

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
          <DialogTitle>Import Menu</DialogTitle>
          <DialogDescription>
            Import menu items by publishing a Google Sheet as a CSV or by uploading a CSV file. 
            Choice groups must be separated by a pipe character (|).
            Example: <code className="bg-muted px-1 py-0.5 rounded text-xs">Sauces|Toppings|Extras</code>
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="url" className="w-full pt-4">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="url"><Link className="mr-2" /> From URL</TabsTrigger>
                <TabsTrigger value="file"><FileUp className="mr-2" /> Upload File</TabsTrigger>
            </TabsList>
            <TabsContent value="url" className="pt-4">
                <div className="space-y-2">
                    <label htmlFor="csv-url" className="text-sm font-medium">Menu Items - Published CSV URL</label>
                    <div className="flex gap-2">
                        <Input id="csv-url" type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" value={url} onChange={(e) => setUrl(e.target.value)} />
                        <Button onClick={handleSaveUrl} variant="outline" disabled={isSavingUrl || isFetching || isPending || !url.trim() || url === (menuImportUrl || '')}>
                            {isSavingUrl ? <Loader2 className="h-4 w-4 animate-spin"/> : <Save className="h-4 w-4" />}
                        </Button>
                        <Button onClick={handleUrlFetch} disabled={isFetching || isPending || isSavingUrl}>
                            {isFetching ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Load Data'}
                        </Button>
                    </div>
                </div>
            </TabsContent>
            <TabsContent value="file" className="pt-4">
                 <div className="space-y-2">
                    <label htmlFor="csv-file" className="text-sm font-medium">Menu Items - CSV File</label>
                    <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} ref={fileInputRef} />
                </div>
            </TabsContent>
        </Tabs>
          
        <Separator />

        <div className="space-y-4">
            <div className="rounded-lg border p-3">
                <Label className="font-semibold">Duplicate Handling</Label>
                <p className="text-sm text-muted-foreground pb-2">If an item in your file has the same name as an existing item.</p>
                <RadioGroup value={duplicateHandling} onValueChange={(value) => setDuplicateHandling(value as DuplicateHandling)} className="mt-2 space-y-1">
                    <div>
                        <RadioGroupItem value="overwrite" id="overwrite" className="peer sr-only" />
                        <Label htmlFor="overwrite" className="flex items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <span>Overwrite existing items</span>
                        </Label>
                    </div>
                    <div>
                        <RadioGroupItem value="skip" id="skip" className="peer sr-only" />
                        <Label htmlFor="skip" className="flex items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                           <span>Skip duplicate items</span>
                        </Label>
                    </div>
                </RadioGroup>
            </div>
             <div className="flex items-center justify-between space-x-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-3">
                <div className="flex flex-col space-y-1">
                    <Label htmlFor="wipe-data-switch" className="font-semibold text-yellow-900">Wipe and Replace</Label>
                    <p className="text-sm text-yellow-800/80">Delete all current menu items and replace them with the imported data.</p>
                </div>
                <Switch id="wipe-data-switch" checked={wipeData} onCheckedChange={handleWipeToggle} className="flex-shrink-0" aria-label="Wipe and replace all existing menu items"/>
            </div>
        </div>

        {error && (
            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
            </div>
        )}
        {!error && isReadyToImport && (
            <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm flex items-start gap-2">
                <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                {wipeData ? (
                <span>Ready to <strong>replace the entire menu</strong> with <strong>{counts.items} items</strong> and <strong>{counts.variations} variations</strong>.</span>
                ) : (
                <span>Data processed successfully. Found <strong>{counts.items} items</strong> with a total of <strong>{counts.variations} variations</strong> to import.</span>
                )}
            </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isPending ? `Processing ${counts.items} items...` : (wipeData ? 'Wipe & Import' : 'Import Menu')}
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
