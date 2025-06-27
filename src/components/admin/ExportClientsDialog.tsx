
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { unparse } from 'papaparse';
import { Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// Define a type for the client data for this component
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

interface ExportClientsDialogProps {
  clients: Client[];
}

export function ExportClientsDialog({ clients }: ExportClientsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  const handleExport = () => {
    if (clients.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No clients to export',
      });
      return;
    }
    
    const dataToExport = clients.map(client => ({
        restaurant_id: client.id,
        restaurant_name: client.restaurant_name,
        contact_name: client.clientDetails.contactName,
        contact_email: client.clientDetails.contactEmail,
        is_live: client.clientDetails.isLive,
        subscription_amount: client.clientDetails.subscription.amount,
        subscription_frequency: client.clientDetails.subscription.frequency,
        subscription_length_in_months: client.clientDetails.subscription.lengthInMonths,
    }));

    const csvString = unparse(dataToExport, {
      header: true,
    });
    
    const blob = new Blob([`\uFEFF${csvString}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `onboarded_clients_export.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Export Clients
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export Onboarded Clients</DialogTitle>
           <DialogDescription>
            Download a CSV file containing all currently onboarded clients.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <p>This will export {clients.length} client(s) to a CSV file.</p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
          <Button onClick={handleExport} disabled={clients.length === 0}>
            Export
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
