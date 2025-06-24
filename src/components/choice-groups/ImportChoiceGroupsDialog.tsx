
'use client';

import { useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, Download, Loader2, FileCheck2, AlertCircle, Trash2, ExternalLink, ChevronsRight } from 'lucide-react';
import { parse, unparse } from 'papaparse';
import { importChoiceGroupsAction } from '@/lib/actions';
import { useRouter } from 'next/navigation';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import Link from 'next/link';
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

interface ImportChoiceGroupsDialogProps {
  restaurantId: number;
}

interface ChoiceGroupImportData {
    group_name: string;
    group_name_th?: string;
    group_description?: string;
    group_description_th?: string;
    quantity_minimum: number;
    quantity_maximum: number;
    options: {
        option_name: string;
        option_name_th?: string;
        option_price: number;
    }[];
}

export function ImportChoiceGroupsDialog({ restaurantId }: ImportChoiceGroupsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ChoiceGroupImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { t } = useTranslations();
  
  const [wipeData, setWipeData] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);

  const [trashedConflicts, setTrashedConflicts] = useState<string[]>([]);
  const [groupsToOverwrite, setGroupsToOverwrite] = useState<string[]>([]);

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setError(null);
    setWipeData(false);
    setTrashedConflicts([]);
    setGroupsToOverwrite([]);
  }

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
    const requiredHeaders = ['group_name', 'quantity_minimum', 'quantity_maximum', 'option_name', 'option_price'];
    const headers = Object.keys(data[0]);
    if (!requiredHeaders.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers. Required: ${requiredHeaders.join(', ')}`);
        return;
    }

    const groupsMap = new Map<string, ChoiceGroupImportData>();
    
    for (const row of data) {
        if (!row.group_name) continue;

        if (!groupsMap.has(row.group_name)) {
            groupsMap.set(row.group_name, {
                group_name: row.group_name,
                group_name_th: row.group_name_th || '',
                group_description: row.group_description || '',
                group_description_th: row.group_description_th || '',
                quantity_minimum: parseInt(row.quantity_minimum, 10) || 1,
                quantity_maximum: parseInt(row.quantity_maximum, 10) || 1,
                options: [],
            });
        }

        const group = groupsMap.get(row.group_name)!;
        if (row.option_name) {
             group.options.push({
                option_name: row.option_name,
                option_name_th: row.option_name_th || '',
                option_price: parseFloat(row.option_price) || 0,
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

    startTransition(async () => {
        const result = await importChoiceGroupsAction(restaurantId, parsedData, { wipeData, overwriteTrashed: groupsToOverwrite });

        if (result?.error) {
            setError(result.error);
        } else if (result.success === false && result.conflicts?.trashed) {
            setTrashedConflicts(result.conflicts.trashed);
            setGroupsToOverwrite(result.conflicts.trashed); // Pre-select all for convenience
        } else if (result.success) {
            let description = `${result.count ?? 0} new groups have been added.`;
            if (result.wipedCount && result.wipedCount > 0) {
                description = `Replaced ${result.wipedCount} existing groups with ${result.count ?? 0} from your file.`
            } else if (result.wipedCount && result.wipedCount > 0 && (result.count ?? 0) === 0) {
                description = `Wiped ${result.wipedCount} existing groups. No new groups were imported.`
            }

            toast({ title: 'Import successful', description });
            setIsOpen(false);
            router.refresh();
        }
    });
  };

  const downloadTemplate = () => {
    const templateData = [{
      group_name: 'Example Size Group',
      group_name_th: 'กลุ่มขนาดตัวอย่าง',
      group_description: 'Choose your size',
      group_description_th: 'เลือกขนาดของคุณ',
      quantity_minimum: 1,
      quantity_maximum: 1,
      option_name: 'Small',
      option_name_th: 'เล็ก',
      option_price: 0,
    }, {
      group_name: 'Example Size Group',
      group_name_th: '',
      group_description: '',
      group_description_th: '',
      quantity_minimum: 1,
      quantity_maximum: 1,
      option_name: 'Large',
      option_name_th: 'ใหญ่',
      option_price: 20,
    }];
    const csvString = unparse(templateData, {
        columns: [
            'group_name', 'group_name_th', 'group_description', 'group_description_th',
            'quantity_minimum', 'quantity_maximum',
            'option_name', 'option_name_th', 'option_price'
        ]
    });
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `choice_group_import_template.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const handleWipeToggle = (checked: boolean) => {
    if (checked) {
        setShowWipeConfirm(true);
    } else {
        setWipeData(false);
    }
  }

  const totalOptions = parsedData.reduce((acc, group) => acc + group.options.length, 0);

  const isConflictState = trashedConflicts.length > 0;

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
        if(!open) resetState();
        setIsOpen(open);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          {t('IMPORT_GROUPS')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isConflictState ? 'Resolve Import Conflict' : 'Import Choice Groups from CSV'}</DialogTitle>
          <DialogDescription>
            {isConflictState 
                ? 'Some groups in your file already exist in the trash. Choose which ones to permanently delete to proceed.'
                : 'Upload a CSV file to add or replace choice groups. By default, groups with names that already exist will be skipped.'
            }
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
            {isConflictState ? (
                <div className="space-y-4">
                    <div className="space-y-2">
                        {trashedConflicts.map(groupName => (
                            <div key={groupName} className="flex items-center space-x-3 p-2 rounded-md border">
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
                     <Link href="/trash" className={buttonVariants({ variant: 'link' }, "p-0 h-auto")}>
                        Not sure? Review items in trash <ExternalLink className="ml-1 h-4 w-4" />
                    </Link>
                </div>
            ) : (
                <>
                <div className="space-y-2">
                    <label htmlFor="csv-upload" className="text-sm font-medium">CSV File</label>
                    <Input id="csv-upload" type="file" accept=".csv" onChange={handleFileChange} />
                </div>
                <Separator />
                <div className="flex items-center justify-between space-x-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-3">
                    <div className="flex flex-col space-y-1">
                        <Label htmlFor="wipe-data-switch" className="font-semibold text-yellow-900">Wipe and Replace</Label>
                        <p className="text-sm text-yellow-800/80">Delete all current groups and replace them with the uploaded file.</p>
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

            {file && !error && !isConflictState && (parsedData.length > 0 || wipeData) && (
                <div className="p-3 rounded-md bg-green-500/10 text-green-700 text-sm flex items-start gap-2">
                    <FileCheck2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    { wipeData ? (
                        <span>Ready to <strong>replace all existing groups</strong> with <strong>{parsedData.length} groups</strong> and <strong>{totalOptions} options</strong> from the file.</span>
                    ) : (
                        <span>File processed successfully. Found <strong>{parsedData.length} groups</strong> and <strong>{totalOptions} options</strong> to import.</span>
                    )}
                </div>
            )}
        </div>
        <DialogFooter className="justify-between sm:justify-between flex-col-reverse sm:flex-row gap-2">
            {!isConflictState && (
                <Button variant="ghost" onClick={downloadTemplate}>
                    <Download className="mr-2 h-4 w-4" />
                    Download Template
                </Button>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
              <Button onClick={handleImport} disabled={isPending || (parsedData.length === 0 && !wipeData) || !!error}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isConflictState ? 'Overwrite & Import' : (wipeData ? 'Wipe & Import' : 'Import')}
              </Button>
            </div>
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
