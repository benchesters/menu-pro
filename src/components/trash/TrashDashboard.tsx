
'use client';

import { useState, useTransition } from 'react';
import type { MenuItem, ToppingGroup } from '@/lib/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCcw, Trash, Utensils } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
    restoreItemAction,
    permanentlyDeleteItemAction,
} from '@/lib/actions/item.actions';
import {
    restoreChoiceGroupAction,
    permanentlyDeleteChoiceGroupAction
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

interface TrashDashboardProps {
  restaurantId: number;
  deletedDishes?: MenuItem[];
  deletedChoiceGroups?: ToppingGroup[];
  isLoading?: boolean;
}

export function TrashDashboard({ restaurantId, deletedDishes, deletedChoiceGroups, isLoading }: TrashDashboardProps) {
  const [isPending, startTransition] = useTransition();
  const [isPermanentlyDeleting, startPermanentDeleteTransition] = useTransition();
  const [itemToDelete, setItemToDelete] = useState<MenuItem | ToppingGroup | null>(null);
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

      <Tabs defaultValue="dishes">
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
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('DISH_NAME')}</TableHead>
                    <TableHead>{t('SECTION')}</TableHead>
                    <TableHead>{t('DELETED')}</TableHead>
                    <TableHead className="text-right">{t('ACTIONS')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(deletedDishes?.length ?? 0) > 0 ? (
                    deletedDishes?.map((item) => (
                      <TableRow key={item.id}>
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
                      <TableCell colSpan={4} className="text-center h-24 text-muted-foreground">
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
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('GROUP_NAME_EN')}</TableHead>
                    <TableHead>{t('OPTIONS')}</TableHead>
                    <TableHead>{t('DELETED')}</TableHead>
                    <TableHead className="text-right">{t('ACTIONS')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(deletedChoiceGroups?.length ?? 0) > 0 ? (
                    deletedChoiceGroups?.map((group) => (
                      <TableRow key={group.id}>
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
                      <TableCell colSpan={4} className="text-center h-24 text-muted-foreground">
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
    </>
  );
}
