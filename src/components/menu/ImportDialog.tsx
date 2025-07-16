
'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parse, unparse } from 'papaparse';
import { importMenuItemsWithProgressAction } from '@/lib/actions/item.actions';
import { saveImportUrlAction } from '@/lib/actions/restaurant.actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, FileCheck2, Loader2, Upload, Trash2, Link, FileUp, Save, Download, HelpCircle, ChevronDown } from 'lucide-react';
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { ScrollArea } from '../ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../ui/accordion';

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

function processMenuImportData(rawData: any[]): { error: string } | { data: MenuItemImportData[], sections: string[], choiceGroups: string[] } {
    if (!Array.isArray(rawData) || rawData.length === 0 || typeof rawData[0] !== 'object' || rawData[0] === null) {
        return { error: 'The provided CSV file appears to be empty or is not a valid CSV file.' };
    }

    const requiredHeaders = ['Dish No', 'item_name', 'section', 'price'];
    const headers = Object.keys(rawData[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        return { error: `The CSV file is missing one or more required headers. It must contain at least: ${requiredHeaders.join(', ')}.` };
    }
    
    const itemsByDishNo = new Map<string, any[]>();
    for (const row of rawData) {
        const dishNo = row['Dish No'];
        if (!dishNo || String(dishNo).trim() === '') continue;

        if (!itemsByDishNo.has(dishNo)) {
            itemsByDishNo.set(dishNo, []);
        }
        itemsByDishNo.get(dishNo)!.push(row);
    }
    
    const finalItems: MenuItemImportData[] = [];
    const allChoiceGroupNames = new Set<string>();
    const commonVariationNames = new Set(['regular', 'small', 'medium', 'large', 'standard', 'ปกติ', 'เล็ก', 'กลาง', 'ใหญ่']);

    for (const [dishNo, rows] of itemsByDishNo.entries()) {
        const firstRow = rows[0];
        
        const getBaseName = (name: string) => {
            if (!name) return '';
            // Only strip variation if there are multiple rows for this dish
            if (rows.length > 1) {
                const match = name.match(/\(([^)]+)\)$/);
                 if (match && commonVariationNames.has(match[1].trim().toLowerCase())) {
                    return name.replace(/\s*\([^)]+\)$/, '').trim();
                }
            }
            return name.trim();
        };

        const baseItemName = getBaseName(firstRow.item_name || '');
        const baseItemNameTh = getBaseName(firstRow.item_name_th || '');

        if (!baseItemName) {
            console.warn(`Skipping Dish No ${dishNo} due to missing base item name.`);
            continue;
        }

        const variations = rows.map(row => {
            const rawVariationName = (row.item_name || '').match(/\(([^)]+)\)$/)?.[1]?.trim() || 'Regular';

            const price = parseFloat(row.price);
            if (isNaN(price)) return null;

            return {
                name: rawVariationName,
                price: price
            };
        }).filter((v): v is { name: string; price: number } => v !== null);

        if (variations.length === 0) {
             const price = parseFloat(firstRow.price);
             if(!isNaN(price)) {
                variations.push({ name: 'Regular', price });
             } else {
                console.warn(`Skipping Dish No ${dishNo} as no valid variations with prices were found.`);
                continue;
             }
        };

        const choiceGroupsString = firstRow.choice_groups || '';
        if (choiceGroupsString) {
            choiceGroupsString.split('|').forEach((name: string) => {
                const trimmedName = name.trim();
                if (trimmedName) allChoiceGroupNames.add(trimmedName);
            });
        }

        finalItems.push({
            item_name: baseItemName,
            item_name_th: baseItemNameTh,
            item_description: firstRow.item_description || '',
            item_description_th: firstRow.item_description_th || '',
            section: firstRow.section,
            image_url: firstRow.image_url || '',
            variations: variations,
            choice_groups: choiceGroupsString,
        });
    }
    
    if (finalItems.length === 0) {
        return { error: "No valid menu items could be extracted from the CSV file. Please check that 'Dish No' and 'price' columns are present and correctly formatted for all items." };
    }
    
    const uniqueSections = Array.from(new Set(finalItems.map(item => item.section)));

    return { data: finalItems, sections: uniqueSections, choiceGroups: Array.from(allChoiceGroupNames) };
}

export function ImportDialog({ restaurantId, allSections, menuImportUrl }: ImportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [isSavingUrl, startSavingUrl] = useTransition();
  const [url, setUrl] = useState(menuImportUrl || '');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedData, setParsedData] = useState<MenuItemImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ items: 0, variations: 0, sections: 0, choiceGroups: 0 });
  const [foundSections, setFoundSections] = useState<string[]>([]);
  const [foundChoiceGroups, setFoundChoiceGroups] = useState<string[]>([]);
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [duplicateHandling, setDuplicateHandling] = useState<DuplicateHandling>('overwrite');
  const [importLog, setImportLog] = useState<string[]>([]);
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
    setCounts({ items: 0, variations: 0, sections: 0, choiceGroups: 0 });
    setFoundSections([]);
    setFoundChoiceGroups([]);
    setWipeData(false);
    setDuplicateHandling('overwrite');
    setImportLog([]);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
        resetState();
        setIsFetching(true);
        parse(selectedFile, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true,
            complete: (results) => {
                const processingResult = processMenuImportData(results.data as any[]);
                if ('error' in processingResult) {
                    setError(processingResult.error);
                } else {
                    setParsedData(processingResult.data);
                    setFoundSections(processingResult.sections);
                    setFoundChoiceGroups(processingResult.choiceGroups);
                    setCounts({
                        items: processingResult.data.length,
                        variations: processingResult.data.reduce((acc, item) => acc + item.variations.length, 0),
                        sections: processingResult.sections.length,
                        choiceGroups: processingResult.choiceGroups.length,
                    });
                }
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
        dynamicTyping: true,
        complete: (results) => {
            const processingResult = processMenuImportData(results.data as any[]);
            if ('error' in processingResult) {
                setError(processingResult.error);
            } else {
                setParsedData(processingResult.data);
                setFoundSections(processingResult.sections);
                setFoundChoiceGroups(processingResult.choiceGroups);
                setCounts({
                    items: processingResult.data.length,
                    variations: processingResult.data.reduce((acc, item) => acc + item.variations.length, 0),
                    sections: processingResult.sections.length,
                    choiceGroups: processingResult.choiceGroups.length,
                });
            }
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
  
  const handleImport = () => {
    if (parsedData.length === 0) {
      toast({ variant: 'destructive', title: 'No data to import' });
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await importMenuItemsWithProgressAction(
        restaurantId,
        parsedData,
        { wipeData, duplicateHandling }
      );
      
      if (result?.logs) {
          setImportLog(result.logs);
      }
      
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
        setTimeout(() => {
            setIsOpen(false);
            router.refresh();
        }, 2000);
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
        'Dish No', 'item_name', 'item_name_th', 'item_description', 'item_description_th',
        'section', 'image_url', 'price', 'choice_groups'
    ];
    const data = [
        {
            'Dish No': 1, item_name: 'Margherita Pizza (Regular)', item_name_th: 'พิซซ่ามาร์เกอริต้า (ปกติ)',
            item_description: 'Classic pizza with tomato, mozzarella, and basil.',
            item_description_th: 'พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และโหระพา',
            section: 'Pizzas', image_url: 'https://placehold.co/600x400.png',
            price: 250, choice_groups: 'Extra Toppings|Dips'
        },
        {
            'Dish No': 1, item_name: 'Margherita Pizza (Large)', item_name_th: 'พิซซ่ามาร์เกอริต้า (ใหญ่)',
            item_description: '',
            item_description_th: '',
            section: 'Pizzas', image_url: '',
            price: 350, choice_groups: 'Extra Toppings|Dips'
        },
        {
            'Dish No': 2, item_name: 'Coke', item_name_th: 'โค้ก',
            item_description: 'Refreshing Coca-Cola.',
            item_description_th: 'โคคา-โคล่า สดชื่น',
            section: 'Drinks', image_url: '',
            price: 30, choice_groups: ''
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
      <Dialog open={isOpen} onOpenChange={(open) => {
        if (!open && !isPending) {
          setIsOpen(false);
          resetState();
        } else if (isPending) {
          return;
        }
        setIsOpen(open);
      }}>
        <TooltipProvider>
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
        </TooltipProvider>

        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('IMPORT_MENU')}</DialogTitle>
             <DialogDescription>
              Import items via Google Sheets URL or CSV file. Choice groups must be separated by a pipe (|).
            </DialogDescription>
             <div className="flex items-center gap-4 pt-1">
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
                          <p className="text-muted-foreground font-mono text-xs">Dish No, item_name, section, price</p>
                          <br />
                          <p className="font-semibold">Optional Fields:</p>
                          <p className="text-muted-foreground font-mono text-xs">item_name_th, item_description, item_description_th, image_url, choice_groups</p>
                      </TooltipContent>
                  </Tooltip>
              </TooltipProvider>
            </div>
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
          {!isPending && !error && parsedData.length > 0 && (
              <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm">
                  <div className="flex items-start gap-2">
                    <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    { wipeData ? (
                        <span>Ready to <strong>replace the entire menu</strong> with <strong>{counts.items} items</strong>.</span>
                    ) : (
                        <span>Data processed successfully. Found <strong>{counts.items} items</strong> and <strong>{counts.variations} variations</strong> across <strong>{counts.sections} sections</strong>. Found <strong>{counts.choiceGroups} choice groups</strong> referenced.</span>
                    )}
                  </div>
                   <Accordion type="single" collapsible className="w-full mt-2 text-green-900">
                    <AccordionItem value="item-1" className="border-b-0">
                        <AccordionTrigger className="text-xs font-semibold py-1 hover:no-underline -ml-1">See details</AccordionTrigger>
                        <AccordionContent className="pb-1 grid grid-cols-2 gap-x-4">
                           <div>
                             <h4 className="font-semibold text-xs mb-1">Sections ({foundSections.length})</h4>
                            <ScrollArea className="h-24 rounded-md border bg-green-500/5 p-2">
                                <ul className="space-y-1">
                                    {foundSections.map(section => (
                                        <li key={section} className="text-xs font-medium">{section}</li>
                                    ))}
                                </ul>
                            </ScrollArea>
                           </div>
                           <div>
                            <h4 className="font-semibold text-xs mb-1">Choice Groups ({foundChoiceGroups.length})</h4>
                            <ScrollArea className="h-24 rounded-md border bg-green-500/5 p-2">
                                <ul className="space-y-1">
                                    {foundChoiceGroups.map(group => (
                                        <li key={group} className="text-xs font-medium">{group}</li>
                                    ))}
                                </ul>
                            </ScrollArea>
                           </div>
                        </AccordionContent>
                    </AccordionItem>
                    </Accordion>
              </div>
          )}
           {isPending && (
              <ScrollArea className="h-40 w-full rounded-md border p-4 bg-muted/50">
                <div className="text-sm font-mono space-y-1">
                  {importLog.map((log, i) => <p key={i}>{log}</p>)}
                </div>
              </ScrollArea>
            )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
            <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
