
'use client';

import { useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import dynamic from 'next/dynamic';
import { getRestaurantChoiceGroups, getDeletedData } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';

const MenuDashboard = dynamic(() => import('@/components/menu/MenuDashboard').then(mod => mod.MenuDashboard), {
  loading: () => <DashboardSkeleton />,
});
const ChoiceGroupsDashboard = dynamic(() => import('@/components/choice-groups/ChoiceGroupsDashboard').then(mod => mod.ChoiceGroupsDashboard), {
  loading: () => <DashboardSkeleton />,
});
const TrashDashboard = dynamic(() => import('@/components/trash/TrashDashboard').then(mod => mod.TrashDashboard), {
  loading: () => <DashboardSkeleton />,
});
const SettingsDashboard = dynamic(() => import('../settings/SettingsDashboard').then(mod => mod.SettingsDashboard), {
  loading: () => <DashboardSkeleton />,
});
const TranslationsDashboard = dynamic(() => import('../translations/TranslationsDashboard').then(mod => mod.TranslationsDashboard), {
  loading: () => <DashboardSkeleton />,
});

import { translations } from '@/lib/i18n';

interface ManagementDashboardProps {
  initialData: Restaurant;
}

export function ManagementDashboard({ initialData }: ManagementDashboardProps) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || 'menu';
  const { toast } = useToast();

  const [restaurantData, setRestaurantData] = useState<Restaurant>(initialData);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setRestaurantData(initialData);
  }, [initialData]);

  useEffect(() => {
    // This effect handles lazy-loading data when the view changes.
    const loadViewData = async () => {
      setIsLoading(true);
      try {
        const shouldLoadChoices = (view === 'menu' || view === 'choices') && !restaurantData.menu.toppings;
        const shouldLoadTrash = view === 'trash' && !(restaurantData.menu as any).deletedDishes;

        if (shouldLoadChoices) {
          const data = await getRestaurantChoiceGroups(restaurantData.id);
          if (data) setRestaurantData(prev => ({ ...prev, menu: { ...prev.menu, toppings: data.menu?.toppings || [] } }));
          else throw new Error('Failed to load choice groups.');
        } else if (shouldLoadTrash) {
          const data = await getDeletedData(restaurantData.id);
           if (data) {
             setRestaurantData(prev => ({
              ...prev,
              menu: {
                ...prev.menu,
                deletedDishes: data.deletedDishes,
                deletedChoiceGroups: data.deletedChoiceGroups,
              } as any
            }));
          } else {
            throw new Error();
          }
        }
      } catch (error) {
        toast({ variant: 'destructive', title: `Error loading data for ${view} view.` });
      } finally {
        setIsLoading(false);
      }
    };
    
    loadViewData();
  }, [view, restaurantData.id, restaurantData.menu, toast]);

  const renderContent = () => {
    if (isLoading) {
      return <DashboardSkeleton />;
    }
    
    switch (view) {
      case 'menu':
        return <MenuDashboard key={restaurantData.id} restaurantData={restaurantData} />;
      case 'choices':
        return <ChoiceGroupsDashboard restaurantData={restaurantData} />;
      case 'trash':
        const menuWithDeleted = restaurantData.menu as any;
        return <TrashDashboard
                  restaurantId={restaurantData.id}
                  deletedDishes={menuWithDeleted.deletedDishes}
                  deletedChoiceGroups={menuWithDeleted.deletedChoiceGroups}
                  isLoading={false}
                />;
       case 'translations':
        return <TranslationsDashboard 
                  initialTranslations={JSON.parse(JSON.stringify(translations))}
                  restaurantData={restaurantData}
                />;
      case 'settings':
        return <SettingsDashboard restaurantData={restaurantData} />;
      default:
        return <MenuDashboard key={restaurantData.id} restaurantData={restaurantData} />;
    }
  };

  return <>{renderContent()}</>;
}

const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-4 w-1/2" />
    </div>
    <div className="border rounded-lg bg-white">
       <div className="p-4 border-b">
        <Skeleton className="h-10 w-full" />
       </div>
       <div className="p-4 space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
       </div>
    </div>
  </div>
);
