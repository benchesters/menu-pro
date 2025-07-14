
'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parse, unparse } from 'papaparse';
import { importMenuItemsAction, saveImportUrlAction } from '@/lib/actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, FileCheck2, Loader2, Upload, Trash2, Link, FileUp, Save, Download, HelpCircle } from 'lucide-react';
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
} from "@/components/ui/alert-dialog";
import { useTranslations } from '@/hooks/use-translations';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';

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
  image_url: z.string().url().or(z.literal('')).optional(),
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
    if (isOpen) {
        setUrl(menuImportUrl || '');
        resetState();
    }
  }, [menuImportUrl, isOpen]);

  const resetState = () => {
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
    if (!data || data.length === 0 || typeof data[0] !== 'object' || data[0] === null) {
      setError('CSV file is empty or invalid.');
      return;
    }
    const headers = Object.keys(data[0]);

    // Format 1: Single row per item, variations in a JSON string
    if (headers.includes('variations')) {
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
    } 
    // Format 2: One row per variation
    else {
      const required = ['item_name', 'section', 'price'];
      if (!required.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers: ${required.join(', ')}. Please check your file.`);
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
        if (row.price !== undefined && row.price !== null && String(row.price).trim() !== '') {
          item.variations.push({
            name: row.variation_name || 'Regular',
            price: parseFloat(String(row.price)) || 0,
          });
        }
      }
      const normalizedData = Array.from(itemsMap.values()).filter(item => item.variations.length > 0);
       if(normalizedData.length === 0) {
            setError("No valid items with prices found in the CSV file.");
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

  const handleDownloadTemplate = () => {
    const headers = [
        'item_name', 'item_name_th', 'item_description', 'item_description_th',
        'section', 'image_url', 'variation_name', 'price', 'choice_groups'
    ];
    const data = [
        {
            item_name: 'Margherita Pizza', item_name_th: 'พิซซ่ามาร์เกอริต้า',
            item_description: 'Classic pizza with tomato, mozzarella, and basil.',
            item_description_th: 'พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และโหระพา',
            section: 'Pizzas', image_url: 'https://placehold.co/600x400.png',
            variation_name: 'Regular', price: 250, choice_groups: 'Extra Toppings|Dips'
        },
        {
            item_name: 'Margherita Pizza', item_name_th: 'พิซซ่ามาร์เกอริต้า',
            item_description: 'Classic pizza with tomato, mozzarella, and basil.',
            item_description_th: 'พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และโหระพา',
            section: 'Pizzas', image_url: 'https://placehold.co/600x400.png',
            variation_name: 'Large', price: 350, choice_groups: 'Extra Toppings|Dips'
        },
        {
            item_name: 'Coke', item_name_th: 'โค้ก',
            item_description: 'Refreshing Coca-Cola.',
            item_description_th: 'โคคา-โคล่า สดชื่น',
            section: 'Drinks', image_url: '',
            variation_name: '', price: 30, choice_groups: ''
        },
    ];

    const csv = unparse({ fields: headers, data });
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'menu_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isReadyToImport = parsedData.length > 0 || (wipeData && url);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DialogTrigger asChild>
              <Button variant="outline" size="icon" className="h-12 w-12">
                  <Upload className="h-5 w-5" />
                  <span className="sr-only">{t('IMPORT_MENU')}</span>
              </Button>
            </DialogTrigger>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('IMPORT_MENU')}</p>
          </TooltipContent>
        </Tooltip>

        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('IMPORT_MENU')}</DialogTitle>
            <DialogDescription>
              Import items via Google Sheets URL or CSV file. Choice groups must be separated by a pipe (|).
              <div className="flex items-center gap-4 mt-2">
                  <Button variant="link" size="sm" className="p-0 h-auto text-sm" onClick={handleDownloadTemplate}>
                      <Download className="mr-1.5 h-3 w-3" /> Download Template
                  </Button>
                  <TooltipProvider>
                      <Tooltip>
                          <TooltipTrigger asChild>
                              <span className="text-sm text-primary underline-offset-4 hover:underline flex items-center cursor-help">
                                  <HelpCircle className="mr-1.5 h-3 w-3" /> Required Fields
                              </span>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                              <p className="font-semibold">Required Fields:</p>
                              <p className="text-muted-foreground font-mono text-xs">item_name, section, price</p>
                              <br />
                              <p className="font-semibold">Optional Fields:</p>
                              <p className="text-muted-foreground font-mono text-xs">variation_name, item_name_th, item_description, item_description_th, image_url, choice_groups</p>
                          </TooltipContent>
                      </Tooltip>
                  </TooltipProvider>
              </div>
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
                          <Button onClick={handleSaveUrl} variant="outline" size="icon" disabled={isSavingUrl || isFetching || isPending || !url.trim() || url === (menuImportUrl || '')}>
                              {isSavingUrl ? <Loader2 className="h-4 w-4 animate-spin"/> : <Save className="h-4 w-4" />}
                              <span className="sr-only">Save URL</span>
                          </Button>
                      </div>
                      <Button onClick={handleUrlFetch} disabled={isFetching || isPending || isSavingUrl} className="w-full">
                          {isFetching ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Load Data'}
                      </Button>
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
                  {isPending ? (
                      <span>Importing... this may take a moment.</span>
                  ) : wipeData ? (
                  <span>Ready to <strong>replace the entire menu</strong> with <strong>{counts.items} items</strong> and <strong>{counts.variations} variations</strong>.</span>
                  ) : (
                  <span>Data processed successfully. Found <strong>{counts.items} items</strong> with a total of <strong>{counts.variations} variations</strong> to import.</span>
                  )}
              </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
            <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error}>
              {isPending ? 'Processing...' : (wipeData ? 'Wipe & Import' : 'Import Menu')}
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
