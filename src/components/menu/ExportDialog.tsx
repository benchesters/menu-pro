
'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MenuCategory, ToppingGroup } from '@/lib/types';
import { unparse } from 'papaparse';
import { Download, Search, HelpCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useTranslations } from '@/hooks/use-translations';

interface ExportDialogProps {
  sections: MenuCategory[];
  allChoiceGroups: ToppingGroup[];
  restaurantName: string;
}

export function ExportDialog({ sections, allChoiceGroups, restaurantName }: ExportDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSections, setSelectedSections] = useState<string[]>(() => sections.map(s => s.id));
  const [exportAsSingleRow, setExportAsSingleRow] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslations();
  
  const choiceGroupMap = useMemo(() => {
    return new Map(allChoiceGroups.map(group => [group.id, group.name]));
  }, [allChoiceGroups]);

  useEffect(() => {
    if (isOpen) {
      setSelectedSections(sections.map(s => s.id));
      setSearchQuery('');
    }
  }, [isOpen, sections]);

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
    let itemsToExport: any[] = [];
    let csvString = '';
    
    const getChoiceGroupNames = (toppingIds: number[]) => {
        return (toppingIds || []).map(id => choiceGroupMap.get(id)).filter(Boolean).join('|');
    }

    if (exportAsSingleRow) {
        sections.forEach(section => {
            if (selectedSections.includes(section.id)) {
                section.products.forEach(product => {
                    itemsToExport.push({
                        'item_id': product.id,
                        'item_name': product.name,
                        'item_name_th': product.name_th,
                        'item_description': product.description,
                        'item_description_th': product.description_th,
                        'section': product.sectionId,
                        'image_url': product.imageUrl,
                        'variations': JSON.stringify(product.variations.map(v => ({ name: v.name, price: v.price }))),
                        'choice_groups': getChoiceGroupNames(product.topping_ids),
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

        csvString = unparse(itemsToExport, {
            header: true,
            columns: [
                'item_id',
                'item_name',
                'item_name_th',
                'item_description',
                'item_description_th',
                'section',
                'image_url',
                'variations',
                'choice_groups'
            ]
        });

    } else {
        sections.forEach(section => {
          if (selectedSections.includes(section.id)) {
            section.products.forEach(product => {
              const choiceGroupNames = getChoiceGroupNames(product.topping_ids);
              if (product.variations && product.variations.length > 0) {
                product.variations.forEach(variation => {
                  itemsToExport.push({
                    'item_id': product.id,
                    'item_name': product.name,
                    'item_name_th': product.name_th,
                    'item_description': product.description,
                    'item_description_th': product.description_th,
                    'section': product.sectionId,
                    'image_url': product.imageUrl,
                    'variation_id': variation.id,
                    'variation_name': variation.name,
                    'price': variation.price,
                    'choice_groups': choiceGroupNames,
                  });
                });
              } else {
                itemsToExport.push({
                  'item_id': product.id,
                  'item_name': product.name,
                  'item_name_th': product.name_th,
                  'item_description': product.description,
                  'item_description_th': product.description_th,
                  'section': product.sectionId,
                  'image_url': product.imageUrl,
                  'variation_id': '',
                  'variation_name': 'Regular',
                  'price': product.price,
                  'choice_groups': choiceGroupNames,
                });
              }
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
        
        csvString = unparse(itemsToExport, {
          header: true,
          columns: [
            'item_id',
            'item_name',
            'item_name_th',
            'item_description',
            'item_description_th',
            'section',
            'image_url',
            'variation_id',
            'variation_name',
            'price',
            'choice_groups'
          ]
        });
    }
    
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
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
  
  const totalRowsToExport = useMemo(() => {
    if (exportAsSingleRow) {
        return selectedSections.reduce((acc, sectionId) => {
            const section = sections.find(s => s.id === sectionId);
            return acc + (section?.products.length || 0);
        }, 0);
    }
    return selectedSections.reduce((acc, sectionId) => {
        const section = sections.find(s => s.id === sectionId);
        if (!section) return acc;
        return acc + section.products.reduce((prodAcc, product) => {
            return prodAcc + (product.variations.length > 0 ? product.variations.length : 1);
        }, 0);
    }, 0);
  }, [selectedSections, sections, exportAsSingleRow]);


  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DialogTrigger asChild>
            <Button variant="outline" size="icon" className="h-12 w-12">
                <Download className="h-5 w-5" />
                <span className="sr-only">{t('EXPORT_MENU')}</span>
            </Button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent>
            <p>{t('EXPORT_MENU')}</p>
        </TooltipContent>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('EXPORT_MENU')} to CSV</DialogTitle>
        </DialogHeader>
        <TooltipProvider>
          <div className="py-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              Download your menu as a CSV. In the exported file, multiple choice groups are separated by a pipe character (|).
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

            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex items-center gap-2">
                  <Label htmlFor="single-row-export" className="text-sm font-normal">Export each item as a single row</Label>
                  <Tooltip delayDuration={100}>
                      <TooltipTrigger asChild>
                          <button type="button" className="cursor-help p-0.5"><HelpCircle className="h-4 w-4 text-muted-foreground" /></button>
                      </TooltipTrigger>
                      <TooltipContent side="top" align="start">
                          <p className="max-w-xs text-xs">
                              If enabled, each item will be one row and its variations will be in a single 'variations' column.
                              <br/><br/>
                              If disabled, each variation will be its own row, which is recommended for re-importing.
                          </p>
                      </TooltipContent>
                  </Tooltip>
              </div>
              <Switch
                  id="single-row-export"
                  checked={exportAsSingleRow}
                  onCheckedChange={setExportAsSingleRow}
              />
            </div>

          </div>
        </TooltipProvider>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleExport} disabled={selectedSections.length === 0}>
            Export ({totalRowsToExport} rows)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
