
'use client';
import { useState, useTransition, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Restaurant, ToppingGroup, ToppingOption } from '@/lib/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Plus, Edit, Search, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { EditableField } from '@/components/menu/EditableField';
import { updateChoiceGroupAction, updateChoiceGroupOptionAction, deleteChoiceGroupAction, restoreChoiceGroupAction } from '@/lib/actions';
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

interface ChoiceGroupsDashboardProps {
    restaurantData: Restaurant;
}

export function ChoiceGroupsDashboard({ restaurantData }: ChoiceGroupsDashboardProps) {
    const router = useRouter();
    const choiceGroups = restaurantData.menu.toppings || [];
    const [selectedGroup, setSelectedGroup] = useState<ToppingGroup | null>(choiceGroups[0] || null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [groupToEdit, setGroupToEdit] = useState<ToppingGroup | null>(null);
    const [, startTransition] = useTransition();
    const { toast } = useToast();
    const { setUndoAction } = useUndo();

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
    
    // Auto-select first filtered group if current selection is filtered out
    useMemo(() => {
        if (selectedGroup && !filteredChoiceGroups.some(g => g.id === selectedGroup.id)) {
            setSelectedGroup(filteredChoiceGroups[0] || null);
        } else if (!selectedGroup && filteredChoiceGroups.length > 0) {
            setSelectedGroup(filteredChoiceGroups[0]);
        }
    }, [filteredChoiceGroups, selectedGroup]);


    const handleGroupSave = (field: keyof Omit<ToppingGroup, 'options' | 'id'>, value: string | number) => {
        if (!selectedGroup) return;
        
        const oldGroupData = { ...selectedGroup };

        startTransition(async () => {
            const result = await updateChoiceGroupAction(restaurantData.id, selectedGroup.id, { [field]: value });
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                router.refresh();
                setUndoAction({
                    description: `Updated ${String(field)} for "${selectedGroup.name}"`,
                    execute: async () => {
                        await updateChoiceGroupAction(restaurantData.id, selectedGroup.id, { [field]: oldGroupData[field as keyof typeof oldGroupData] });
                        router.refresh();
                    }
                });
            }
        });
    };

    const handleOptionSave = (optionId: number, field: keyof Omit<ToppingOption, 'id'>, value: string | number) => {
        if (!selectedGroup) return;
        
        const oldOption = selectedGroup.options.find(o => o.id === optionId);
        if (!oldOption) return;
        
        startTransition(async () => {
            const result = await updateChoiceGroupOptionAction(restaurantData.id, selectedGroup.id, optionId, { [field]: value });
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                router.refresh();
                setUndoAction({
                    description: `Updated ${String(field)} for option in "${selectedGroup.name}"`,
                    execute: async () => {
                        await updateChoiceGroupOptionAction(restaurantData.id, selectedGroup.id, optionId, { [field]: oldOption[field as keyof typeof oldOption] });
                        router.refresh();
                    }
                });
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
                if (selectedGroup?.id === groupToDelete.id) {
                    const nextGroup = choiceGroups.find(g => g.id !== groupToDelete.id);
                    setSelectedGroup(nextGroup || null);
                }
                router.refresh();
                setUndoAction({
                    description: `Deleted group "${groupToDelete.name}"`,
                    execute: async () => {
                        await restoreChoiceGroupAction(restaurantData.id, groupToDelete.id);
                        router.refresh();
                    }
                });
            }
        });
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

    return (
        <div>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                <div className="flex-1">
                    <h1 className="text-2xl font-bold">Choice Groups Management</h1>
                    <p className="text-muted-foreground">Manage your topping and choice groups here.</p>
                </div>
                <div className="flex-shrink-0">
                    <Button onClick={handleAddGroupClick} className="w-full md:w-auto">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Group
                    </Button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-6">
                <aside>
                    <div className="border rounded-lg bg-white p-4 h-full">
                        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Groups</h3>
                        <div className="relative mb-4">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search groups..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-8"
                            />
                        </div>
                        <ul className="space-y-1">
                            {filteredChoiceGroups.map(group => (
                                <li 
                                    key={group.id} 
                                    className={cn(
                                        "p-2 rounded-md hover:bg-muted font-medium text-sm flex items-center justify-between group/item",
                                        selectedGroup?.id === group.id && 'bg-blue-100 hover:bg-blue-100'
                                    )}
                                >
                                    <div
                                        className="flex-1 cursor-pointer"
                                        onClick={() => setSelectedGroup(group)}
                                    >
                                        <div className={cn(selectedGroup?.id === group.id && 'text-primary')}>
                                            <span>{group.name}</span>
                                            <span className="block text-muted-foreground font-normal">{group.name_th}</span>
                                        </div>
                                    </div>
                                    <span className="text-xs text-muted-foreground mr-2">({group.options.length})</span>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive opacity-0 group-hover/item:opacity-100 focus:opacity-100">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                    This will move the choice group "{group.name}" to the trash. You can restore it later.
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleDeleteGroup(group)} className={buttonVariants({ variant: 'destructive' })}>
                                                    Delete
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </li>
                            ))}
                            {filteredChoiceGroups.length === 0 && (
                                <li className="text-center text-sm text-muted-foreground py-4">
                                    No groups found.
                                </li>
                            )}
                        </ul>
                    </div>
                </aside>
                <main>
                    {selectedGroup ? (
                        <Card>
                            <CardHeader>
                                <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                                    <div className="flex-1 pr-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                                            <div className="space-y-2">
                                                <h4 className="font-semibold text-muted-foreground">English</h4>
                                                <EditableField initialValue={selectedGroup.name} onSave={(value) => handleGroupSave('name', value as string)} label="Group Name (EN)" textClassName="text-xl font-bold" />
                                                <EditableField initialValue={selectedGroup.description} onSave={(value) => handleGroupSave('description', value as string)} label="Group Description (EN)" textClassName="text-sm text-muted-foreground" as="textarea" />
                                            </div>
                                            <div className="space-y-2">
                                                <h4 className="font-semibold text-muted-foreground">Thai</h4>
                                                <EditableField initialValue={selectedGroup.name_th} onSave={(value) => handleGroupSave('name_th', value as string)} label="Group Name (TH)" textClassName="text-xl font-bold" />
                                                <EditableField initialValue={selectedGroup.description_th} onSave={(value) => handleGroupSave('description_th', value as string)} label="Group Description (TH)" textClassName="text-sm text-muted-foreground" as="textarea" />
                                            </div>
                                        </div>
                                    </div>
                                    <Button variant="outline" onClick={handleEditGroupClick} className="w-full md:w-auto">
                                        <Edit className="mr-2 h-4 w-4" />
                                        Edit Group
                                    </Button>
                                </div>
                                <div className="text-sm text-muted-foreground pt-4 flex items-center gap-4">
                                    <div className="flex items-center gap-1">
                                        Min choices: 
                                        <EditableField initialValue={selectedGroup.quantity_minimum} onSave={(value) => handleGroupSave('quantity_minimum', value as number)} inputType="number" label="Min choices" textClassName="font-medium" className="w-16" />
                                    </div>
                                    <div className="flex items-center gap-1">
                                        Max choices: 
                                        <EditableField initialValue={selectedGroup.quantity_maximum} onSave={(value) => handleGroupSave('quantity_maximum', value as number)} inputType="number" label="Max choices" textClassName="font-medium" className="w-16"/>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <h4 className="font-semibold mb-2">Options</h4>
                                <div className="border rounded-lg overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Name (EN)</TableHead>
                                                <TableHead>Name (TH)</TableHead>
                                                <TableHead className="text-right">Price</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {selectedGroup.options.map(option => (
                                                <TableRow key={option.id}>
                                                    <TableCell>
                                                        <EditableField initialValue={option.name} onSave={(value) => handleOptionSave(option.id, 'name', value as string)} label="Option Name (EN)" textClassName="font-medium" />
                                                    </TableCell>
                                                    <TableCell>
                                                        <EditableField initialValue={option.name_th} onSave={(value) => handleOptionSave(option.id, 'name_th', value as string)} label="Option Name (TH)" textClassName="text-muted-foreground" />
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                         <EditableField initialValue={option.price} onSave={(value) => handleOptionSave(option.id, 'price', value as number)} label="Option Price" inputType="number" textClassName="text-right" />
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {selectedGroup.options.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={3} className="text-center text-muted-foreground">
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
        </div>
    )
}
