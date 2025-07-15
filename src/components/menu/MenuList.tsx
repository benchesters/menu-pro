
'use client';

import { useState, useEffect, useTransition, memo } from 'react';
import type { MenuItem, MenuCategory, ToppingGroup } from '@/lib/types';
import { MenuItemCard } from './MenuItemCard';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { updateMenuOrderAction } from '@/lib/actions/item.actions';
import type { Language } from '@/hooks/use-language';

interface MenuListProps {
  items: MenuItem[];
  restaurantId: number;
  sections: MenuCategory[];
  language: Language;
  allChoiceGroups: ToppingGroup[];
  selectedItemIds: string[];
  onSelectionChange: (itemId: string, options: { shiftKey: boolean }) => void;
  showSectionTag?: boolean;
  showChoiceGroupTags?: boolean;
  showImages?: boolean;
}

export const MenuList = memo(({ items, restaurantId, sections, language, allChoiceGroups, selectedItemIds, onSelectionChange, showSectionTag = false, showChoiceGroupTags = true, showImages = true }: MenuListProps) => {
  const [activeItems, setActiveItems] = useState(items);
  const [, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();

  useEffect(() => {
    setActiveItems(items);
  }, [items]);

  const sensors = useSensors(
    useSensor(PointerSensor)
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldOrderedIds = activeItems.map(item => item.id);
      const oldIndex = activeItems.findIndex((item) => item.id === active.id);
      const newIndex = activeItems.findIndex((item) => item.id === over.id);
      
      const reorderedItems = arrayMove(activeItems, oldIndex, newIndex);
      setActiveItems(reorderedItems);

      const restaurantId = reorderedItems[0]?.restaurantId;
      const section = reorderedItems[0]?.sectionId;
      const orderedIds = reorderedItems.map(item => item.id);

      if (restaurantId && section && orderedIds.length > 0) {
        startTransition(async () => {
          const result = await updateMenuOrderAction(restaurantId, section, orderedIds);
          if (result?.error) {
            toast({
              variant: 'destructive',
              title: 'Error updating order',
              description: result.error,
            });
            setActiveItems(items);
          } else {
             setUndoAction({
                description: `Reordered items in ${section}`,
                execute: async () => {
                    await updateMenuOrderAction(restaurantId, section, oldOrderedIds);
                }
             });
          }
        });
      }
    }
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <p>No items in this section.</p>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={activeItems} strategy={verticalListSortingStrategy}>
        <div className="divide-y">
          {activeItems.map((item) => (
            <MenuItemCard 
              key={item.id} 
              item={item} 
              restaurantId={restaurantId} 
              sections={sections} 
              language={language}
              allChoiceGroups={allChoiceGroups}
              isSelected={selectedItemIds.includes(item.id)}
              onSelectionChange={onSelectionChange}
              showSectionTag={showSectionTag}
              showChoiceGroupTags={showChoiceGroupTags}
              showImages={showImages}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
});

MenuList.displayName = 'MenuList';
