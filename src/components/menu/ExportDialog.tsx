
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MenuCategory, MenuItem } from '@/lib/types';
import { unparse } from 'papaparse';
import { Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ExportDialogProps {
  sections: MenuCategory[];
  restaurantName: string;
}

export function ExportDialog({ sections, restaurantName }: ExportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSections, setSelectedSections] = useState<string[]>(() => sections.map(s => s.id));
  const { toast } = useToast();

  const handleSectionToggle = (sectionId: string, checked: boolean) => {
    setSelectedSections(prev => 
      checked ? [...prev, sectionId] : prev.filter(id => id !== sectionId)
    );
  };
  
  const handleExport = () => {
    const itemsToExport: Partial<MenuItem>[] = [];
    
    sections.forEach(section => {
      if (selectedSections.includes(section.id)) {
        section.products.forEach(product => {
          itemsToExport.push({
            id: product.id,
            name: product.name,
            name_th: product.name_th,
            description: product.description,
            description_th: product.description_th,
            price: product.price,
            category: product.category,
            imageUrl: product.imageUrl,
          });
        });
      }
    });

    if (itemsToExport.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No items to export',
        description: 'Please select at least one section with items to export.',
      });
      return;
    }
    
    const csvString = unparse(itemsToExport, {
      header: true,
      columns: ['id', 'name', 'name_th', 'description', 'description_th', 'price', 'category', 'imageUrl']
    });
    
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    const safeRestaurantName = restaurantName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.setAttribute('download', `${safeRestaurantName}_menu_export.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setIsOpen(false);
  };
  
  const allSelected = sections.length > 0 && selectedSections.length === sections.length;
  const isIndeterminate = selectedSections.length > 0 && !allSelected;
  const totalItemsToExport = selectedSections.reduce((acc, curr) => acc + (sections.find(s => s.id === curr)?.products.length ?? 0), 0)

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12">
          <Download className="mr-2 h-4 w-4" />
          Export Menu
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Menu to CSV</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground mb-4">
            Select the sections you want to include in the CSV export.
          </p>
          <div className="flex items-center space-x-3 border-b pb-2 mb-2">
            <Checkbox
              id="select-all"
              checked={allSelected ? true : isIndeterminate ? 'indeterminate' : false}
              onCheckedChange={(checked) => setSelectedSections(checked ? sections.map(s => s.id) : [])}
              aria-label="Select all sections"
            />
            <Label htmlFor="select-all" className="font-semibold text-sm">Select All Sections</Label>
          </div>
          <ScrollArea className="h-64">
            <div className="space-y-1 p-1">
              {sections.map(section => (
                <div key={section.id} className="flex items-center space-x-3 p-1">
                  <Checkbox
                    id={`section-${section.id}`}
                    checked={selectedSections.includes(section.id)}
                    onCheckedChange={(checked) => handleSectionToggle(section.id, !!checked)}
                  />
                  <Label htmlFor={`section-${section.id}`} className="font-normal flex-1 text-sm">
                    {section.name} <span className="text-muted-foreground">({section.products.length} items)</span>
                  </Label>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
          <Button onClick={handleExport} disabled={selectedSections.length === 0}>
            Export ({totalItemsToExport} items)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
