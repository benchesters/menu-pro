
'use client';

import { useState, useTransition } from 'react';
import type { MenuItem, ToppingGroup } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCcw, Trash, Utensils } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { restoreItemAction, restoreChoiceGroupAction } from '@/lib/actions';
import { formatDistanceToNow } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface TrashDashboardProps {
  restaurantId: number;
  deletedDishes?: MenuItem[];
  deletedChoiceGroups?: ToppingGroup[];
  isLoading?: boolean;
}

export function TrashDashboard({ restaurantId, deletedDishes, deletedChoiceGroups, isLoading }: TrashDashboardProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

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
  
  if (isLoading) {
    return (
        <div>
            <div className="mb-4">
                <h1 className="text-2xl font-bold">Trash</h1>
                <p className="text-muted-foreground">Restore deleted dishes and choice groups here.</p>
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
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Trash</h1>
        <p className="text-muted-foreground">Restore deleted dishes and choice groups here.</p>
      </div>

      <Tabs defaultValue="dishes">
        <TabsList className="grid w-full grid-cols-2 md:w-[400px]">
          <TabsTrigger value="dishes">
            <Utensils className="mr-2 h-4 w-4" />
            Dishes ({deletedDishes?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="groups">
            <Trash className="mr-2 h-4 w-4" />
            Choice Groups ({deletedChoiceGroups?.length ?? 0})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="dishes">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dish Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Deleted</TableHead>
                    <TableHead className="text-right">Action</TableHead>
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
                            <Badge variant="outline">{item.category}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {item.deletedAt ? formatDistanceToNow(new Date(item.deletedAt), { addSuffix: true }) : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" onClick={() => handleRestoreItem(item)} disabled={isPending}>
                            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
                            Restore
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
                    <TableHead>Group Name</TableHead>
                    <TableHead>Options</TableHead>
                    <TableHead>Deleted</TableHead>
                    <TableHead className="text-right">Action</TableHead>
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
                        <TableCell className="text-right">
                          <Button size="sm" onClick={() => handleRestoreGroup(group)} disabled={isPending}>
                             {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
                            Restore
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
    </div>
  );
}
