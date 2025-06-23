
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { parse, unparse } from 'papaparse';
import { importMenuItemsAction } from '@/lib/actions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AlertCircle, Download, FileCheck2, Loader2, Upload } from 'lucide-react';
import { z } from 'zod';

interface ImportDialogProps {
  restaurantId: number;
  allCategories: string[];
}

const MenuItemImportSchema = z.object({
  item_name: z.string().min(1),
  item_name_th: z.string().optional(),
  item_description: z.string().optional(),
  item_description_th: z.string().optional(),
  category: z.string().min(1),
  image_url: z.string().optional(),
  variations: z.array(z.object({
    name: z.string().min(1),
    price: z.number().min(0),
  })).min(1),
});
type MenuItemImportData = z.infer<typeof MenuItemImportSchema>;


export function ImportDialog({ restaurantId, allCategories }: ImportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<MenuItemImportData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ items: 0, variations: 0 });
  const { toast } = useToast();
  const router = useRouter();

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setError(null);
    setCounts({ items: 0, variations: 0 });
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
      const required = ['item_name', 'category', 'variations'];
      if (!required.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers for this format. Required: ${required.join(', ')}`);
        return;
      }
      try {
        const normalizedData = data.map(row => {
          if (!row.item_name || !row.category || !row.variations) return null;
          const variations = JSON.parse(row.variations);
          if (!Array.isArray(variations) || variations.length === 0) return null;
          
          return {
            item_name: row.item_name,
            item_name_th: row.item_name_th || '',
            item_description: row.item_description || '',
            item_description_th: row.item_description_th || '',
            category: row.category,
            image_url: row.image_url || '',
            variations: variations.map((v: any) => ({ name: v.name, price: parseFloat(v.price) || 0 })),
          };
        }).filter(Boolean) as MenuItemImportData[];
        setParsedData(normalizedData);
        setCounts({
            items: normalizedData.length,
            variations: normalizedData.reduce((acc, item) => acc + item.variations.length, 0),
        });
      } catch (e) {
        setError('Failed to parse the "variations" JSON column. Please ensure it is correctly formatted.');
      }
    } else { // Variation per row format
      const required = ['item_name', 'category', 'variation_name', 'price'];
      if (!required.every(h => headers.includes(h))) {
        setError(`CSV is missing required headers for this format. Required: ${required.join(', ')}`);
        return;
      }
      const itemsMap = new Map<string, MenuItemImportData>();
      for (const row of data) {
        if (!row.item_name || !row.category) continue;

        if (!itemsMap.has(row.item_name)) {
          itemsMap.set(row.item_name, {
            item_name: row.item_name,
            item_name_th: row.item_name_th || '',
            item_description: row.item_description || '',
            item_description_th: row.item_description_th || '',
            category: row.category,
            image_url: row.image_url || '',
            variations: [],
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
      const normalizedData = Array.from(itemsMap.values());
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
      const result = await importMenuItemsAction(restaurantId, parsedData);
      if (result?.error) {
        setError(result.error);
      } else {
        toast({
          title: 'Import Successful',
          description: `Created ${result.created} new items and updated ${result.updated} existing items.`,
        });
        setIsOpen(false);
        router.refresh();
      }
    });
  };
  
  const downloadTemplate = (format: 'single-row' | 'multi-row') => {
    let templateData, columns;
    if (format === 'single-row') {
        templateData = [{
            item_name: "Margherita Pizza",
            item_name_th: "พิซซ่ามาการิต้า",
            item_description: "Classic pizza with tomato, mozzarella, and basil.",
            item_description_th: "พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และใบโหระพา",
            category: "Pizza",
            image_url: "https://placehold.co/600x400.png",
            variations: JSON.stringify([{name: "Medium 10\"", price: 250}, {name: "Large 12\"", price: 350}])
        }];
        columns = ['item_name', 'item_name_th', 'item_description', 'item_description_th', 'category', 'image_url', 'variations'];
    } else {
        templateData = [{
            item_name: "Margherita Pizza",
            item_name_th: "พิซซ่ามาการิต้า",
            item_description: "Classic pizza with tomato, mozzarella, and basil.",
            item_description_th: "พิซซ่าคลาสสิกกับมะเขือเทศ มอสซาเรลล่า และใบโหระพา",
            category: "Pizza",
            image_url: "https://placehold.co/600x400.png",
            variation_name: "Medium 10\"",
            price: 250
        }, {
            item_name: "Margherita Pizza",
            item_name_th: "", item_description: "", item_description_th: "", category: "", image_url: "",
            variation_name: "Large 12\"",
            price: 350
        }];
        columns = ['item_name', 'item_name_th', 'item_description', 'item_description_th', 'category', 'image_url', 'variation_name', 'price'];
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
    <Dialog open={isOpen} onOpenChange={(open) => {
        if(!open) resetState();
        setIsOpen(open);
    }}>
      <DialogTrigger asChild>
        <Button className="bg-green-600 hover:bg-green-700 text-white h-12 w-full sm:w-auto">
            <Upload className="mr-2 h-4 w-4" />
            Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Menu from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV to create or update menu items. Items are matched by name. Existing items will be overwritten with the data from your file.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-2">
              <label htmlFor="csv-upload" className="text-sm font-medium">CSV File</label>
              <Input id="csv-upload" type="file" accept=".csv" onChange={handleFileChange} />
          </div>
          <Separator />
           <div className="space-y-2">
                <p className="text-sm font-medium">Download a template:</p>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => downloadTemplate('multi-row')}>
                        <Download className="mr-2 h-4 w-4" /> Variation per Row
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => downloadTemplate('single-row')}>
                        <Download className="mr-2 h-4 w-4" /> Single Item per Row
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
                  <span>Ready to import <strong>{counts.items} items</strong> with a total of <strong>{counts.variations} variations</strong>.</span>
              </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={isPending || parsedData.length === 0 || !!error}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Import Menu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
