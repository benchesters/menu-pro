import { getOnboardedClients } from '@/lib/data';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AddClientDialog } from '@/components/admin/AddClientDialog';
import { ExportClientsDialog } from '@/components/admin/ExportClientsDialog';
import { AdminClientRow } from '@/components/admin/AdminClientRow';

// Define a type for the client data for this page
export type Client = {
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
        <div className="flex items-center gap-2">
          <ExportClientsDialog clients={clients} />
          <AddClientDialog />
        </div>
      </div>
      <div className="border rounded-lg bg-white">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="w-[120px]">ID</TableHead>
                    <TableHead>Restaurant</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Subscription</TableHead>
                    <TableHead className="text-right w-10"> </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {clients.length > 0 ? clients.map(client => (
                    <AdminClientRow key={client.id} client={client} />
                )) : (
                    <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center">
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
