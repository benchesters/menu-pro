
'use client';

import { useState, useTransition, useRef, useEffect } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Download, Loader2, FileCheck2, AlertCircle, Link, FileUp, Save } from 'lucide-react';
import { parse } from 'papaparse';
import { importTranslationsAction } from '@/lib/actions/translation.actions';
import { saveImportUrlAction } from '@/lib/actions/restaurant.actions';
import { useRouter } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslations } from '@/hooks/use-translations';

interface ImportTranslationsDialogProps {
  restaurantId: number;
  translationsImportUrl?: string;
}

interface TranslationImportData {
    key: string;
    en: string;
    th: string;
}

export function ImportTranslationsDialog({ restaurantId, translationsImportUrl }: ImportTranslationsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [isSavingUrl, startSavingUrl] = useTransition();
  const [url, setUrl] = useState(translationsImportUrl || '');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedData, setParsedData] = useState<TranslationImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { t } = useTranslations();
  
  useEffect(() => {
    if (isOpen) {
        setUrl(translationsImportUrl || '');
        resetState();
    }
  }, [translationsImportUrl, isOpen]);

  const resetState = () => {
    setFile(null);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
    setParsedData([]);
    setError(null);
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
        const result = await saveImportUrlAction(restaurantId, 'translation', url);
        if (result.error) {
            toast({ variant: 'destructive', title: 'Error saving URL', description: result.error });
        } else {
            toast({ title: 'URL Saved', description: 'The translations import URL has been saved.' });
        }
    });
  };

  const processParsedData = (data: any[]) => {
    if (data.length === 0) {
        setError('CSV file is empty or invalid.');
        return;
    }
    const requiredHeaders = ['key', 'en', 'th'];
    const headers = Object.keys(data[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers. Required: ${requiredHeaders.join(', ')}`);
        return;
    }

    const finalData = data.map(row => ({
        key: row.key,
        en: row.en || '',
        th: row.th || '',
    })).filter(row => row.key);

    if(finalData.length === 0) {
        setError('No valid data found in the CSV. Each row must have a "key".');
        return;
    }
    setParsedData(finalData);
  };

  const handleImport = () => {
    if (parsedData.length === 0) {
        toast({ variant: 'destructive', title: 'No data to import' });
        return;
    }
    setError(null);

    startTransition(async () => {
        const result = await importTranslationsAction(parsedData);
        if (result?.error) {
            setError(result.error);
        } else {
            toast({ title: 'Import successful', description: `Imported ${result.count} translation keys.` });
            setIsOpen(false);
            router.refresh();
        }
    });
  };

  const isReadyToImport = parsedData.length > 0;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          Import
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Translations</DialogTitle>
          <DialogDescription>
            Import translations by publishing a Google Sheet as a CSV or by uploading a CSV file directly. This will overwrite all existing translations.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
            <Tabs defaultValue="url" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="url"><Link className="mr-2" /> From URL</TabsTrigger>
                    <TabsTrigger value="file"><FileUp className="mr-2" /> Upload File</TabsTrigger>
                </TabsList>
                <TabsContent value="url" className="pt-4">
                    <div className="space-y-2">
                        <label htmlFor="csv-url" className="text-sm font-medium">Translations - Published CSV URL</label>
                        <div className="flex gap-2">
                            <Input id="csv-url" type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" value={url} onChange={(e) => setUrl(e.target.value)} />
                            <Button onClick={handleSaveUrl} variant="outline" size="icon" disabled={isSavingUrl || isFetching || isPending || !url.trim() || url === (translationsImportUrl || '')}>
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
                        <label htmlFor="csv-file" className="text-sm font-medium">Translations - CSV File</label>
                        <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} ref={fileInputRef} />
                    </div>
                </TabsContent>
            </Tabs>
            
            {error && (
                <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    <span>{error}</span>
                </div>
            )}

            {!error && isReadyToImport && (
                <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm flex items-start gap-2">
                    <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>Data processed successfully. Found <strong>{parsedData.length} keys</strong> to import.</span>
                </div>
            )}
        </div>
        <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
            <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Import & Overwrite
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
