'use client';

import Image from 'next/image';
import type { MenuItem, MenuCategory } from '@/lib/types';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { EditItemDrawer } from './EditItemDrawer';

interface MenuItemCardProps {
  item: MenuItem;
  restaurantId: number;
  categories: MenuCategory[];
}

export function MenuItemCard({ item, restaurantId, categories }: MenuItemCardProps) {
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: item.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

  return (
    <>
        <div 
            ref={setNodeRef}
            style={style}
            className={cn(
                "flex items-center p-4 hover:bg-muted/50 transition-colors group cursor-pointer", 
                isDragging && "opacity-50 z-50 shadow-lg"
            )}
            onClick={() => setIsDrawerOpen(true)}
        >
            <div className="flex items-center gap-4 flex-1">
                <button {...attributes} {...listeners} className="cursor-move p-2 -m-2">
                    <GripVertical className="h-5 w-5 text-muted-foreground" />
                </button>
                <Image
                    src={item.imageUrl || 'https://placehold.co/100x100.png'}
                    alt={item.name}
                    width={80}
                    height={80}
                    className="rounded-md object-cover w-[80px] h-[80px]"
                    data-ai-hint="food meal"
                />
                <div className="flex-1">
                    <h4 className="font-semibold">{item.name}</h4>
                    <p className="text-sm text-muted-foreground line-clamp-1">{item.description}</p>
                    <p className="text-sm text-muted-foreground">{item.description_th}</p>
                </div>
            </div>
            <div className="flex items-center gap-6 ml-4">
                <div className="font-price font-semibold text-lg whitespace-nowrap w-24 text-right">
                    ฿{item.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
            </div>
        </div>
        <EditItemDrawer
            item={item}
            restaurantId={restaurantId}
            categories={categories.map(c => ({id: c.id, name: c.name}))}
            isOpen={isDrawerOpen}
            onOpenChange={setIsDrawerOpen}
        />
    </>
  );
}
