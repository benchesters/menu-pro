
'use client';

import { useTransition } from 'react';
import type { Client } from '@/app/admin/page';
import { TableCell, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Loader2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { EditableField } from '@/components/menu/EditableField';
import { updateClientDetailsAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { Checkbox } from '@/components/ui/checkbox';
import _merge from 'lodash/merge';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface AdminClientRowProps {
    client: Client;
    isSelected: boolean;
    onSelectionChange: (clientId: number, checked: boolean) => void;
    onClientUpdate: (clientId: number, updatedData: Partial<Client['clientDetails']>) => void;
}

export function AdminClientRow({ client, isSelected, onSelectionChange, onClientUpdate }: AdminClientRowProps) {
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();

    const handleFieldSave = (field: string, value: any) => {
        const data: any = {};
        const fieldParts = field.split('.');

        if (fieldParts.length > 1) {
            let current = data;
            for (let i = 0; i < fieldParts.length - 1; i++) {
                current[fieldParts[i]] = current[fieldParts[i]] || {};
                current = current[fieldParts[i]];
            }
            current[fieldParts[fieldParts.length - 1]] = value;
        } else {
            data[field] = value;
        }
        
        // Optimistic UI update
        onClientUpdate(client.id, data);

        // Server action
        startTransition(async () => {
            const result = await updateClientDetailsAction(client.id, data);
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
                // Note: Consider reverting the optimistic update here if needed.
            } else {
                if (field === 'isApproved') {
                    toast({ title: 'Approval Status Updated' });
                }
            }
        });
    };
    
    const isApproved = client.clientDetails.isApproved ?? true; // Default old clients to approved

    return (
        <TableRow 
            key={client.id} 
            data-state={isSelected ? 'selected' : 'unselected'}
            data-approved={isApproved}
            className="data-[approved=false]:bg-yellow-100/50 hover:data-[approved=false]:bg-yellow-100/70"
        >
            <TableCell>
                <Checkbox
                    checked={isSelected}
                    onCheckedChange={(checked) => onSelectionChange(client.id, !!checked)}
                    aria-label={`Select client ${client.restaurant_name}`}
                />
            </TableCell>
            <TableCell className="font-mono text-sm">{client.id}</TableCell>
            <TableCell className="font-medium">
                <Link
                    href={`/${client.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-primary hover:underline underline-offset-4"
                >
                    {client.restaurant_name}
                    <ExternalLink className="h-3 w-3" />
                </Link>
            </TableCell>
            <TableCell>
                <EditableField
                    initialValue={client.clientDetails.contactName}
                    onSave={(value) => handleFieldSave('contactName', value as string)}
                    label="Contact Name"
                    textClassName="font-medium"
                />
                <EditableField
                    initialValue={client.clientDetails.contactEmail}
                    onSave={(value) => handleFieldSave('contactEmail', value as string)}
                    label="Contact Email"
                    textClassName="text-sm text-muted-foreground"
                />
            </TableCell>
            <TableCell>
                <div className="flex items-center gap-2">
                    <Switch
                        checked={client.clientDetails.isLive}
                        onCheckedChange={(checked) => handleFieldSave('isLive', checked)}
                        disabled={isPending}
                        id={`isLive-${client.id}`}
                    />
                    <label htmlFor={`isLive-${client.id}`} className="cursor-pointer">
                        <Badge variant={client.clientDetails.isLive ? 'success' : 'secondary'}>
                            {client.clientDetails.isLive ? 'Live' : 'Not Live'}
                        </Badge>
                    </label>
                </div>
            </TableCell>
            <TableCell>
                <div className="flex items-center gap-2">
                    <Switch
                        checked={isApproved}
                        onCheckedChange={(checked) => handleFieldSave('isApproved', checked)}
                        disabled={isPending}
                        id={`isApproved-${client.id}`}
                    />
                    <label htmlFor={`isApproved-${client.id}`} className="cursor-pointer">
                        <Badge variant={isApproved ? 'success' : 'secondary'}>
                            {isApproved ? 'Approved' : 'Pending'}
                        </Badge>
                    </label>
                </div>
            </TableCell>
            <TableCell>
                 <EditableField
                    initialValue={client.clientDetails.subscription?.amount ?? 0}
                    onSave={(value) => handleFieldSave('subscription.amount', value as number)}
                    label="Subscription Amount"
                    inputType="number"
                    isCurrency={true}
                    textClassName="text-right"
                />
                <div className="text-sm text-muted-foreground text-right">{client.clientDetails.subscription?.frequency ?? 'N/A'} / {client.clientDetails.subscription?.lengthInMonths ?? 'N/A'} mo</div>
            </TableCell>
            <TableCell className="text-right w-10">
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            </TableCell>
        </TableRow>
    );
}
