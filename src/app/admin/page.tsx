
import { getOnboardedClients } from '@/lib/data';
import { AddClientDialog } from '@/components/admin/AddClientDialog';
import { ExportClientsDialog } from '@/components/admin/ExportClientsDialog';
import { ImportClientsDialog } from '@/components/admin/ImportClientsDialog';
import { AdminTable } from '@/components/admin/AdminTable';
import { requireAdminAccess } from '@/lib/auth-guard';

// Define a type for the client data for this page
export type Client = {
    id: number;
    restaurant_name: string;
    clientDetails: {
        isLive: boolean;
        isApproved?: boolean;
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
  await requireAdminAccess(); // SECURITY: Block customers from admin access
  const clients: Client[] = await getOnboardedClients();

  return (
    <div className="p-4 wide:p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage your restaurant clients and platform settings here.</p>
        </div>
        <div className="flex items-center gap-2">
          <ImportClientsDialog />
          <ExportClientsDialog clients={clients} />
          <AddClientDialog />
        </div>
      </div>
      <AdminTable initialClients={clients} />
    </div>
  );
}
