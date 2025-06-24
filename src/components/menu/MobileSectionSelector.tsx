
'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { ChevronsUpDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MenuCategory } from '@/lib/types';
import type { Language } from '@/hooks/use-language';
import { useTranslations } from '@/hooks/use-translations';

interface MobileSectionSelectorProps {
    sections: MenuCategory[];
    activeSectionName: string;
    onSectionSelect: (sectionName: string) => void;
    language: Language;
    isSearching?: boolean;
}

export function MobileSectionSelector({ sections, activeSectionName, onSectionSelect, language, isSearching }: MobileSectionSelectorProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const { t } = useTranslations();

    const activeSection = useMemo(() => {
        return sections.find(s => s.name === activeSectionName);
    }, [sections, activeSectionName]);

    const filteredSections = useMemo(() => {
        if (!search) return sections;
        const lowerCaseSearch = search.toLowerCase();
        return sections.filter(s => 
            s.name.toLowerCase().includes(lowerCaseSearch) ||
            s.name_th.toLowerCase().includes(lowerCaseSearch)
        );
    }, [sections, search]);

    const handleSelect = (sectionName: string) => {
        onSectionSelect(sectionName);
        setOpen(false);
        setSearch('');
    }
    
    const showEn = language === 'en' || language === 'both';
    const showTh = language === 'th' || language === 'both';
    
    const totalItems = useMemo(() => sections.reduce((acc, s) => acc + s.products.length, 0), [sections]);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-full justify-between h-12"
                    disabled={isSearching}
                >
                    <span className="truncate">
                        {isSearching ? 'Search Results' : activeSectionName === 'View All' ? t('ALL_ITEMS') : activeSection?.name || 'Select a section...'}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <div className="p-2">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search sections..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-8"
                        />
                    </div>
                </div>
                <div className="max-h-60 overflow-y-auto p-1">
                     <Button
                        key="view-all-mobile"
                        variant="ghost"
                        className={cn('w-full justify-start pl-2 font-normal h-auto py-2', activeSectionName === 'View All' && 'bg-blue-100 text-primary hover:bg-blue-100')}
                        onClick={() => handleSelect('View All')}
                    >
                        <div className="flex-1 text-left min-w-0">
                            <div className="text-sm font-semibold">{t('VIEW_ALL')}</div>
                        </div>
                        <span className="text-muted-foreground text-xs self-center ml-2">{totalItems}</span>
                    </Button>
                    {filteredSections.map((section) => (
                        <Button
                            key={section.id}
                            variant="ghost"
                            className={cn('w-full justify-start pl-2 font-normal h-auto py-2', activeSectionName === section.name && 'bg-blue-100 text-primary hover:bg-blue-100')}
                            onClick={() => handleSelect(section.name)}
                        >
                            <span className={cn('h-2 w-2 rounded-full mr-3 self-center', section.visible ? 'bg-green-500' : 'bg-red-500')}></span>
                            <div className="flex-1 text-left min-w-0">
                                {showEn && <div className="text-sm whitespace-normal">{section.name}</div>}
                                {showTh && <div className="text-sm whitespace-normal">{section.name_th}</div>}
                            </div>
                            <span className="text-muted-foreground text-xs self-center ml-2">{section.products.length}</span>
                        </Button>
                    ))}
                    {filteredSections.length === 0 && (
                        <div className="text-center text-sm text-muted-foreground py-4">
                            No sections found.
                        </div>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
