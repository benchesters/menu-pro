'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import { translations } from '@/lib/i18n';
import { Skeleton } from '@/components/ui/skeleton';

// Dynamic imports for code splitting
const MenuDashboard = dynamic(() => import('@/components/menu/MenuDashboard').then(mod => mod.MenuDashboard), {
  loading: () => <DashboardSkeleton />,
});
const ChoiceGroupsDashboard = dynamic(() => import('@/components/choice-groups/ChoiceGroupsDashboard').then(mod => mod.ChoiceGroupsDashboard), {
  loading: () => <DashboardSkeleton />,
});
const TrashDashboard = dynamic(() => import('@/components/trash/TrashDashboard').then(mod => mod.TrashDashboard), {
  loading: () => <DashboardSkeleton />,
});
const TranslationsDashboard = dynamic(() => import('@/components/translations/TranslationsDashboard').then(mod => mod.TranslationsDashboard), {
  loading: () => <DashboardSkeleton />,
});
const SettingsDashboard = dynamic(() => import('@/components/settings/SettingsDashboard').then(mod => mod.SettingsDashboard), {
  loading: () => <DashboardSkeleton />,
});

interface DeletedData {
  deletedDishes: MenuItem[];
  deletedChoiceGroups: ToppingGroup[];
}

interface MasterDashboardProps {
  initialView: string;
  restaurantData: Restaurant;
  deletedData: DeletedData;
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


export function MasterDashboard({ initialView, restaurantData, deletedData }: MasterDashboardProps) {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || initialView;
  
  const renderContent = () => {
    switch (view) {
      case 'menu':
        return <MenuDashboard restaurantData={restaurantData} />;
      case 'choices':
        return <ChoiceGroupsDashboard restaurantData={restaurantData} />;
      case 'translations':
        return <TranslationsDashboard 
                  initialTranslations={JSON.parse(JSON.stringify(translations))}
                  restaurantData={restaurantData}
                />;
      case 'trash':
        return (
          <TrashDashboard
            restaurantId={restaurantData.id}
            deletedDishes={deletedData.deletedDishes}
            deletedChoiceGroups={deletedData.deletedChoiceGroups}
            isLoading={false}
          />
        );
      case 'settings':
        return <SettingsDashboard restaurantData={restaurantData} />;
      default:
        return <MenuDashboard restaurantData={restaurantData} />;
    }
  };

  return <>{renderContent()}</>;
}
