
'use client';

import { useSearchParams } from 'next/navigation';
import type { Restaurant, MenuItem, ToppingGroup } from '@/lib/types';
import { MenuDashboard } from '@/components/menu/MenuDashboard';
import { ChoiceGroupsDashboard } from '@/components/choice-groups/ChoiceGroupsDashboard';
import { TrashDashboard } from '@/components/trash/TrashDashboard';
import { TranslationsDashboard } from '@/components/translations/TranslationsDashboard';
import { SettingsDashboard } from '@/components/settings/SettingsDashboard';
import { translations } from '@/lib/i18n';

interface DeletedData {
  deletedDishes: MenuItem[];
  deletedChoiceGroups: ToppingGroup[];
}

interface MasterDashboardProps {
  initialView: string;
  restaurantData: Restaurant;
  deletedData: DeletedData;
}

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
