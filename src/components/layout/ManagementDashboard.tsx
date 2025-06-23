
'use client';

import { useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { TrashDashboard } from '@/components/trash/TrashDashboard';
import { getDeletedDataAction, getChoiceGroupsAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';

interface ManagementDashboardProps {
  initialData: Restaurant;
}

export function ManagementDashboard({ initialData }: ManagementDashboardProps) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || 'menu';
  const { toast } = useToast();

  const [restaurantData, setRestaurantData] = useState<Restaurant>(initialData);
  const [isLoadingChoices, setIsLoadingChoices] = useState(false);
  const [isLoadingTrash, setIsLoadingTrash] = useState(false);

  useEffect(() => {
    // Lazy load choice groups
    if (view === 'choices' && !restaurantData.menu.toppings && !isLoadingChoices) {
      setIsLoadingChoices(true);
      getChoiceGroupsAction(restaurantData.id)
        .then(data => {
          if (data) {
            setRestaurantData(prev => ({
              ...prev,
              menu: {
                ...prev.menu,
                toppings: data,
              }
            }));
          } else {
             toast({ variant: 'destructive', title: 'Error loading choice groups' });
          }
        })
        .catch(() => toast({ variant: 'destructive', title: 'Error loading choice groups' }))
        .finally(() => setIsLoadingChoices(false));
    }
    
    // Lazy load trash
    if (view === 'trash' && !(restaurantData.menu as any).deletedDishes && !isLoadingTrash) {
      setIsLoadingTrash(true);
      getDeletedDataAction(restaurantData.id)
        .then(data => {
          if (data) {
             setRestaurantData(prev => ({
              ...prev,
              menu: {
                ...prev.menu,
                // Add fetched data to state
                deletedDishes: data.deletedDishes,
                deletedChoiceGroups: data.deletedChoiceGroups,
              } as any
            }));
          } else {
            toast({ variant: 'destructive', title: 'Error loading trash' });
          }
        })
        .catch(() => toast({ variant: 'destructive', title: 'Error loading trash' }))
        .finally(() => setIsLoadingTrash(false));
    }
  }, [view, restaurantData, isLoadingChoices, isLoadingTrash, toast]);

  const renderContent = () => {
    switch (view) {
      case 'menu':
        return <MenuDashboard restaurantData={restaurantData} />;
      case 'choices':
        if (isLoadingChoices) return <DashboardSkeleton />;
        return <ChoiceGroupsDashboard restaurantData={restaurantData} />;
      case 'trash':
        if (isLoadingTrash) return <DashboardSkeleton />;
        const menuWithDeleted = restaurantData.menu as any;
        return <TrashDashboard
                  restaurantId={restaurantData.id}
                  deletedDishes={menuWithDeleted.deletedDishes}
                  deletedChoiceGroups={menuWithDeleted.deletedChoiceGroups}
                  isLoading={isLoadingTrash}
                />;
      default:
        return <MenuDashboard restaurantData={restaurantData} />;
    }
  };

  return <>{renderContent()}</>;
}

const DashboardSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-12 w-1/4" />
    <Skeleton className="h-64 w-full" />
  </div>
);
