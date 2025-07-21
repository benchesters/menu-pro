
'use client';

import { useState, useMemo, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Client } from '@/app/admin/page';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AdminClientRow } from '@/components/admin/AdminClientRow';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ArrowUpDown, Trash2, Loader2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { BulkActionToolbar } from '@/components/menu/BulkActionToolbar';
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
import { buttonVariants } from '../ui/button';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { deonboardClientsAction, bulkRestoreClientsAction } from '@/lib/actions/client.actions';
import _merge from 'lodash/merge';
import { BulkEditClientsDialog } from './BulkEditClientsDialog';


type SortableKeys = 'id' | 'restaurant_name' | 'clientDetails.contactName';

export function AdminTable({ initialClients }: { initialClients: Client[] }) {
    const [clients, setClients] = useState<Client[]>(initialClients);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: SortableKeys; direction: 'ascending' | 'descending' } | null>({ key: 'id', direction: 'ascending' });
    const [selectedClients, setSelectedClients] = useState<number[]>([]);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [isBulkEditDialogOpen, setIsBulkEditDialogOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();
    const { setUndoAction } = useUndo();
    const router = useRouter();

    useEffect(() => {
        setClients(initialClients);
    }, [initialClients]);

    const handleClientUpdate = (clientId: number, updatedData: Partial<Client['clientDetails']>) => {
        setClients(currentClients =>
            currentClients.map(client => {
                if (client.id === clientId) {
                    const newClientDetails = _merge({}, client.clientDetails, updatedData);
                    return { ...client, clientDetails: newClientDetails };
                }
                return client;
            })
        );
    };

    const filteredClients = useMemo(() => {
        let searchableClients = [...clients];
        if (!searchQuery) return searchableClients;
        
        const lowerCaseQuery = searchQuery.toLowerCase();
        return searchableClients.filter(client =>
            String(client.id).includes(lowerCaseQuery) ||
            client.restaurant_name.toLowerCase().includes(lowerCaseQuery) ||
            client.clientDetails.contactName.toLowerCase().includes(lowerCaseQuery) ||
            client.clientDetails.contactEmail.toLowerCase().includes(lowerCaseQuery)
        );
    }, [clients, searchQuery]);

    const sortedClients = useMemo(() => {
        let sortableItems = [...filteredClients];
        
        // Always bring unapproved clients to the top
        sortableItems.sort((a, b) => {
            const aIsApproved = a.clientDetails.isApproved ?? true;
            const bIsApproved = b.clientDetails.isApproved ?? true;
            if (aIsApproved && !bIsApproved) return 1;
            if (!aIsApproved && bIsApproved) return -1;
            return 0;
        });

        if (sortConfig !== null) {
            sortableItems.sort((a, b) => {
                // Keep unapproved at the top after sorting
                const aIsApproved = a.clientDetails.isApproved ?? true;
                const bIsApproved = b.clientDetails.isApproved ?? true;
                if (!aIsApproved && bIsApproved) return -1;
                if (aIsApproved && !bIsApproved) return 1;

                let aValue: any;
                let bValue: any;

                if (sortConfig.key.includes('.')) {
                    const keys = sortConfig.key.split('.');
                    aValue = keys.reduce((o, k) => (o as any)?.[k], a);
                    bValue = keys.reduce((o, k) => (o as any)?.[k], b);
                } else {
                    aValue = a[sortConfig.key as keyof Client];
                    bValue = b[sortConfig.key as keyof Client];
                }

                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return sortableItems;
    }, [filteredClients, sortConfig]);

    const requestSort = (key: SortableKeys) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    const getSortIcon = (key: SortableKeys) => {
        if (!sortConfig || sortConfig.key !== key) {
            return <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />;
        }
        // Simplified icon, can be enhanced with ArrowUp/ArrowDown later
        return <ArrowUpDown className="ml-2 h-4 w-4 text-primary" />;
    };

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedClients(sortedClients.map(c => c.id));
        } else {
            setSelectedClients([]);
        }
    };

    const handleSelectClient = (clientId: number, checked: boolean) => {
        setSelectedClients(prev =>
            checked ? [...prev, clientId] : prev.filter(id => id !== clientId)
        );
    };

    const handleBulkDelete = () => {
        if (selectedClients.length === 0) return;

        startTransition(async () => {
            const clientsToDeonboard = [...selectedClients];
            
            setClients(prev => prev.filter(c => !clientsToDeonboard.includes(c.id)));
            setSelectedClients([]);
            setIsConfirmingDelete(false);

            const result = await deonboardClientsAction(clientsToDeonboard);
            
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
                router.refresh(); 
            } else if (result.success && result.deonboardedClients) {
                toast({ title: 'Clients De-onboarded', description: `${result.count} client(s) have been de-onboarded.` });
                setUndoAction({
                    description: `De-onboarded ${clientsToDeonboard.length} client(s).`,
                    execute: async () => {
                        await bulkRestoreClientsAction(result.deonboardedClients!);
                        router.refresh();
                    }
                });
                router.refresh();
            }
        });
    };

    return (
        <>
            <div className="mb-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search clients by name, email, or ID..."
                        className="pl-9"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>
            <div className="border rounded-lg bg-white">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[50px]">
                                <Checkbox
                                    checked={sortedClients.length > 0 && selectedClients.length === sortedClients.length}
                                    onCheckedChange={handleSelectAll}
                                    aria-label="Select all clients"
                                />
                            </TableHead>
                            <TableHead className="w-[120px]">
                                <Button variant="ghost" onClick={() => requestSort('id')}>
                                    ID
                                    {getSortIcon('id')}
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('restaurant_name')}>
                                    Restaurant
                                    {getSortIcon('restaurant_name')}
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('clientDetails.contactName')}>
                                    Contact
                                    {getSortIcon('clientDetails.contactName')}
                                </Button>
                            </TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Approval</TableHead>
                            <TableHead>Subscription</TableHead>
                            <TableHead className="text-right w-10"> </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedClients.length > 0 ? sortedClients.map(client => (
                            <AdminClientRow
                                key={client.id}
                                client={client}
                                isSelected={selectedClients.includes(client.id)}
                                onSelectionChange={handleSelectClient}
                                onClientUpdate={handleClientUpdate}
                            />
                        )) : (
                            <TableRow>
                                <TableCell colSpan={8} className="h-24 text-center">
                                    No clients found.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            <BulkActionToolbar
                selectedCount={selectedClients.length}
                onDelete={() => setIsConfirmingDelete(true)}
                onClear={() => setSelectedClients([])}
                onEdit={() => setIsBulkEditDialogOpen(true)}
            />
            <AlertDialog open={isConfirmingDelete} onOpenChange={setIsConfirmingDelete}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                           This will de-onboard {selectedClients.length} client(s). This action can be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleBulkDelete} 
                            disabled={isPending} 
                            className={buttonVariants({ variant: 'destructive' })}
                        >
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            De-onboard
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <BulkEditClientsDialog
                isOpen={isBulkEditDialogOpen}
                onOpenChange={setIsBulkEditDialogOpen}
                selectedClientIds={selectedClients}
            />
        </>
    );
}
