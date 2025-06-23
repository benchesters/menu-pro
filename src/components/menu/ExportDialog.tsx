
'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MenuCategory, MenuItem } from '@/lib/types';
import { unparse } from 'papaparse';
import { Download, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';

interface ExportDialogProps {
  sections: MenuCategory[];
  restaurantName: string;
}

export function ExportDialog({ sections, restaurantName }: ExportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSections, setSelectedSections] = useState<string[]>(() => sections.map(s => s.id));
  const { toast } = useToast();

  const filteredSections = useMemo(() => {
    if (!searchQuery) {
        return sections;
    }
    return sections.filter(section => 
        section.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [sections, searchQuery]);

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

  const handleSelectAllFiltered = (checked: boolean) => {
    const filteredIds = filteredSections.map(s => s.id);
    if (checked) {
        setSelectedSections(prev => [...new Set([...prev, ...filteredIds])]);
    } else {
        setSelectedSections(prev => prev.filter(id => !filteredIds.includes(id)));
    }
  }

  const allFilteredSelected = filteredSections.length > 0 && filteredSections.every(s => selectedSections.includes(s.id));
  const isFilteredIndeterminate = filteredSections.some(s => selectedSections.includes(s.id)) && !allFilteredSelected;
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
        <div className="py-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Select the sections you want to include in the CSV export.
          </p>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filter sections..."
              className="pl-9 h-9 w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="flex items-center justify-between border-y py-2">
            <div className="flex items-center space-x-3">
              <Checkbox
                id="select-all"
                checked={allFilteredSelected ? true : isFilteredIndeterminate ? 'indeterminate' : false}
                onCheckedChange={(checked) => handleSelectAllFiltered(!!checked)}
                aria-label="Select all filtered sections"
              />
              <Label htmlFor="select-all" className="font-normal text-sm">
                Select All {searchQuery && `(${filteredSections.length} matching)`}
              </Label>
            </div>
            <span className="text-sm text-muted-foreground">
                {selectedSections.length} of {sections.length} selected
            </span>
          </div>

          <ScrollArea className="h-60 border-b">
            <div className="space-y-1 p-1">
              {filteredSections.map(section => (
                <div key={section.id} className="flex items-center space-x-3 p-2 rounded-md hover:bg-muted">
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
               {filteredSections.length === 0 && (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No sections match your search.
                </div>
              )}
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
