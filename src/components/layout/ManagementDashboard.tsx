
'use client';

import { useSearchParams } from 'next/navigation';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { TrashDashboard } from '@/components/trash/TrashDashboard';

interface ManagementDashboardProps {
  restaurantData: Restaurant;
  deletedData: {
    deletedDishes: MenuItem[];
    deletedChoiceGroups: ToppingGroup[];
  };
}

export function ManagementDashboard({ restaurantData, deletedData }: ManagementDashboardProps) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || 'menu';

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
          deletedDishes={deletedData.deletedDishes}
          deletedChoiceGroups={deletedData.deletedChoiceGroups}
        />
      </div>
    </>
  );
}
