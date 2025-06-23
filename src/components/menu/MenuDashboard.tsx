
'use client';

import { useState, useMemo, useTransition, memo } from 'react';
import type { Restaurant } from '@/lib/types';
import { MenuList } from '@/components/menu/MenuList';
import { SectionManagement } from '@/components/menu/SectionManagement';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X, Loader2, Upload } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AddItemDialog } from '@/components/menu/AddItemDialog';
import { ExportDialog } from '@/components/menu/ExportDialog';
import { useLanguage } from '@/hooks/use-language';

interface MenuDashboardProps {
    restaurantData: Restaurant;
}

export function MenuDashboard({ restaurantData }: MenuDashboardProps) {
    const { language } = useLanguage();
    const restaurantId = restaurantData.id;
    const allSections = restaurantData.menu.menu_categories || [];

    const [isPending, startTransition] = useTransition();
    const [activeSectionName, setActiveSectionName] = useState(allSections.find(s => s.visible)?.name || allSections[0]?.name || '');
    
    const [inputValue, setInputValue] = useState('');
    const [filterQuery, setFilterQuery] = useState('');

    const allItems = useMemo(() => allSections.flatMap(s => s.products), [allSections]);

    const filteredItems = useMemo(() => {
        if (!filterQuery) return [];
        const lowerCaseQuery = filterQuery.toLowerCase();
        return allItems.filter(item =>
            item.name.toLowerCase().includes(lowerCaseQuery) ||
            item.name_th?.toLowerCase().includes(lowerCaseQuery) ||
            item.description.toLowerCase().includes(lowerCaseQuery) ||
            item.description_th?.toLowerCase().includes(lowerCaseQuery)
        );
    }, [filterQuery, allItems]);
    
    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setInputValue(e.target.value);
        startTransition(() => {
            setFilterQuery(e.target.value);
        });
    };
    
    const clearSearch = () => {
        setInputValue('');
        setFilterQuery('');
    }

    const isSearching = filterQuery.length > 0;
    
    const activeSection = useMemo(() => {
      return allSections.find(s => s.name === activeSectionName);
    }, [allSections, activeSectionName]);

    const itemsToDisplay = useMemo(() => {
      return isSearching ? filteredItems : (activeSection?.products || []);
    }, [isSearching, filteredItems, activeSection]);

    const firstSchedule = restaurantData.schedules[0];
    const scheduleTime = firstSchedule ? `${firstSchedule.opening_time} - ${firstSchedule.closing_time}` : 'Not available';

    const handleSectionSelect = (sectionName: string) => {
        clearSearch();
        setActiveSectionName(sectionName);
    };
    
    return (
        <>
            <div className="hidden md:flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-3 border rounded-md bg-gray-100 flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
                    </div>
                    <Select defaultValue="main-menu">
                    <SelectTrigger className="w-[200px] font-semibold text-lg h-12">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="main-menu">Main Menu</SelectItem>
                        <SelectItem value="drinks-menu">Drinks Menu</SelectItem>
                    </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-4">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Search menu items..." 
                            className="pl-9 h-12 pr-9"
                            value={inputValue}
                            onChange={handleSearchChange}
                        />
                        {isPending && <Loader2 className="absolute right-10 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />}
                        {inputValue && !isPending && (
                            <Button
                                variant="ghost"
                                size="icon"
                                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                                onClick={clearSearch}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                         <Button className="bg-green-600 hover:bg-green-700 text-white h-12">
                            <Upload className="mr-2 h-4 w-4" />
                            Import CSV
                        </Button>
                        <ExportDialog sections={allSections} restaurantName={restaurantData.restaurant_name} />
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-[300px_1fr] gap-6">
                <aside>
                <SectionManagement 
                    sections={allSections}
                    activeSectionName={activeSectionName}
                    onSectionSelect={handleSectionSelect}
                    restaurantId={restaurantId}
                    language={language}
                    isSearching={isSearching}
                />
                </aside>

                <main>
                <div className="border rounded-lg bg-white">
                    <div className="p-4 border-b">
                        <div className="flex justify-between items-start">
                            <div>
                                {(language === 'en' || language === 'both') && <h2 className="text-lg font-semibold">{restaurantData.restaurant_name}</h2>}
                                {(language === 'th' || language === 'both') && <h2 className="text-lg font-semibold">{restaurantData.restaurant_name_th}</h2>}
                                <p className="text-sm text-muted-foreground">{scheduleTime} <Button variant="link" className="p-0 h-auto text-primary font-semibold">EDIT HOURS</Button></p>
                            </div>
                            <AddItemDialog restaurantId={restaurantId} categories={allSections.map(s => ({id: s.id, name: s.name}))}/>
                        </div>
                        <div className="mt-4 flex justify-between items-center">
                            <div>
                                {isSearching ? (
                                    <h3 className="font-semibold">{`${filteredItems.length} results for "${filterQuery}"`}</h3>
                                ) : (
                                    <>
                                        {(language === 'en' || language === 'both') && <h3 className="font-semibold">{activeSectionName}</h3>}
                                        {(language === 'th' || language === 'both') && <h3 className="font-semibold">{activeSection?.name_th}</h3>}
                                    </>
                                )}
                            </div>
                            {!isSearching && <Button variant="link" className="text-primary font-semibold">EDIT SECTION</Button>}
                        </div>
                    </div>
                    <MenuList items={itemsToDisplay} restaurantId={restaurantId} categories={allSections} language={language} />
                </div>
                </main>
            </div>
        </>
    );
}
