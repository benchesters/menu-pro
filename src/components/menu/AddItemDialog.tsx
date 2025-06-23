
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ItemEditorDrawer } from './ItemEditorDrawer';
import { Plus } from 'lucide-react';
import type { ToppingGroup } from '@/lib/types';

export function AddItemDialog({ restaurantId, categories, allChoiceGroups }: { restaurantId: number, categories: {id: string, name: string}[], allChoiceGroups: ToppingGroup[] }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        ADD NEW
      </Button>
      <ItemEditorDrawer 
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        restaurantId={restaurantId}
        categories={categories}
        allChoiceGroups={allChoiceGroups}
      />
    </>
  );
}
