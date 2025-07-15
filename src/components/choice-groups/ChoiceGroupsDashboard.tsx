
'use client';
import { useState, useTransition, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Restaurant, ToppingGroup, ToppingOption } from '@/lib/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Plus, Edit, Search, Trash2, Loader2, DollarSign, Pencil, Languages } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { EditableField } from '@/components/menu/EditableField';
import { 
    updateChoiceGroupAction, 
    updateChoiceGroupOptionAction, 
    deleteChoiceGroupAction, 
    restoreChoiceGroupAction,
    bulkDeleteChoiceGroupsAction,
    bulkRestoreChoiceGroupsAction,
    deleteChoiceGroupOptionAction,
    addChoiceGroupOptionAction,
    bulkDeleteChoiceGroupOptionsAction,
    bulkRestoreChoiceGroupOptionsAction,
    bulkTranslateChoiceGroupsAction,
    bulkRestoreChoiceGroupTranslationsAction,
} from '@/lib/actions/choice-group.actions';
import { ChoiceGroupEditorDrawer } from './ChoiceGroupEditorDrawer';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { ExportChoiceGroupsDialog } from './ExportChoiceGroupsDialog';
import { ImportChoiceGroupsDialog } from './ImportChoiceGroupsDialog';
import { Checkbox } from '../ui/checkbox';
import { Label } from '../ui/label';
import { BulkActionToolbar } from '../menu/BulkActionToolbar';
import { BulkOptionPriceEditorDialog } from './BulkOptionPriceEditorDialog';
import { BulkOptionEditorDialog } from './BulkOptionEditorDialog';
import { useTranslations } from '@/hooks/use-translations';
import { OverwriteConfirmDialog } from '../menu/OverwriteConfirmDialog';

interface ChoiceGroupsDashboardProps {
    restaurantData: Restaurant;
}

export function ChoiceGroupsDashboard({ restaurantData }: ChoiceGroupsDashboardProps) {
    const router = useRouter();
    const { t, language } = useTranslations();
    const choiceGroups = restaurantData.menu.toppings || [];
    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(choiceGroups[0]?.id || null);
    
    const selectedGroup = useMemo(() => {
        return choiceGroups.find(g => g.id === selectedGroupId) || null;
    }, [choiceGroups, selectedGroupId]);

    const [searchQuery, setSearchQuery] = useState('');
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [groupToEdit, setGroupToEdit] = useState<ToppingGroup | null>(null);
    const [isPending, startTransition] = useTransition();
    const [isTranslating, startTranslateTransition] = useTransition();
    const { toast } = useToast();
    const { setUndoAction } = useUndo();

    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([]);
    const [lastSelectedGroupId, setLastSelectedGroupId] = useState<number | null>(null);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

    const [selectedOptionIds, setSelectedOptionIds] = useState<number[]>([]);
    const [lastSelectedOptionId, setLastSelectedOptionId] = useState<number | null>(null);
    const [isConfirmingOptionDelete, setIsConfirmingOptionDelete] = useState(false);
    const [isPriceEditorOpen, setIsPriceEditorOpen] = useState(false);
    const [isTableEditorOpen, setIsTableEditorOpen] = useState(false);

    const [translationConflicts, setTranslationConflicts] = useState<any[]>([]);
    const [isConfirmingOverwrite, setIsConfirmingOverwrite] = useState(false);
    
    useEffect(() => {
        if (selectedGroupId) {
            setSelectedOptionIds([]);
            setLastSelectedOptionId(null);
        }
    }, [selectedGroupId]);

    const filteredChoiceGroups = useMemo(() => {
        if (!searchQuery) {
            return choiceGroups;
        }
        const lowerCaseQuery = searchQuery.toLowerCase();
        return choiceGroups.filter(group => 
            group.name.toLowerCase().includes(lowerCaseQuery) ||
            group.name_th.toLowerCase().includes(lowerCaseQuery)
        );
    }, [choiceGroups, searchQuery]);
    
    useMemo(() => {
        const groupExistsInFilter = filteredChoiceGroups.some(g => g.id === selectedGroupId);

        if (selectedGroupId && !groupExistsInFilter) {
            setSelectedGroupId(filteredChoiceGroups[0]?.id || null);
        } else if (!selectedGroupId && filteredChoiceGroups.length > 0) {
            setSelectedGroupId(filteredChoiceGroups[0]?.id || null);
        }
    }, [filteredChoiceGroups, selectedGroupId]);

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
        setLastSelectedGroupId(null);
    };

    const filteredGroupIds = useMemo(() => filteredChoiceGroups.map(g => g.id), [filteredChoiceGroups]);
    const areAllFilteredGroupsSelected = filteredGroupIds.length > 0 && filteredGroupIds.every(id => selectedGroupIds.includes(id));

    const handleSelectAllGroups = (checked: boolean) => {
        if (checked) {
            setSelectedGroupIds(prev => [...new Set([...prev, ...filteredGroupIds])]);
        } else {
            setSelectedGroupIds(prev => prev.filter(id => !filteredGroupIds.includes(id)));
        }
    };

    const handleGroupSelectionChange = (groupId: number, options: { shiftKey: boolean }) => {
        const { shiftKey } = options;
        setSelectedOptionIds([]); // Clear option selection when group selection changes

        if (shiftKey && lastSelectedGroupId) {
            const currentItemIndex = filteredChoiceGroups.findIndex(g => g.id === groupId);
            const lastItemIndex = filteredChoiceGroups.findIndex(g => g.id === lastSelectedGroupId);
            
            if (currentItemIndex > -1 && lastItemIndex > -1) {
                const start = Math.min(currentItemIndex, lastItemIndex);
                const end = Math.max(currentItemIndex, lastItemIndex);
                const rangeIds = filteredChoiceGroups.slice(start, end + 1).map(g => g.id);
                
                setSelectedGroupIds(prev => {
                    const newSelection = new Set(prev);
                    rangeIds.forEach(id => newSelection.add(id));
                    return Array.from(newSelection);
                });
                return;
            }
        }

        setSelectedGroupIds(prev => {
            const newSelection = new Set(prev);
            if (newSelection.has(groupId)) {
                newSelection.delete(groupId);
            } else {
                newSelection.add(groupId);
            }
            return Array.from(newSelection);
        });
        setLastSelectedGroupId(groupId);
    };
    
    // --- Option Selection Logic ---
    const optionsToDisplay = useMemo(() => selectedGroup?.options || [], [selectedGroup]);
    const optionIdsToDisplay = useMemo(() => optionsToDisplay.map(opt => opt.id), [optionsToDisplay]);
    const areAllOptionsSelected = optionIdsToDisplay.length > 0 && optionIdsToDisplay.every(id => selectedOptionIds.includes(id));
    
    const handleSelectAllOptions = (checked: boolean) => {
        if (checked) {
            setSelectedOptionIds(optionIdsToDisplay);
        } else {
            setSelectedOptionIds([]);
        }
    };
    
    const handleOptionSelectionChange = (optionId: number, options: { shiftKey: boolean }) => {
        const { shiftKey } = options;
        setSelectedGroupIds([]); // Clear group selection when option selection changes

        if (shiftKey && lastSelectedOptionId) {
            const currentItemIndex = optionsToDisplay.findIndex(opt => opt.id === optionId);
            const lastItemIndex = optionsToDisplay.findIndex(opt => opt.id === lastSelectedOptionId);
            
            if (currentItemIndex > -1 && lastItemIndex > -1) {
                const start = Math.min(currentItemIndex, lastItemIndex);
                const end = Math.max(currentItemIndex, lastItemIndex);
                const rangeIds = optionsToDisplay.slice(start, end + 1).map(opt => opt.id);
                
                setSelectedOptionIds(prev => {
                    const newSelection = new Set(prev);
                    rangeIds.forEach(id => newSelection.add(id));
                    return Array.from(newSelection);
                });
                return;
            }
        }

        setSelectedOptionIds(prev => {
            const newSelection = new Set(prev);
            if (newSelection.has(optionId)) {
                newSelection.delete(optionId);
            } else {
                newSelection.add(optionId);
            }
            return Array.from(newSelection);
        });
        setLastSelectedOptionId(optionId);
    };

    const selectedOptions = useMemo(() => {
        return optionsToDisplay.filter(opt => selectedOptionIds.includes(opt.id));
    }, [optionsToDisplay, selectedOptionIds]);

    const handleBulkDeleteOptions = () => {
        if (!selectedGroup) return;

        startTransition(async () => {
            const optionsToDelete = [...selectedOptionIds];
            const result = await bulkDeleteChoiceGroupOptionsAction(restaurantData.id, selectedGroup.id, optionsToDelete);
            
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else if (result.success && result.deletedOptions) {
                toast({ title: 'Options Deleted', description: `${result.count} options have been deleted.` });
                setUndoAction({
                    description: `Deleted ${optionsToDelete.length} options from "${selectedGroup.name}".`,
                    execute: async () => {
                        await bulkRestoreChoiceGroupOptionsAction(restaurantData.id, selectedGroup.id, result.deletedOptions!);
                        router.refresh();
                    }
                });
            }
            
            setSelectedOptionIds([]);
            setIsConfirmingOptionDelete(false);
            router.refresh();
        });
    }

    const handleGroupSave = (field: keyof Omit<ToppingGroup, 'options' | 'id'>, value: string | number) => {
        if (!selectedGroup) return;
        
        startTransition(async () => {
            const result = await updateChoiceGroupAction(restaurantData.id, selectedGroup.id, { [field]: value });
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: `Group updated`, description: `Updated ${String(field)} for "${selectedGroup.name}"` });
                router.refresh();
            }
        });
    };

    const handleOptionSave = (optionId: number, field: keyof Omit<ToppingOption, 'id'>, value: string | number) => {
        if (!selectedGroup) return;
        
        startTransition(async () => {
            const result = await updateChoiceGroupOptionAction(restaurantData.id, selectedGroup.id, optionId, { [field]: value });
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: `Option updated`, description: `Updated ${String(field)} in "${selectedGroup.name}"` });
                router.refresh();
            }
        });
    };

    const handleDeleteOption = (optionId: number, optionName: string) => {
        if (!selectedGroup) return;

        startTransition(async () => {
            const result = await deleteChoiceGroupOptionAction(restaurantData.id, selectedGroup.id, optionId);
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error deleting option', description: result.error });
            } else if (result.success && result.deletedOption) {
                toast({ title: 'Option deleted', description: `Successfully deleted "${optionName}".` });
                setUndoAction({
                    description: `Deleted option "${optionName}"`,
                    execute: async () => {
                        await addChoiceGroupOptionAction(restaurantData.id, selectedGroup.id, result.deletedOption);
                        router.refresh();
                    }
                });
                router.refresh();
            }
        });
    };

    const handleDeleteGroup = (groupToDelete: ToppingGroup) => {
        startTransition(async () => {
            const result = await deleteChoiceGroupAction(restaurantData.id, groupToDelete.id);
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Group moved to trash', description: `Successfully deleted "${groupToDelete.name}".` });
                if (selectedGroupId === groupToDelete.id) {
                    const nextGroup = choiceGroups.find(g => g.id !== groupToDelete.id);
                    setSelectedGroupId(nextGroup?.id || null);
                }
                setUndoAction({
                    description: `Deleted group "${groupToDelete.name}"`,
                    execute: async () => {
                        await restoreChoiceGroupAction(restaurantData.id, groupToDelete.id);
                        router.refresh();
                    }
                });
                router.refresh();
            }
        });
    };
    
    const handleBulkDelete = () => {
        startTransition(async () => {
            const groupsToDelete = [...selectedGroupIds];
            const result = await bulkDeleteChoiceGroupsAction(restaurantData.id, groupsToDelete);
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Groups moved to trash', description: `${result.count} groups have been deleted.` });
                setUndoAction({
                    description: `Deleted ${groupsToDelete.length} groups.`,
                    execute: async () => {
                        await bulkRestoreChoiceGroupsAction(restaurantData.id, groupsToDelete);
                        router.refresh();
                    }
                });
                if (selectedGroupId && selectedGroupIds.includes(selectedGroupId)) {
                    const nextGroup = choiceGroups.find(g => !groupsToDelete.includes(g.id));
                    setSelectedGroupId(nextGroup?.id || null);
                }
            }
            setSelectedGroupIds([]);
            setIsConfirmingDelete(false);
            router.refresh();
        });
    };

    const handleBulkTranslate = async (overwrite: boolean = false) => {
        if (selectedGroupIds.length === 0) return;
        startTranslateTransition(async () => {
            const result = await bulkTranslateChoiceGroupsAction(restaurantData.id, selectedGroupIds, overwrite);

            if (result.error) {
                toast({ variant: 'destructive', title: t('TRANSLATION_ERROR'), description: result.error });
                return;
            }

            if (result.conflicts && result.conflicts.length > 0 && !overwrite) {
                setTranslationConflicts(result.conflicts);
                setIsConfirmingOverwrite(true);
            }

            if (result.count > 0) {
                 toast({ title: t('TRANSLATION_SUCCESS'), description: `Translated ${result.count} groups and their options.` });
            }
            
            if (result.count === 0 && (!result.conflicts || result.conflicts.length === 0)) {
                toast({ title: t('NO_ITEMS_TO_TRANSLATE'), description: 'Selected groups seem to be fully translated.' });
            }

            if (result.originalGroups) {
                setUndoAction({
                    description: `Translated ${result.count} groups.`,
                    execute: async () => {
                        await bulkRestoreChoiceGroupTranslationsAction(restaurantData.id, result.originalGroups!);
                        router.refresh();
                    }
                });
            }
            router.refresh();
        });
    };
    
    const handleConfirmOverwrite = () => {
        setIsConfirmingOverwrite(false);
        handleBulkTranslate(true);
    };


    const handleAddGroupClick = () => {
        setGroupToEdit(null);
        setIsDrawerOpen(true);
    };

    const handleEditGroupClick = () => {
        if (selectedGroup) {
            setGroupToEdit(selectedGroup);
            setIsDrawerOpen(true);
        }
    };
    
    const showEn = language === 'en' || language === 'both';
    const showTh = language === 'th' || language === 'both';

    return (
        <div>
            <div className="flex flex-col wide:flex-row wide:items-center wide:justify-between gap-4 mb-4">
                <div className="flex-1">
                    <h1 className="text-2xl font-bold">{t('CHOICE_GROUPS_MANAGEMENT')}</h1>
                    <p className="text-muted-foreground">{t('CHOICE_GROUPS_MANAGEMENT_DESC')}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                    <ImportChoiceGroupsDialog 
                        restaurantId={restaurantData.id}
                        choiceGroupImportUrl={restaurantData.choiceGroupImportUrl}
                    />
                    <ExportChoiceGroupsDialog choiceGroups={choiceGroups} restaurantName={restaurantData.restaurant_name} />
                    <Button onClick={handleAddGroupClick} className="w-full wide:w-auto">
                        <Plus className="mr-2 h-4 w-4" />
                        {t('ADD_GROUP')}
                    </Button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 wide:grid-cols-[300px_1fr] gap-6">
                <aside>
                    <div className="border rounded-lg bg-white p-4 h-full flex flex-col">
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{t('GROUPS')}</h3>
                        <div className="relative mb-4">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder={t('SEARCH_GROUPS_PLACEHOLDER')}
                                value={searchQuery}
                                onChange={handleSearchChange}
                                className="pl-8"
                            />
                        </div>
                        <div className="flex items-center space-x-2 border-b pb-2 mb-2">
                            <Checkbox
                                id="select-all-groups"
                                checked={areAllFilteredGroupsSelected}
                                onCheckedChange={handleSelectAllGroups}
                                disabled={filteredGroupIds.length === 0}
                            />
                            <Label htmlFor="select-all-groups" className="text-sm font-medium">{t('SELECT_ALL')}</Label>
                        </div>
                        <ul className="space-y-1 overflow-y-auto flex-1">
                            {filteredChoiceGroups.map(group => (
                                <li 
                                    key={group.id} 
                                    className={cn(
                                        "rounded-md hover:bg-muted font-medium text-sm flex items-center justify-between group/item",
                                        selectedGroupId === group.id && 'bg-blue-100 hover:bg-blue-100'
                                    )}
                                >
                                    <div className="flex items-center gap-3 p-2 flex-1 min-w-0">
                                        <Checkbox
                                            checked={selectedGroupIds.includes(group.id)}
                                            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                                                e.stopPropagation();
                                                handleGroupSelectionChange(group.id, { shiftKey: e.shiftKey });
                                            }}
                                            onCheckedChange={() => {}}
                                            aria-label={`Select group ${group.name}`}
                                        />
                                        <div
                                            className="flex-1 cursor-pointer min-w-0"
                                            onClick={() => setSelectedGroupId(group.id)}
                                        >
                                            <div className={cn('space-y-0.5', selectedGroupId === group.id && 'text-primary')}>
                                                {showEn && <span className="truncate block leading-tight">{group.name}</span>}
                                                {showTh && <span className="block text-muted-foreground font-normal truncate leading-tight">{group.name_th || (language === 'both' ? '' : group.name)}</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center pr-2">
                                        <span className="text-xs text-muted-foreground mr-2">({group.options.length})</span>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive opacity-0 group-hover/item:opacity-100 focus:opacity-100">
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>{t('ARE_YOU_SURE')}</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                      {t('CONFIRM_DELETE_GROUP_DESC', { name: group.name })}
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleDeleteGroup(group)} className={buttonVariants({ variant: 'destructive' })}>
                                                        {t('DELETE')}
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </li>
                            ))}
                            {filteredChoiceGroups.length === 0 && (
                                <li className="text-center text-sm text-muted-foreground py-4">
                                    {t('NO_GROUPS_FOUND')}
                                </li>
                            )}
                        </ul>
                    </div>
                </aside>
                <main>
                    {selectedGroup ? (
                        <Card>
                            <CardHeader>
                                <div className="flex flex-col wide:flex-row justify-between items-start gap-4">
                                    <div className="flex-1 pr-4">
                                        <div className="grid grid-cols-1 wide:grid-cols-2 gap-x-6 gap-y-2">
                                            {showEn && (
                                                <div className="space-y-2">
                                                    <h4 className="font-semibold text-muted-foreground">English</h4>
                                                    <EditableField initialValue={selectedGroup.name} onSave={(value) => handleGroupSave('name', value as string)} label="Group Name (EN)" textClassName="text-xl font-bold" />
                                                    <EditableField initialValue={selectedGroup.description} onSave={(value) => handleGroupSave('description', value as string)} label="Group Description (EN)" textClassName="text-sm text-muted-foreground" as="textarea" />
                                                </div>
                                            )}
                                            {showTh && (
                                                <div className="space-y-2">
                                                    <h4 className="font-semibold text-muted-foreground">Thai</h4>
                                                    <EditableField initialValue={selectedGroup.name_th} onSave={(value) => handleGroupSave('name_th', value as string)} label="Group Name (TH)" textClassName="text-xl font-bold" />
                                                    <EditableField initialValue={selectedGroup.description_th} onSave={(value) => handleGroupSave('description_th', value as string)} label="Group Description (TH)" textClassName="text-sm text-muted-foreground" as="textarea" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <Button variant="outline" onClick={handleEditGroupClick} className="w-full wide:w-auto">
                                        <Edit className="mr-2 h-4 w-4" />
                                        {t('EDIT_GROUP')}
                                    </Button>
                                </div>
                                <div className="text-sm text-muted-foreground pt-4 flex items-center gap-4">
                                    <div className="flex items-center gap-1">
                                        Min choices: 
                                        <EditableField initialValue={selectedGroup.quantity_minimum} onSave={(value) => handleGroupSave('quantity_minimum', value as number)} inputType="number" label="Min choices" textClassName="font-medium" className="w-20" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                        Max choices: 
                                        <EditableField initialValue={selectedGroup.quantity_maximum} onSave={(value) => handleGroupSave('quantity_maximum', value as number)} inputType="number" label="Max choices" textClassName="font-medium" className="w-20"/>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <h4 className="font-semibold mb-2">{t('OPTIONS')}</h4>
                                <div className="border rounded-lg overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[50px]">
                                                    <Checkbox
                                                        id="select-all-options"
                                                        checked={areAllOptionsSelected}
                                                        onCheckedChange={handleSelectAllOptions}
                                                        disabled={optionIdsToDisplay.length === 0}
                                                        aria-label="Select all options"
                                                    />
                                                </TableHead>
                                                {showEn && <TableHead>{t('NAME_EN')}</TableHead>}
                                                {showTh && <TableHead>{t('NAME_TH')}</TableHead>}
                                                <TableHead className="text-right">{t('PRICE')}</TableHead>
                                                <TableHead className="w-12"><span className="sr-only">{t('ACTIONS')}</span></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {optionsToDisplay.map(option => (
                                                <TableRow key={option.id} className="group/option" data-state={selectedOptionIds.includes(option.id) ? 'selected' : 'unselected'}>
                                                    <TableCell>
                                                        <Checkbox
                                                            checked={selectedOptionIds.includes(option.id)}
                                                            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                                                                handleOptionSelectionChange(option.id, { shiftKey: e.shiftKey });
                                                            }}
                                                            onCheckedChange={() => {}}
                                                            aria-label={`Select option ${option.name}`}
                                                        />
                                                    </TableCell>
                                                    {showEn && <TableCell>
                                                        <EditableField initialValue={option.name} onSave={(value) => handleOptionSave(option.id, 'name', value as string)} label="Option Name (EN)" textClassName="font-medium" />
                                                    </TableCell>}
                                                    {showTh && <TableCell>
                                                        <EditableField initialValue={option.name_th} onSave={(value) => handleOptionSave(option.id, 'name_th', value as string)} label="Option Name (TH)" textClassName="text-muted-foreground" />
                                                    </TableCell>}
                                                    <TableCell className="text-right">
                                                         <EditableField initialValue={option.price} onSave={(value) => handleOptionSave(option.id, 'price', value as number)} label="Option Price" inputType="number" textClassName="text-right px-2" isCurrency={true} />
                                                    </TableCell>
                                                    <TableCell>
                                                        <AlertDialog>
                                                            <AlertDialogTrigger asChild>
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="icon" 
                                                                    className="h-8 w-8 text-destructive opacity-0 group-hover/option:opacity-100 focus:opacity-100"
                                                                    disabled={isPending || selectedGroup.options.length <= 1}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </AlertDialogTrigger>
                                                            <AlertDialogContent>
                                                                <AlertDialogHeader>
                                                                    <AlertDialogTitle>{t('ARE_YOU_SURE')}</AlertDialogTitle>
                                                                    <AlertDialogDescription>
                                                                        This will delete the option "{option.name}". This action can be undone.
                                                                    </AlertDialogDescription>
                                                                </AlertDialogHeader>
                                                                <AlertDialogFooter>
                                                                    <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                                                                    <AlertDialogAction onClick={() => handleDeleteOption(option.id, option.name)} disabled={isPending} className={buttonVariants({ variant: 'destructive' })}>
                                                                        {t('DELETE')}
                                                                    </AlertDialogAction>
                                                                </AlertDialogFooter>
                                                            </AlertDialogContent>
                                                        </AlertDialog>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {selectedGroup.options.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                                                        No options in this group.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="border rounded-lg bg-white p-6 h-full text-center flex items-center justify-center">
                            <div>
                                <h2 className="text-lg font-semibold">Select a group to begin editing</h2>
                                <p className="text-sm text-muted-foreground">Or create a new one to get started.</p>
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChoiceGroupEditorDrawer 
                isOpen={isDrawerOpen}
                onOpenChange={setIsDrawerOpen}
                group={groupToEdit}
                restaurantId={restaurantData.id}
            />
            <BulkActionToolbar
                selectedCount={selectedGroupIds.length}
                onDelete={() => setIsConfirmingDelete(true)}
                onClear={() => setSelectedGroupIds([])}
                onTranslate={() => handleBulkTranslate()}
                isTranslating={isTranslating}
            />
            <BulkActionToolbar
                selectedCount={selectedOptionIds.length}
                onDelete={() => setIsConfirmingOptionDelete(true)}
                onClear={() => {
                  setSelectedOptionIds([]);
                  setLastSelectedOptionId(null);
                }}
                onEditPrices={() => setIsPriceEditorOpen(true)}
                onEditInTable={() => setIsTableEditorOpen(true)}
            />
             <AlertDialog open={isConfirmingDelete} onOpenChange={setIsConfirmingDelete}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('ARE_YOU_SURE')}</AlertDialogTitle>
                        <AlertDialogDescription>
                           {t('CONFIRM_BULK_DELETE_GROUPS_DESC', { count: selectedGroupIds.length })}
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
            <AlertDialog open={isConfirmingOptionDelete} onOpenChange={setIsConfirmingOptionDelete}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('ARE_YOU_SURE')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('CONFIRM_BULK_DELETE_OPTIONS_DESC', { count: selectedOptionIds.length })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleBulkDeleteOptions} 
                            disabled={isPending} 
                            className={buttonVariants({ variant: 'destructive' })}
                        >
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {t('DELETE')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {selectedGroup && <BulkOptionPriceEditorDialog
                isOpen={isPriceEditorOpen}
                onOpenChange={setIsPriceEditorOpen}
                restaurantId={restaurantData.id}
                groupId={selectedGroup.id}
                selectedOptionIds={selectedOptionIds}
            />}
            {selectedGroup && <BulkOptionEditorDialog
                isOpen={isTableEditorOpen}
                onOpenChange={setIsTableEditorOpen}
                restaurantId={restaurantData.id}
                groupId={selectedGroup.id}
                options={selectedOptions}
            />}
            <OverwriteConfirmDialog
                isOpen={isConfirmingOverwrite}
                onOpenChange={setIsConfirmingOverwrite}
                conflicts={translationConflicts}
                onConfirm={handleConfirmOverwrite}
                isPending={isTranslating}
            />
        </div>
    )
}
