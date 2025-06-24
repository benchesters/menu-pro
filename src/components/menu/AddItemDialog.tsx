
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ItemEditorDrawer } from './ItemEditorDrawer';
import { Plus } from 'lucide-react';
import type { ToppingGroup } from '@/lib/types';
import { useTranslations } from '@/hooks/use-translations';

export function AddItemDialog({ restaurantId, sections, allChoiceGroups }: { restaurantId: number, sections: {id: string, name: string}[], allChoiceGroups: ToppingGroup[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useTranslations();

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        {t('ADD_NEW')}
      </Button>
      <ItemEditorDrawer 
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        restaurantId={restaurantId}
        sections={sections}
        allChoiceGroups={allChoiceGroups}
      />
    </>
  );
}
