
'use client';

import { useState, useTransition, useMemo } from 'react';
import type { MenuItem, ToppingGroup } from '@/lib/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCcw, Trash, Utensils, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
    restoreItemAction,
    permanentlyDeleteItemAction,
    bulkPermanentlyDeleteItemsAction,
    permanentlyDeleteAllDishesAction,
} from '@/lib/actions/item.actions';
import {
    restoreChoiceGroupAction,
    permanentlyDeleteChoiceGroupAction,
    bulkPermanentlyDeleteChoiceGroupsAction,
    permanentlyDeleteAllGroupsAction,
} from '@/lib/actions/choice-group.actions';
import { formatDistanceToNow } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useTranslations } from '@/hooks/use-translations';
import { Checkbox } from '../ui/checkbox';
import { BulkActionToolbar } from '../menu/BulkActionToolbar';

interface TrashDashboardProps {
  restaurantId: number;
  deletedDishes?: MenuItem[];
  deletedChoiceGroups?: ToppingGroup[];
  isLoading?: boolean;
}

export function TrashDashboard({ restaurantId, deletedDishes = [], deletedChoiceGroups = [], isLoading }: TrashDashboardProps) {
  const [isPending, startTransition] = useTransition();
  const [isPermanentlyDeleting, startPermanentDeleteTransition] = useTransition();
  const [itemToDelete, setItemToDelete] = useState<MenuItem | ToppingGroup | null>(null);
  const [dialogContent, setDialogContent] = useState({ title: '', description: '', onConfirm: () => {} });
  const [isConfirming, setIsConfirming] = useState(false);
  
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([]);

  const { toast } = useToast();
  const { t } = useTranslations();

  const handleRestoreItem = (item: MenuItem) => {
    startTransition(async () => {
      const result = await restoreItemAction(restaurantId, item.id);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error', description: result.error });
      } else {
        toast({ title: 'Item Restored', description: `Successfully restored "${item.name}".` });
      }
    });
  };

  const handleRestoreGroup = (group: ToppingGroup) => {
    startTransition(async () => {
      const result = await restoreChoiceGroupAction(restaurantId, group.id);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Error', description: result.error });
      } else {
        toast({ title: 'Group Restored', description: `Successfully restored "${group.name}".` });
      }
    });
  };
  
  const handlePermanentDelete = () => {
    if (!itemToDelete) return;

    startPermanentDeleteTransition(async () => {
        let result;
        const itemName = itemToDelete.name;
        if ('variations' in itemToDelete) { // It's a MenuItem
            result = await permanentlyDeleteItemAction(restaurantId, itemToDelete.id);
        } else { // It's a ToppingGroup
            result = await permanentlyDeleteChoiceGroupAction(restaurantId, itemToDelete.id);
        }

        if (result.error) {
            toast({ variant: 'destructive', title: 'Error', description: result.error });
        } else {
            toast({ title: 'Permanently Deleted', description: `Successfully deleted "${itemName}".` });
        }
        setItemToDelete(null);
    });
  };
  
  // --- Bulk Selection & Deletion ---
  const handleSelectAll = (type: 'dishes' | 'groups') => (checked: boolean) => {
    if (type === 'dishes') {
      setSelectedDishIds(checked ? deletedDishes.map(d => d.id) : []);
    } else {
      setSelectedGroupIds(checked ? deletedChoiceGroups.map(g => g.id) : []);
    }
  };

  const handleSelectOne = (type: 'dishes' | 'groups', id: string | number) => {
    if (type === 'dishes') {
      setSelectedDishIds(prev => prev.includes(id as string) ? prev.filter(i => i !== id) : [...prev, id as string]);
    } else {
      setSelectedGroupIds(prev => prev.includes(id as number) ? prev.filter(i => i !== id) : [...prev, id as number]);
    }
  };

  const handleBulkDelete = (type: 'dishes' | 'groups') => () => {
    const action = type === 'dishes' ? bulkPermanentlyDeleteItemsAction(restaurantId, selectedDishIds) : bulkPermanentlyDeleteChoiceGroupsAction(restaurantId, selectedGroupIds);
    const count = type === 'dishes' ? selectedDishIds.length : selectedGroupIds.length;

    setDialogContent({
        title: `Permanently Delete ${count} ${type}?`,
        description: "This action is irreversible. The selected items will be gone forever.",
        onConfirm: () => {
            startPermanentDeleteTransition(async () => {
                const result = await action;
                if (result.error) {
                    toast({ variant: 'destructive', title: 'Error', description: result.error });
                } else {
                    toast({ title: `Successfully deleted ${result.count} ${type}.`});
                    if(type === 'dishes') setSelectedDishIds([]);
                    else setSelectedGroupIds([]);
                }
                setIsConfirming(false);
            });
        }
    });
    setIsConfirming(true);
  };
  
  const handleEmptyTrash = (type: 'dishes' | 'groups') => () => {
     const action = type === 'dishes' ? permanentlyDeleteAllDishesAction(restaurantId) : permanentlyDeleteAllGroupsAction(restaurantId);

     setDialogContent({
        title: `Permanently Empty All ${type} from Trash?`,
        description: "This action is irreversible. All items in this tab will be gone forever.",
        onConfirm: () => {
            startPermanentDeleteTransition(async () => {
                const result = await action;
                if (result.error) {
                    toast({ variant: 'destructive', title: 'Error', description: result.error });
                } else {
                    toast({ title: `Successfully emptied ${type} trash.`});
                }
                setIsConfirming(false);
            });
        }
    });
    setIsConfirming(true);
  };


  const areAllDishesSelected = deletedDishes.length > 0 && selectedDishIds.length === deletedDishes.length;
  const areAllGroupsSelected = deletedChoiceGroups.length > 0 && selectedGroupIds.length === deletedChoiceGroups.length;

  if (isLoading) {
    return (
        <div>
            <div className="mb-4">
                <h1 className="text-2xl font-bold">{t('TRASH_TITLE')}</h1>
                <p className="text-muted-foreground">{t('TRASH_DESC')}</p>
            </div>
            <Card>
                <CardHeader>
                    <Skeleton className="h-10 w-[400px]" />
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">{t('TRASH_TITLE')}</h1>
        <p className="text-muted-foreground">{t('TRASH_DESC')}</p>
      </div>

      <Tabs defaultValue="dishes" onValueChange={() => {setSelectedDishIds([]); setSelectedGroupIds([])}}>
        <TabsList className="grid w-full grid-cols-2 wide:w-[400px]">
          <TabsTrigger value="dishes">
            <Utensils className="mr-2 h-4 w-4" />
            {t('DISHES')} ({deletedDishes?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="groups">
            <Trash className="mr-2 h-4 w-4" />
            {t('CHOICE_GROUPS')} ({deletedChoiceGroups?.length ?? 0})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="dishes">
          <Card>
            <CardHeader className="border-b p-4">
              <Button onClick={handleEmptyTrash('dishes')} variant="destructive" size="sm" disabled={deletedDishes.length === 0 || isPending || isPermanentlyDeleting}>
                <Trash className="mr-2 h-4 w-4" /> Empty Dishes Trash
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Checkbox checked={areAllDishesSelected} onCheckedChange={handleSelectAll('dishes')} />
                    </TableHead>
                    <TableHead>{t('DISH_NAME')}</TableHead>
                    <TableHead>{t('SECTION')}</TableHead>
                    <TableHead>{t('DELETED')}</TableHead>
                    <TableHead className="text-right">{t('ACTIONS')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(deletedDishes?.length ?? 0) > 0 ? (
                    deletedDishes?.map((item) => (
                      <TableRow key={item.id} data-state={selectedDishIds.includes(item.id) ? 'selected' : ''}>
                        <TableCell>
                          <Checkbox checked={selectedDishIds.includes(item.id)} onCheckedChange={() => handleSelectOne('dishes', item.id)} />
                        </TableCell>
                        <TableCell>
                            <div className="font-medium">{item.name}</div>
                            <div className="text-sm text-muted-foreground">{item.name_th}</div>
                        </TableCell>
                        <TableCell>
                            <Badge variant="outline">{item.sectionId}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {item.deletedAt ? formatDistanceToNow(new Date(item.deletedAt), { addSuffix: true }) : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button size="sm" onClick={() => handleRestoreItem(item)} disabled={isPending || isPermanentlyDeleting}>
                            <RefreshCcw className="mr-2 h-4 w-4" />
                            {t('RESTORE')}
                          </Button>
                           <Button size="sm" variant="destructive" onClick={() => setItemToDelete(item)} disabled={isPending || isPermanentlyDeleting}>
                            <Trash className="mr-2 h-4 w-4" />
                            {t('DELETE')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                        No deleted dishes found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="groups">
          <Card>
             <CardHeader className="border-b p-4">
              <Button onClick={handleEmptyTrash('groups')} variant="destructive" size="sm" disabled={deletedChoiceGroups.length === 0 || isPending || isPermanentlyDeleting}>
                <Trash className="mr-2 h-4 w-4" /> Empty Groups Trash
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Checkbox checked={areAllGroupsSelected} onCheckedChange={handleSelectAll('groups')} />
                    </TableHead>
                    <TableHead>{t('GROUP_NAME_EN')}</TableHead>
                    <TableHead>{t('OPTIONS')}</TableHead>
                    <TableHead>{t('DELETED')}</TableHead>
                    <TableHead className="text-right">{t('ACTIONS')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(deletedChoiceGroups?.length ?? 0) > 0 ? (
                    deletedChoiceGroups?.map((group) => (
                      <TableRow key={group.id} data-state={selectedGroupIds.includes(group.id) ? 'selected' : ''}>
                        <TableCell>
                          <Checkbox checked={selectedGroupIds.includes(group.id)} onCheckedChange={() => handleSelectOne('groups', group.id)} />
                        </TableCell>
                        <TableCell>
                            <div className="font-medium">{group.name}</div>
                            <div className="text-sm text-muted-foreground">{group.name_th}</div>
                        </TableCell>
                        <TableCell>
                            <Badge variant="secondary">{group.options.length} options</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {group.deletedAt ? formatDistanceToNow(new Date(group.deletedAt), { addSuffix: true }) : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button size="sm" onClick={() => handleRestoreGroup(group)} disabled={isPending || isPermanentlyDeleting}>
                             <RefreshCcw className="mr-2 h-4 w-4" />
                            {t('RESTORE')}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => setItemToDelete(group)} disabled={isPending || isPermanentlyDeleting}>
                            <Trash className="mr-2 h-4 w-4" />
                            {t('DELETE')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                        No deleted choice groups found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <BulkActionToolbar
          selectedCount={selectedDishIds.length + selectedGroupIds.length}
          onDelete={() => {
              const type = selectedDishIds.length > 0 ? 'dishes' : 'groups';
              handleBulkDelete(type)();
          }}
          onClear={() => {
              setSelectedDishIds([]);
              setSelectedGroupIds([]);
          }}
      />

      <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the item "{itemToDelete?.name}".
                    Are you sure you want to continue?
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                <AlertDialogAction
                    className={buttonVariants({ variant: 'destructive' })}
                    onClick={handlePermanentDelete}
                    disabled={isPermanentlyDeleting}
                >
                    {isPermanentlyDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Yes, Delete Permanently
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    
    <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
             <AlertDialogHeader>
                <div className="flex items-center space-x-2">
                    <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                        <AlertTriangle className="w-6 h-6 text-destructive" />
                    </div>
                    <div className="flex-1">
                        <AlertDialogTitle>{dialogContent.title}</AlertDialogTitle>
                        <AlertDialogDescription className="pt-1">
                            {dialogContent.description}
                        </AlertDialogDescription>
                    </div>
                </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setIsConfirming(false)}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                    className={buttonVariants({ variant: 'destructive' })}
                    onClick={dialogContent.onConfirm}
                    disabled={isPermanentlyDeleting}
                >
                    {isPermanentlyDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirm
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    </>
  );
}
