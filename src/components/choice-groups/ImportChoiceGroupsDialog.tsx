
'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Download, Loader2, FileCheck2, AlertCircle, Trash2, ExternalLink, Link, FileUp, Save } from 'lucide-react';
import { parse, unparse } from 'papaparse';
import { importChoiceGroupsAction } from '@/lib/actions/choice-group.actions';
import { saveImportUrlAction } from '@/lib/actions/restaurant.actions';
import { useRouter } from 'next/navigation';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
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
import { ScrollArea } from '../ui/scroll-area';

interface ImportChoiceGroupsDialogProps {
  restaurantId: number;
  choiceGroupImportUrl?: string;
}

interface ChoiceGroupImportData {
    group_name: string;
    group_name_th?: string;
    group_description?: string;
    group_description_th?: string;
    quantity_minimum: number;
    quantity_maximum: number;
    options: {
        option_id?: number;
        option_name: string;
        option_name_th?: string;
        option_price: number;
    }[];
}

export function ImportChoiceGroupsDialog({ restaurantId, choiceGroupImportUrl }: ImportChoiceGroupsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [isSavingUrl, startSavingUrl] = useTransition();
  const [url, setUrl] = useState(choiceGroupImportUrl || '');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedData, setParsedData] = useState<ChoiceGroupImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { t } = useTranslations();
  
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);

  const [trashedConflicts, setTrashedConflicts] = useState<string[]>([]);
  const [groupsToOverwrite, setGroupsToOverwrite] = useState<string[]>([]);
  
  const [importLog, setImportLog] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) {
        setUrl(choiceGroupImportUrl || '');
        resetState();
    }
  }, [choiceGroupImportUrl, isOpen]);

  const resetState = () => {
    setFile(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
    setParsedData([]);
    setError(null);
    setWipeData(false);
    setTrashedConflicts([]);
    setGroupsToOverwrite([]);
    setImportLog([]);
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.[0]) return;
    const selectedFile = event.target.files[0];
    
    resetState();
    setFile(selectedFile);
    setIsFetching(true);
    
    parse(selectedFile, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true, // This ensures numbers are parsed as numbers, not strings
        complete: (results) => {
            processParsedData(results.data as any[]);
            setIsFetching(false);
        },
        error: (err) => {
            setError(`Error parsing CSV file: ${err.message}`);
            setIsFetching(false);
        }
    });
  };

  const handleUrlFetch = async () => {
    if (!url) {
      setError('Please provide a URL.');
      return;
    }

    resetState();
    setIsFetching(true);
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Could not fetch the URL. Status: ${response.status} ${response.statusText}`);
        }
        const csvText = await response.text();
        parse(csvText, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true, // This ensures numbers are parsed as numbers, not strings
            complete: (results) => {
                processParsedData(results.data as any[]);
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
        const result = await saveImportUrlAction(restaurantId, 'choiceGroup', url);
        if (result.error) {
            toast({ variant: 'destructive', title: 'Error saving URL', description: result.error });
        } else {
            toast({ title: 'URL Saved', description: 'The choice group import URL has been saved.' });
        }
    });
  };

  const processParsedData = (data: any[]) => {
    if (!Array.isArray(data)) {
        setError('Invalid data format: expected array');
        return;
    }
    
    if (data.length === 0) {
        setError('CSV file is empty or invalid.');
        return;
    }
    
    const requiredHeaders = ['group_name', 'quantity_minimum', 'quantity_maximum', 'option_name', 'option_price'];
    const headers = Object.keys(data[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers. Required: ${requiredHeaders.join(', ')}`);
        return;
    }

    const groupsMap = new Map<string, ChoiceGroupImportData>();
    
    for (const row of data) {
        if (!row || !row.group_name) continue;

        if (!groupsMap.has(row.group_name)) {
             groupsMap.set(row.group_name, {
                group_name: row.group_name,
                group_name_th: row.group_name_th || '',
                group_description: row.group_description || '',
                group_description_th: row.group_description_th || '',
                quantity_minimum: row.quantity_minimum != null ? Number(row.quantity_minimum) : 1,
                quantity_maximum: row.quantity_maximum != null ? Number(row.quantity_maximum) : 1,
                options: [],
            });
        }
        
        const group = groupsMap.get(row.group_name)!;
        if (row.option_name) {
            group.options.push({
                option_id: row.option_id ? Number(row.option_id) : undefined,
                option_name: row.option_name,
                option_name_th: row.option_name_th || '',
                option_price: row.option_price != null ? Number(row.option_price) : 0,
            });
        }
    }

    const finalData = Array.from(groupsMap.values());
    if(finalData.length === 0) {
        setError('No valid group data found in the CSV.');
        return;
    }
    setParsedData(finalData);
  };
  
  const handleImport = () => {
    if (parsedData.length === 0 && !wipeData) {
        toast({ variant: 'destructive', title: 'No data to import' });
        return;
    }
    setError(null);
    setTrashedConflicts([]);
    setImportLog([`Starting import. Wipe data: ${wipeData}.`]);

    startTransition(async () => {
        const result = await importChoiceGroupsAction(
            restaurantId, 
            parsedData, 
            { wipeData, overwriteTrashed: groupsToOverwrite }
        );

        if (result?.logs) {
            setImportLog(result.logs);
        }

        if (result?.error) {
            setError(result.error);
        } else if (result?.success === false && result.conflicts?.trashed) {
            setTrashedConflicts(result.conflicts.trashed);
            setGroupsToOverwrite(result.conflicts.trashed);
        } else if (result?.success) {
            let description = `${result.created} new groups have been added.`;
            if (result.wipedCount && result.wipedCount > 0) {
                description = `Replaced ${result.wipedCount} existing groups with ${result.created ?? 0} from your file.`
            } else if (result.wipedCount && result.wipedCount > 0 && (result.created ?? 0) === 0) {
                description = `Wiped ${result.wipedCount} existing groups. No new groups were imported.`
            }

            toast({ title: 'Import successful', description });
            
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
        'group_id', 'group_name', 'group_name_th', 'group_description', 'group_description_th',
        'quantity_minimum', 'quantity_maximum', 'option_id', 'option_name', 'option_name_th', 'option_price'
    ];
    const data = [
        {
            group_id: 101, group_name: 'Extra Toppings', group_name_th: 'ท็อปปิ้งเพิ่มเติม',
            group_description: 'Add some extras!', group_description_th: 'เพิ่มความพิเศษ!',
            quantity_minimum: 0, quantity_maximum: 0,
            option_id: 1001, option_name: 'Extra Cheese', option_name_th: 'ชีสพิเศษ', option_price: 20
        },
        {
            group_id: 101, group_name: 'Extra Toppings', group_name_th: '',
            group_description: '', group_description_th: '',
            quantity_minimum: '', quantity_maximum: '',
            option_id: 1002, option_name: 'Olives', option_name_th: 'มะกอก', option_price: 15
        },
        {
            group_id: 102, group_name: 'Dips', group_name_th: 'ดิป',
            group_description: 'Choose a dip', group_description_th: 'เลือกดิป',
            quantity_minimum: 1, quantity_maximum: 1,
            option_id: 2001, option_name: 'Garlic Mayo', option_name_th: 'มายองเนสกระเทียม', option_price: 10
        },
         {
            group_id: 102, group_name: 'Dips', group_name_th: '',
            group_description: '', group_description_th: '',
            quantity_minimum: '', quantity_maximum: '',
            option_id: 2002, option_name: 'BBQ Sauce', option_name_th: 'ซอสบาร์บีคิว', option_price: 10
        },
    ];

    const csv = unparse({ fields: headers, data });
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'choice_groups_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalOptions = parsedData.reduce((acc, group) => acc + group.options.length, 0);

  const isConflictState = trashedConflicts.length > 0;
  const isReadyToImport = parsedData.length > 0 || (wipeData && (url || file));

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
        if(!open && !isPending) resetState();
        else if (isPending) return;
        setIsOpen(open);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          {t('IMPORT_GROUPS')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isConflictState ? 'Resolve Import Conflict' : 'Import Choice Groups'}</DialogTitle>
          <DialogDescription>
            {isConflictState 
                ? 'Some groups in your file already exist in the trash. Choose which ones to permanently delete to proceed.'
                : 'Import choice groups by publishing a Google Sheet as a CSV or by uploading a CSV file directly.'
            }
          </DialogDescription>
           <div className="flex items-center gap-4 pt-1">
                <Button variant="link" size="sm" className="p-0 h-auto text-sm" onClick={handleDownloadTemplate}>
                    <Download className="mr-1.5 h-3 w-3" /> Download Template
                </Button>
            </div>
        </DialogHeader>
        <div className="py-4 space-y-4">
            {isConflictState ? (
                <div className="space-y-4">
                    <ScrollArea className="h-72 rounded-md border">
                        <div className="p-4 space-y-2">
                            {trashedConflicts.map(groupName => (
                                <div key={groupName} className="flex items-center space-x-3 p-2 rounded-md border bg-muted/50">
                                    <Checkbox
                                        id={`overwrite-${groupName}`}
                                        checked={groupsToOverwrite.includes(groupName)}
                                        onCheckedChange={(checked) => {
                                            setGroupsToOverwrite(prev => 
                                                checked 
                                                ? [...prev, groupName] 
                                                : prev.filter(g => g !== groupName)
                                            );
                                        }}
                                    />
                                    <Label htmlFor={`overwrite-${groupName}`} className="font-normal flex-1 text-sm">
                                        Permanently delete existing <span className="font-semibold">{groupName}</span> and import new version.
                                    </Label>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                     <a href="/trash" target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'link' }, "p-0 h-auto")}>
                        Not sure? Review items in trash <ExternalLink className="ml-1 h-4 w-4" />
                    </a>
                </div>
            ) : (
                <>
                <Tabs defaultValue="url" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="url"><Link className="mr-2" /> From URL</TabsTrigger>
                        <TabsTrigger value="file"><FileUp className="mr-2" /> Upload File</TabsTrigger>
                    </TabsList>
                    <TabsContent value="url" className="pt-4">
                        <div className="space-y-2">
                            <label htmlFor="csv-url" className="text-sm font-medium">Choice Groups - Published CSV URL</label>
                            <div className="flex gap-2">
                                <Input id="csv-url" type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" value={url} onChange={(e) => setUrl(e.target.value)} />
                                <Button onClick={handleSaveUrl} variant="outline" size="icon" disabled={isSavingUrl || isFetching || isPending || !url.trim() || url === (choiceGroupImportUrl || '')}>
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
                            <label htmlFor="csv-file" className="text-sm font-medium">Choice Groups - CSV File</label>
                            <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} ref={fileInputRef} />
                        </div>
                    </TabsContent>
                </Tabs>
                
                <Separator />
                <div className="flex items-center justify-between space-x-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-3">
                    <div className="flex flex-col space-y-1">
                        <Label htmlFor="wipe-data-switch" className="font-semibold text-yellow-900">Wipe and Replace</Label>
                        <p className="text-sm text-yellow-800/80">Delete all current groups and replace them with the imported data.</p>
                    </div>
                    <Switch id="wipe-data-switch" checked={wipeData} onCheckedChange={handleWipeToggle} className="flex-shrink-0" aria-label="Wipe and replace all existing choice groups"/>
                </div>
                </>
            )}

            {error && (
                <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    <span>{error}</span>
                </div>
            )}

            {!error && !isConflictState && isReadyToImport && !isPending && (
                <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm flex items-start gap-2">
                    <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    { wipeData ? (
                        <span>Ready to <strong>replace all existing groups</strong> with <strong>{parsedData.length} groups</strong> and <strong>{totalOptions} options</strong>.</span>
                    ) : (
                        <span>Data processed successfully. Found <strong>{parsedData.length} groups</strong> and <strong>{totalOptions} options</strong> to import.</span>
                    )}
                </div>
            )}
            {importLog.length > 0 && (
              <ScrollArea className="h-40 w-full rounded-md border p-4 bg-muted/50">
                <div className="text-sm font-mono space-y-1">
                  {importLog.map((log, i) => <p key={i}>{log}</p>)}
                </div>
              </ScrollArea>
            )}
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isPending}>{t('CANCEL')}</Button>
            <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error || (isConflictState && groupsToOverwrite.length === 0)}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isConflictState ? `Overwrite & Import (${groupsToOverwrite.length})` : (wipeData ? 'Wipe & Import' : 'Import')}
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
                            This will move all your existing choice groups to the trash. They can be restored individually. Are you sure you want to proceed?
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
