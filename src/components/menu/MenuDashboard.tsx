
'use client';

import { useState, useMemo, useTransition, memo, useEffect } from 'react';
import type { Restaurant, ToppingGroup, MenuItem } from '@/lib/types';
import { MenuList } from '@/components/menu/MenuList';
import { SectionManagement } from '@/components/menu/SectionManagement';
import { Input } from '@/components/ui/input';
import { Button, buttonVariants } from '@/components/ui/button';
import { Search, X, Loader2, Trash2, Eye, EyeOff, Image as ImageIcon, ImageOff, List, ExternalLink, Languages } from 'lucide-react';
import { AddItemDialog } from '@/components/menu/AddItemDialog';
import { ExportDialog } from '@/components/menu/ExportDialog';
import { useLanguage } from '@/hooks/use-language';
import { OpeningTimesEditorDialog } from './OpeningTimesEditorDialog';
import { ImportDialog } from './ImportDialog';
import { MobileSectionSelector } from './MobileSectionSelector';
import { Checkbox } from '../ui/checkbox';
import { Label } from '../ui/label';
import { BulkActionToolbar } from './BulkActionToolbar';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { bulkDeleteItemsAction, bulkRestoreItemsAction, bulkTranslateItemsAction, bulkRestoreItemTranslationsAction } from '@/lib/actions/item.actions';
import { BulkPriceEditorDialog } from './BulkPriceEditorDialog';
import { BulkItemEditorDialog } from './BulkItemEditorDialog';
import { BulkMoveDialog } from './BulkMoveDialog';
import { useTranslations } from '@/hooks/use-translations';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import Link from 'next/link';

const VIEW_ALL_ID = '__view_all__';

interface MenuDashboardProps {
    restaurantData: Restaurant;
}

export function MenuDashboard({ restaurantData }: MenuDashboardProps) {
    const { language } = useLanguage();
    const { t, tFor } = useTranslations();
    const restaurantId = restaurantData.id;
    const allSections = restaurantData.menu.menu_categories || [];
    const allChoiceGroups = restaurantData.menu.toppings || [];

    const [isPending, startTransition] = useTransition();
    const [isTranslating, startTranslateTransition] = useTransition();
    const [activeSectionId, setActiveSectionId] = useState('');
    const [inputValue, setInputValue] = useState('');
    const [filterQuery, setFilterQuery] = useState('');
    const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
    const [isPriceEditorOpen, setIsPriceEditorOpen] = useState(false);
    const [isTableEditorOpen, setIsTableEditorOpen] = useState(false);
    const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false);
    const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
    const [lastSelectedItemId, setLastSelectedItemId] = useState<string | null>(null);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [showChoiceGroupTags, setShowChoiceGroupTags] = useState(true);
    const [showImages, setShowImages] = useState(true);
    const { toast } = useToast();
    const { setUndoAction } = useUndo();

    useEffect(() => {
        const firstVisibleSection = allSections.find(s => s.visible)?.id || allSections[0]?.id || '';
        if (firstVisibleSection) {
            setActiveSectionId(firstVisibleSection);
        }
        setLastSelectedItemId(null);
        setSelectedItemIds([]);
    }, [restaurantData.id, allSections]);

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
        setSelectedItemIds([]);
        setLastSelectedItemId(null);
        startTransition(() => {
            setFilterQuery(e.target.value);
        });
    };
    
    const clearSearch = () => {
        setInputValue('');
        setFilterQuery('');
        setSelectedItemIds([]);
        setLastSelectedItemId(null);
    }

    const isSearching = filterQuery.length > 0;
    
    const activeSection = useMemo(() => {
      if (activeSectionId === VIEW_ALL_ID) return null;
      return allSections.find(s => s.id === activeSectionId);
    }, [allSections, activeSectionId]);

    const itemsToDisplay = useMemo(() => {
      if (isSearching) return filteredItems;
      if (activeSectionId === VIEW_ALL_ID) return allItems;
      return activeSection?.products || [];
    }, [isSearching, filteredItems, activeSectionId, allItems, activeSection]);
    
    const itemIdsToDisplay = useMemo(() => itemsToDisplay.map(item => item.id), [itemsToDisplay]);
    const areAllSelected = itemIdsToDisplay.length > 0 && itemIdsToDisplay.every(id => selectedItemIds.includes(id));
    
    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedItemIds(prev => [...new Set([...prev, ...itemIdsToDisplay])]);
        } else {
            setSelectedItemIds(prev => prev.filter(id => !itemIdsToDisplay.includes(id)));
        }
    };

    const handleSelectionChange = (itemId: string, options: { shiftKey: boolean }) => {
        const { shiftKey } = options;

        if (shiftKey && lastSelectedItemId) {
            const currentItemIndex = itemsToDisplay.findIndex(item => item.id === itemId);
            const lastItemIndex = itemsToDisplay.findIndex(item => item.id === lastSelectedItemId);
            
            if (currentItemIndex > -1 && lastItemIndex > -1) {
                const start = Math.min(currentItemIndex, lastItemIndex);
                const end = Math.max(currentItemIndex, lastItemIndex);
                const rangeIds = itemsToDisplay.slice(start, end + 1).map(item => item.id);
                
                setSelectedItemIds(prev => {
                    const newSelection = new Set(prev);
                    rangeIds.forEach(id => newSelection.add(id));
                    return Array.from(newSelection);
                });
                return;
            }
        }

        setSelectedItemIds(prev => {
            const newSelection = new Set(prev);
            if (newSelection.has(itemId)) {
                newSelection.delete(itemId);
            } else {
                newSelection.add(itemId);
            }
            return Array.from(newSelection);
        });
        setLastSelectedItemId(itemId);
    };

    const selectedItems = useMemo(() => {
        return allItems.filter(item => selectedItemIds.includes(item.id));
    }, [allItems, selectedItemIds]);

    const handleBulkDelete = () => {
        startTransition(async () => {
            const itemsToDelete = [...selectedItemIds];
            const result = await bulkDeleteItemsAction(restaurantId, itemsToDelete);
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Items moved to trash', description: `${result.count} items have been deleted.` });
                setUndoAction({
                    description: `Deleted ${itemsToDelete.length} items.`,
                    execute: async () => {
                        await bulkRestoreItemsAction(restaurantId, itemsToDelete);
                    }
                });
            }
            setSelectedItemIds([]);
            setIsConfirmingDelete(false);
        });
    }

    const handleBulkTranslate = () => {
        if (selectedItemIds.length === 0) return;
        startTranslateTransition(async () => {
            const result = await bulkTranslateItemsAction(restaurantId, selectedItemIds);
            
            if (result.error) {
                toast({ variant: 'destructive', title: t('TRANSLATION_ERROR'), description: result.error });
            } else if (result.count === 0) {
                 toast({ title: t('NO_ITEMS_TO_TRANSLATE') });
            } else {
                toast({ title: t('TRANSLATION_SUCCESS'), description: t('TRANSLATION_SUCCESS_DESC', { count: result.count }) });
                if (result.originalItems && result.originalItems.length > 0) {
                    setUndoAction({
                        description: `Translated ${result.count} items.`,
                        execute: async () => {
                            await bulkRestoreItemTranslationsAction(restaurantId, result.originalItems!);
                        }
                    });
                }
            }
        });
    };

    const schedules = restaurantData.schedules || [];
    const firstSchedule = schedules.length > 0 ? schedules[0] : null;
    const scheduleTime = firstSchedule ? `${firstSchedule.opening_time} - ${firstSchedule.closing_time}` : 'Not available';

    const handleSectionSelect = (sectionId: string) => {
        clearSearch();
        setActiveSectionId(sectionId);
        setLastSelectedItemId(null);
    };

    const showSectionTag = activeSectionId === VIEW_ALL_ID && !isSearching;
    
    return (
        <TooltipProvider>
            <div className="flex flex-col wide:flex-row wide:items-center wide:justify-between gap-4 mb-4">
                <div className="relative w-full wide:flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder={t('SEARCH_ITEMS_PLACEHOLDER')}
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
                    <div className="flex wide:hidden items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => handleSectionSelect(VIEW_ALL_ID)}>
                                    <List className="h-5 w-5" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>Show All Sections</p></TooltipContent>
                        </Tooltip>
                         <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setShowImages(p => !p)}>
                                    {showImages ? <ImageOff className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent><p>{showImages ? 'Hide Images' : 'Show Images'}</p></TooltipContent>
                        </Tooltip>
                    </div>
                    {restaurantData.clientDetails?.isLive && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button asChild variant="outline" size="icon" className="h-12 w-12">
                                    <Link href={`/${restaurantId}`} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-5 w-5" />
                                        <span className="sr-only">{t('VIEW_STOREFRONT')}</span>
                                    </Link>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t('VIEW_STOREFRONT')}</p>
                            </TooltipContent>
                        </Tooltip>
                    )}
                    <ImportDialog
                        restaurantId={restaurantId}
                        allSections={allSections.map(s => s.name)}
                        menuImportUrl={restaurantData.menuImportUrl}
                    />
                    <ExportDialog sections={allSections} restaurantName={restaurantData.restaurant_name} allChoiceGroups={allChoiceGroups} />
                    <AddItemDialog 
                        restaurantId={restaurantId} 
                        sections={allSections.map(s => ({id: s.id, name: s.name}))}
                        allChoiceGroups={allChoiceGroups}
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 wide:grid-cols-[300px_1fr] gap-6">
                <aside className="hidden wide:block">
                <SectionManagement 
                    sections={allSections}
                    activeSectionId={activeSectionId}
                    onSectionSelect={handleSectionSelect}
                    restaurantId={restaurantId}
                    language={language}
                    isSearching={isSearching}
                    viewAllId={VIEW_ALL_ID}
                />
                </aside>

                <main>
                <div className="border rounded-lg bg-white">
                    <div className="p-4 border-b">
                        <div className="flex justify-between items-start">
                            <div>
                                {(language === 'en' || language === 'both') && <h2 className="text-lg font-semibold">{restaurantData.restaurant_name}</h2>}
                                {(language === 'th' || language === 'both') && restaurantData.restaurant_name_th && <h2 className="text-lg font-semibold">{restaurantData.restaurant_name_th}</h2>}
                                <p className="text-sm text-muted-foreground">{scheduleTime} <Button variant="link" className="p-0 h-auto text-primary font-semibold" onClick={() => setIsHoursEditorOpen(true)}>{t('EDIT_HOURS')}</Button></p>
                            </div>
                        </div>
                        <div className="mt-4 grid wide:grid-cols-[1fr_auto_1fr] items-center gap-4">
                            <div className="flex items-center space-x-2 wide:pl-[calc(1.25rem+1rem)]">
                                <Checkbox 
                                    id="select-all-items"
                                    checked={areAllSelected}
                                    onCheckedChange={handleSelectAll}
                                    disabled={itemIdsToDisplay.length === 0}
                                />
                                <Label htmlFor="select-all-items" className="text-sm font-medium">{t('SELECT_ALL')}</Label>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setShowChoiceGroupTags(prev => !prev)}>
                                            {showChoiceGroupTags ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{showChoiceGroupTags ? 'Hide Choice Group Tags' : 'Show Choice Group Tags'}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                            <div className="text-center">
                                {isSearching ? (
                                    <h3 className="text-lg font-bold">{`${filteredItems.length} results for "${filterQuery}"`}</h3>
                                ) : activeSectionId === VIEW_ALL_ID ? (
                                     <h3 className="text-lg font-bold">{t('ALL_ITEMS')}</h3>
                                ) : (
                                    <>
                                        {(language === 'en' || language === 'both') && <h3 className="text-lg font-bold">{activeSection?.name}</h3>}
                                        {language === 'th' && <h3 className="text-lg font-bold">{activeSection?.name_th || activeSection?.name}</h3>}
                                        {language === 'both' && activeSection?.name_th && <h3 className="text-lg font-bold">{activeSection?.name_th}</h3>}
                                    </>
                                )}
                            </div>
                            <div></div>
                        </div>
                    </div>
                    <div className="wide:hidden p-4 border-b">
                         <MobileSectionSelector
                            sections={allSections}
                            activeSectionId={activeSectionId}
                            onSectionSelect={handleSectionSelect}
                            language={language}
                            isSearching={isSearching}
                            viewAllId={VIEW_ALL_ID}
                        />
                    </div>
                    <MenuList 
                        items={itemsToDisplay} 
                        restaurantId={restaurantId} 
                        sections={allSections}
                        language={language}
                        allChoiceGroups={allChoiceGroups}
                        selectedItemIds={selectedItemIds}
                        onSelectionChange={handleSelectionChange}
                        showSectionTag={showSectionTag}
                        showChoiceGroupTags={showChoiceGroupTags}
                        showImages={showImages}
                    />
                </div>
                </main>
            </div>
            <BulkActionToolbar
                selectedCount={selectedItemIds.length}
                onDelete={() => setIsConfirmingDelete(true)}
                onClear={() => setSelectedItemIds([])}
                onEditPrices={() => setIsPriceEditorOpen(true)}
                onEditInTable={() => setIsTableEditorOpen(true)}
                onMove={() => setIsMoveDialogOpen(true)}
                onTranslate={handleBulkTranslate}
                isTranslating={isTranslating}
            />
            <OpeningTimesEditorDialog 
                isOpen={isHoursEditorOpen}
                onOpenChange={setIsHoursEditorOpen}
                restaurantId={restaurantId}
                schedules={schedules}
            />
            <AlertDialog open={isConfirmingDelete} onOpenChange={setIsConfirmingDelete}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('ARE_YOU_SURE')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('CONFIRM_BULK_DELETE_ITEMS_DESC', { count: selectedItemIds.length })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleBulkDelete} 
                            disabled={isPending} 
                            className={buttonVariants({ variant: 'destructive' })}
                        >
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('MOVE_TO_TRASH')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <BulkPriceEditorDialog
                isOpen={isPriceEditorOpen}
                onOpenChange={setIsPriceEditorOpen}
                restaurantId={restaurantId}
                selectedItemIds={selectedItemIds}
            />
            <BulkItemEditorDialog
                isOpen={isTableEditorOpen}
                onOpenChange={setIsTableEditorOpen}
                restaurantId={restaurantId}
                items={selectedItems}
            />
            <BulkMoveDialog
                isOpen={isMoveDialogOpen}
                onOpenChange={setIsMoveDialogOpen}
                restaurantId={restaurantId}
                selectedItemIds={selectedItemIds}
                sections={allSections.map(s => ({id: s.id, name: s.name}))}
            />
        </TooltipProvider>
    );
}
