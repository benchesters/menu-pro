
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
    activeSectionId: string;
    onSectionSelect: (sectionId: string) => void;
    language: Language;
    isSearching?: boolean;
    viewAllId: string;
}

export function MobileSectionSelector({ sections, activeSectionId, onSectionSelect, language, isSearching, viewAllId }: MobileSectionSelectorProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const { t } = useTranslations();

    const activeSection = useMemo(() => {
        return sections.find(s => s.id === activeSectionId);
    }, [sections, activeSectionId]);

    const filteredSections = useMemo(() => {
        if (!search) return sections;
        const lowerCaseSearch = search.toLowerCase();
        return sections.filter(s => 
            s.name.toLowerCase().includes(lowerCaseSearch) ||
            s.name_th.toLowerCase().includes(lowerCaseSearch)
        );
    }, [sections, search]);

    const handleSelect = (sectionId: string) => {
        onSectionSelect(sectionId);
        setOpen(false);
        setSearch('');
    }
    
    const showEn = language === 'en' || language === 'both';
    const showTh = language === 'th' || language === 'both';
    
    let buttonLabel = t('ALL_ITEMS');
    if (activeSectionId !== viewAllId && activeSection) {
        buttonLabel = activeSection.name;
    }
    if (isSearching) {
        buttonLabel = 'Search Results';
    }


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
                    <span className="truncate">{buttonLabel}</span>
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
                        variant="ghost"
                        className={cn('w-full justify-start pl-2 font-normal h-auto py-2', activeSectionId === viewAllId && 'bg-blue-100 text-primary hover:bg-blue-100')}
                        onClick={() => handleSelect(viewAllId)}
                    >
                        {t('VIEW_ALL')}
                    </Button>
                    {filteredSections.map((section) => (
                        <Button
                            key={section.id}
                            variant="ghost"
                            className={cn('w-full justify-start pl-2 font-normal h-auto py-2', activeSectionId === section.id && 'bg-blue-100 text-primary hover:bg-blue-100')}
                            onClick={() => handleSelect(section.id)}
                        >
                            <span className={cn('h-2 w-2 rounded-full mr-3 self-center', section.visible ? 'bg-green-500' : 'bg-red-500')}></span>
                            <div className="flex-1 text-left min-w-0">
                                {showEn && <div className="text-sm whitespace-normal">{section.name}</div>}
                                {showTh && 
                                    <div className="text-sm whitespace-normal">
                                        {section.name_th ? section.name_th : (language === 'both' ? <span className="text-muted-foreground italic">(Not translated)</span> : section.name)}
                                    </div>
                                }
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

    
