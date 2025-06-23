
'use client';

import { useState, useMemo, useTransition, memo } from 'react';
import type { Restaurant, ToppingGroup } from '@/lib/types';
import { MenuList } from '@/components/menu/MenuList';
import { SectionManagement } from '@/components/menu/SectionManagement';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X, Loader2, Upload, Settings } from 'lucide-react';
import { AddItemDialog } from '@/components/menu/AddItemDialog';
import { ExportDialog } from '@/components/menu/ExportDialog';
import { useLanguage } from '@/hooks/use-language';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface MenuDashboardProps {
    restaurantData: Restaurant;
}

export function MenuDashboard({ restaurantData }: MenuDashboardProps) {
    const { language } = useLanguage();
    const restaurantId = restaurantData.id;
    const allSections = restaurantData.menu.menu_categories || [];
    const allChoiceGroups = restaurantData.menu.toppings || [];

    const [isPending, startTransition] = useTransition();
    const [activeSectionName, setActiveSectionName] = useState(allSections.find(s => s.visible)?.name || allSections[0]?.name || '');
    const [inputValue, setInputValue] = useState('');
    const [filterQuery, setFilterQuery] = useState('');
    const [sectionViewMode, setSectionViewMode] = useState<'list' | 'visibility'>('list');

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

    const schedules = restaurantData.schedules || [];
    const firstSchedule = schedules.length > 0 ? schedules[0] : null;
    const scheduleTime = firstSchedule ? `${firstSchedule.opening_time} - ${firstSchedule.closing_time}` : 'Not available';

    const handleSectionSelect = (sectionName: string) => {
        clearSearch();
        setActiveSectionName(sectionName);
    };
    
    return (
        <>
            <div className="flex flex-col md:flex-row md:items-center md:justify-end gap-4 mb-4">
                <div className="relative w-full md:max-w-sm">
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
                <div className="flex items-center gap-2 justify-end">
                     <Button className="bg-green-600 hover:bg-green-700 text-white h-12">
                        <Upload className="mr-2 h-4 w-4" />
                        Import CSV
                    </Button>
                    <ExportDialog sections={allSections} restaurantName={restaurantData.restaurant_name} />
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="h-12">
                                <Settings className="mr-2 h-4 w-4" />
                                Section Management
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setSectionViewMode('list')}>
                                Manage Sections
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setSectionViewMode('visibility')}>
                                Manage Visibility
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <AddItemDialog 
                        restaurantId={restaurantId} 
                        categories={allSections.map(s => ({id: s.id, name: s.name}))}
                        allChoiceGroups={allChoiceGroups}
                    />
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
                    mode={sectionViewMode}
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
                        </div>
                    </div>
                    <MenuList 
                        items={itemsToDisplay} 
                        restaurantId={restaurantId} 
                        categories={allSections} 
                        language={language}
                        allChoiceGroups={allChoiceGroups}
                    />
                </div>
                </main>
            </div>
        </>
    );
}
