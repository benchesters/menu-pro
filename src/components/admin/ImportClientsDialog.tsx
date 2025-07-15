
'use client';

import { useState, useTransition, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Loader2, FileCheck2, AlertCircle, Trash2 } from 'lucide-react';
import { parse } from 'papaparse';
import { importClientsAction } from '@/lib/actions/restaurant.actions';
import { useRouter } from 'next/navigation';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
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
import { buttonVariants } from '../ui/button';

interface ClientImportData {
    restaurant_id: number;
    restaurant_name: string; // for display, not used in logic
    contact_name: string;
    contact_email: string;
    is_live: boolean;
    is_approved?: boolean;
    subscription_amount: number;
    subscription_frequency: 'monthly' | 'annual';
    subscription_length_in_months: number;
}

type DuplicateHandling = 'overwrite' | 'skip';

export function ImportClientsDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedData, setParsedData] = useState<ClientImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ clients: 0 });
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [duplicateHandling, setDuplicateHandling] = useState<DuplicateHandling>('overwrite');
  const { toast } = useToast();
  const router = useRouter();

  const resetState = () => {
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
    setParsedData([]);
    setError(null);
    setCounts({ clients: 0 });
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
            dynamicTyping: true, // Auto-convert types
            complete: (results) => {
                processParsedData(results.data as any[]);
                setIsFetching(false);
            },
            error: (err) => {
                setError(`Error parsing CSV file: ${err.message}`);
                setIsFetching(false);
            }
        });
    }
  };

  const processParsedData = (data: any[]) => {
    if (data.length === 0) {
        setError('CSV file is empty or invalid.');
        return;
    }
    const requiredHeaders = ['restaurant_id', 'contact_name', 'contact_email', 'is_live', 'subscription_amount', 'subscription_frequency', 'subscription_length_in_months'];
    const headers = Object.keys(data[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers. Required: ${requiredHeaders.join(', ')}`);
        return;
    }

    try {
        const normalizedData = data.map(row => {
          if (!row.restaurant_id || !row.contact_name) return null;
          
          return {
            restaurant_id: Number(row.restaurant_id),
            restaurant_name: row.restaurant_name || `ID: ${row.restaurant_id}`,
            contact_name: String(row.contact_name),
            contact_email: String(row.contact_email),
            is_live: String(row.is_live).toLowerCase() === 'true',
            is_approved: row.is_approved !== undefined ? String(row.is_approved).toLowerCase() === 'true' : undefined,
            subscription_amount: Number(row.subscription_amount),
            subscription_frequency: (['monthly', 'annual'].includes(row.subscription_frequency) ? row.subscription_frequency : 'monthly') as 'monthly' | 'annual',
            subscription_length_in_months: Number(row.subscription_length_in_months),
          };
        }).filter((item): item is ClientImportData => item !== null);

        if(normalizedData.length === 0) {
            setError("No valid client data found in the CSV file.");
            return;
        }
        setParsedData(normalizedData);
        setCounts({ clients: normalizedData.length });
      } catch (e: any) {
        setError(e.message || 'Failed to parse the CSV data. Please check the file format.');
      }
  };
  
  const handleImport = () => {
    if (parsedData.length === 0) {
      toast({ variant: 'destructive', title: 'No data to import' });
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await importClientsAction(parsedData, { wipeData, duplicateHandling });
      if (result?.error) {
        setError(result.error);
      } else {
        let description = `Onboarded ${result.created} new clients, updated ${result.updated}, and skipped ${result.skipped}.`;
        if (result.wipedCount) {
            description = `De-onboarded ${result.wipedCount} clients, then processed the file: ${result.created} onboarded, ${result.updated} updated.`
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

  const isReadyToImport = parsedData.length > 0;

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
        if(!open) resetState();
        setIsOpen(open);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          Import Clients
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Clients from CSV</DialogTitle>
          <DialogDescription>
            Onboard new clients or update existing ones by uploading a CSV file.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-4">
            <label htmlFor="csv-file" className="text-sm font-medium">Client Data - CSV File</label>
            <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} ref={fileInputRef} />
        </div>
          
        <Separator />

        <div className="space-y-4">
            <div className="rounded-lg border p-3">
                <Label className="font-semibold">Duplicate Handling</Label>
                <p className="text-sm text-muted-foreground pb-2">If a restaurant ID in your file is already an onboarded client.</p>
                <RadioGroup value={duplicateHandling} onValueChange={(value) => setDuplicateHandling(value as DuplicateHandling)} className="mt-2 space-y-1">
                    <div>
                        <RadioGroupItem value="overwrite" id="overwrite" className="peer sr-only" />
                        <Label htmlFor="overwrite" className="flex items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                            <span>Overwrite existing client data</span>
                        </Label>
                    </div>
                    <div>
                        <RadioGroupItem value="skip" id="skip" className="peer sr-only" />
                        <Label htmlFor="skip" className="flex items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                           <span>Skip duplicate clients</span>
                        </Label>
                    </div>
                </RadioGroup>
            </div>
             <div className="flex items-center justify-between space-x-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-3">
                <div className="flex flex-col space-y-1">
                    <Label htmlFor="wipe-data-switch" className="font-semibold text-yellow-900">De-onboard All First</Label>
                    <p className="text-sm text-yellow-800/80">De-onboard all current clients before importing from this file.</p>
                </div>
                <Switch id="wipe-data-switch" checked={wipeData} onCheckedChange={handleWipeToggle} className="flex-shrink-0" aria-label="Wipe and replace all existing clients"/>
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
                ) : (
                <span>Data processed successfully. Found <strong>{counts.clients} clients</strong> to import.</span>
                )}
            </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={isPending || isFetching || !isReadyToImport || !!error}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isPending ? 'Processing...' : (wipeData ? 'De-onboard & Import' : 'Import Clients')}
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
                            This will de-onboard ALL existing clients. This action can be undone from the undo toast.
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
                    Yes, De-onboard All First
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
