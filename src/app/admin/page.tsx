import { getOnboardedClients } from '@/lib/data';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';

// Define a type for the client data for this page
type Client = {
    id: number;
    restaurant_name: string;
    clientDetails: {
        isLive: boolean;
        contactName: string;
        contactEmail: string;
        subscription: {
            amount: number;
            frequency: 'monthly' | 'annual';
            lengthInMonths: number;
        };
    };
}

export default async function AdminPage() {
  const clients: Client[] = await getOnboardedClients();

  return (
    <div className="p-4 wide:p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage your restaurant clients and platform settings here.</p>
        </div>
        <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            Add New Client
        </Button>
      </div>
      <div className="border rounded-lg bg-white">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Restaurant</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Subscription</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {clients.length > 0 ? clients.map(client => (
                    <TableRow key={client.id}>
                        <TableCell className="font-medium">{client.restaurant_name}</TableCell>
                        <TableCell>
                            <div>{client.clientDetails.contactName}</div>
                            <div className="text-sm text-muted-foreground">{client.clientDetails.contactEmail}</div>
                        </TableCell>
                        <TableCell>
                            <Badge variant={client.clientDetails.isLive ? 'success' : 'secondary'}>
                                {client.clientDetails.isLive ? 'Live' : 'Not Live'}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            <div>฿{client.clientDetails.subscription.amount.toLocaleString()} / {client.clientDetails.subscription.frequency}</div>
                            <div className="text-sm text-muted-foreground">{client.clientDetails.subscription.lengthInMonths} months</div>
                        </TableCell>
                        <TableCell className="text-right">
                            <Button variant="ghost" size="sm">Edit</Button>
                        </TableCell>
                    </TableRow>
                )) : (
                    <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center">
                            No clients onboarded yet. Click "Add New Client" to get started.
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
      </div>
    </div>
  );
}
