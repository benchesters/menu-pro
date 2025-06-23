
'use client';

import { useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { TrashDashboard } from '@/components/trash/TrashDashboard';
import { getDeletedDataAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';

interface DeletedData {
  deletedDishes: MenuItem[];
  deletedChoiceGroups: ToppingGroup[];
}

interface ManagementDashboardProps {
  restaurantData: Restaurant;
}

export function ManagementDashboard({ restaurantData }: ManagementDashboardProps) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || 'menu';
  const { toast } = useToast();

  const [deletedData, setDeletedData] = useState<DeletedData | null>(null);
  const [isLoadingTrash, setIsLoadingTrash] = useState(false);

  useEffect(() => {
    if (view === 'trash' && !deletedData && !isLoadingTrash) {
      setIsLoadingTrash(true);
      getDeletedDataAction(restaurantData.id)
        .then(data => {
          if (data) {
            setDeletedData(data);
          } else {
            toast({
              variant: 'destructive',
              title: 'Error loading trash',
              description: 'Could not retrieve deleted items.',
            });
          }
        })
        .catch(() => {
           toast({
              variant: 'destructive',
              title: 'Error loading trash',
              description: 'An unexpected error occurred.',
            });
        })
        .finally(() => {
          setIsLoadingTrash(false);
        });
    }
  }, [view, deletedData, isLoadingTrash, restaurantData.id, toast]);

  return (
    <>
      <div style={{ display: view === 'menu' ? 'block' : 'none' }}>
        <MenuDashboard restaurantData={restaurantData} />
      </div>
      <div style={{ display: view === 'choices' ? 'block' : 'none' }}>
        <ChoiceGroupsDashboard restaurantData={restaurantData} />
      </div>
      <div style={{ display: view === 'trash' ? 'block' : 'none' }}>
        <TrashDashboard
          restaurantId={restaurantData.id}
          deletedDishes={deletedData?.deletedDishes}
          deletedChoiceGroups={deletedData?.deletedChoiceGroups}
          isLoading={isLoadingTrash}
        />
      </div>
    </>
  );
}
