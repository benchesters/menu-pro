'use client';

import { useState, useEffect, useTransition } from 'react';
import type { MenuItem, MenuCategory } from '@/lib/types';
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
import { updateMenuOrderAction } from '@/lib/actions';

interface MenuListProps {
  items: MenuItem[];
  restaurantId: number;
  categories: MenuCategory[];
}

export function MenuList({ items, restaurantId, categories }: MenuListProps) {
  const [activeItems, setActiveItems] = useState(items);
  const [, startTransition] = useTransition();
  const { toast } = useToast();

  useEffect(() => {
    setActiveItems(items);
  }, [items]);

  const sensors = useSensors(
    useSensor(PointerSensor)
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = activeItems.findIndex((item) => item.id === active.id);
      const newIndex = activeItems.findIndex((item) => item.id === over.id);
      
      const reorderedItems = arrayMove(activeItems, oldIndex, newIndex);
      setActiveItems(reorderedItems);

      const restaurantId = reorderedItems[0]?.restaurantId;
      const section = reorderedItems[0]?.category;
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
             toast({
              title: 'Order updated!',
              description: `The new order for ${section} has been saved.`,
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
            <MenuItemCard key={item.id} item={item} restaurantId={restaurantId} categories={categories} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
