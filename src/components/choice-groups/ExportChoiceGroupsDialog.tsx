
'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ToppingGroup } from '@/lib/types';
import { unparse } from 'papaparse';
import { Download, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { useTranslations } from '@/hooks/use-translations';

interface ExportChoiceGroupsDialogProps {
  choiceGroups: ToppingGroup[];
  restaurantName: string;
}

export function ExportChoiceGroupsDialog({ choiceGroups, restaurantName }: ExportChoiceGroupsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroups, setSelectedGroups] = useState<number[]>(() => choiceGroups.map(g => g.id));
  const { toast } = useToast();
  const { t } = useTranslations();

  const filteredGroups = useMemo(() => {
    if (!searchQuery) {
        return choiceGroups;
    }
    return choiceGroups.filter(group => 
        group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (group.name_th && group.name_th.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [choiceGroups, searchQuery]);

  const handleGroupToggle = (groupId: number, checked: boolean) => {
    setSelectedGroups(prev => 
      checked ? [...prev, groupId] : prev.filter(id => id !== groupId)
    );
  };
  
  const handleExport = () => {
    let itemsToExport: any[] = [];
    
    choiceGroups.forEach(group => {
      if (selectedGroups.includes(group.id)) {
        if (group.options && group.options.length > 0) {
            group.options.forEach(option => {
                itemsToExport.push({
                    'group_id': group.id,
                    'group_name': group.name,
                    'group_name_th': group.name_th,
                    'group_description': group.description,
                    'group_description_th': group.description_th,
                    'quantity_minimum': group.quantity_minimum,
                    'quantity_maximum': group.quantity_maximum,
                    'option_id': option.id,
                    'option_name': option.name,
                    'option_name_th': option.name_th,
                    'option_price': option.price,
                });
            });
        } else {
            itemsToExport.push({
                'group_id': group.id,
                'group_name': group.name,
                'group_name_th': group.name_th,
                'group_description': group.description,
                'group_description_th': group.description_th,
                'quantity_minimum': group.quantity_minimum,
                'quantity_maximum': group.quantity_maximum,
                'option_id': '',
                'option_name': '',
                'option_name_th': '',
                'option_price': '',
            });
        }
      }
    });

    if (itemsToExport.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No items to export',
        description: 'Please select at least one choice group to export.',
      });
      return;
    }
    
    const csvString = unparse(itemsToExport, {
      header: true,
      columns: [
        'group_id',
        'group_name',
        'group_name_th',
        'group_description',
        'group_description_th',
        'quantity_minimum',
        'quantity_maximum',
        'option_id',
        'option_name',
        'option_name_th',
        'option_price'
      ]
    });
    
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    const safeRestaurantName = restaurantName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.setAttribute('download', `${safeRestaurantName}_choice_groups_export.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setIsOpen(false);
  };

  const handleSelectAllFiltered = (checked: boolean) => {
    const filteredIds = filteredGroups.map(g => g.id);
    if (checked) {
        setSelectedGroups(prev => [...new Set([...prev, ...filteredIds])]);
    } else {
        setSelectedGroups(prev => prev.filter(id => !filteredIds.includes(id)));
    }
  }

  const allFilteredSelected = filteredGroups.length > 0 && filteredGroups.every(g => selectedGroups.includes(g.id));
  const isFilteredIndeterminate = filteredGroups.some(g => selectedGroups.includes(g.id)) && !allFilteredSelected;
  
  const totalRowsToExport = useMemo(() => {
    return selectedGroups.reduce((acc, groupId) => {
        const group = choiceGroups.find(g => g.id === groupId);
        if (!group) return acc;
        return acc + (group.options.length > 0 ? group.options.length : 1);
    }, 0);
  }, [selectedGroups, choiceGroups]);


  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          {t('EXPORT_GROUPS')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Choice Groups to CSV</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Download your choice groups as a CSV. You can then import this file into a Google Sheet tab named 'Choice Groups'.
          </p>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filter groups..."
              className="pl-9 h-9 w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="flex items-center justify-between border-y py-2">
            <div className="flex items-center space-x-3">
              <Checkbox
                id="select-all-groups"
                checked={allFilteredSelected ? true : isFilteredIndeterminate ? 'indeterminate' : false}
                onCheckedChange={(checked) => handleSelectAllFiltered(!!checked)}
                aria-label="Select all filtered groups"
              />
              <Label htmlFor="select-all-groups" className="font-normal text-sm">
                Select All {searchQuery && `(${filteredGroups.length} matching)`}
              </Label>
            </div>
            <span className="text-sm text-muted-foreground">
                {selectedGroups.length} of {choiceGroups.length} selected
            </span>
          </div>

          <ScrollArea className="h-60 border-b">
            <div className="space-y-1 p-1">
              {filteredGroups.map(group => (
                <div key={group.id} className="flex items-center space-x-3 p-2 rounded-md hover:bg-muted">
                  <Checkbox
                    id={`group-${group.id}`}
                    checked={selectedGroups.includes(group.id)}
                    onCheckedChange={(checked) => handleGroupToggle(group.id, !!checked)}
                  />
                  <Label htmlFor={`group-${group.id}`} className="font-normal flex-1 text-sm">
                    {group.name} <span className="text-muted-foreground">({group.options.length} options)</span>
                  </Label>
                </div>
              ))}
               {filteredGroups.length === 0 && (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No groups match your search.
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>{t('CANCEL')}</Button>
          <Button onClick={handleExport} disabled={selectedGroups.length === 0}>
            Export ({totalRowsToExport} rows)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
