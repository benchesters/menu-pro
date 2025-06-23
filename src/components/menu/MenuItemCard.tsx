'use client';

import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { GripVertical, Trash2 } from 'lucide-react';
import { useTransition } from 'react';
import { deleteItemAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';

interface MenuItemCardProps {
  item: MenuItem;
}

export function MenuItemCard({ item }: MenuItemCardProps) {
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();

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

    const handleDelete = () => {
        if (confirm(`Are you sure you want to delete "${item.name}"?`)) {
            startTransition(async () => {
                const result = await deleteItemAction(item.restaurantId, item.categoryId, item.id);
                 if (result?.error) {
                    toast({
                        variant: 'destructive',
                        title: 'Error deleting item',
                        description: result.error,
                    });
                } else {
                    toast({
                        title: 'Item deleted',
                        description: `"${item.name}" has been removed from the menu.`,
                    });
                }
            });
        }
    }

  return (
    <div 
        ref={setNodeRef}
        style={style}
        className={cn("flex items-center p-4 hover:bg-muted/50 transition-colors group", isDragging && "opacity-50 z-50 shadow-lg")}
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
             <div className="font-semibold text-lg whitespace-nowrap w-24 text-right">
                ฿{item.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
             </div>
             <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity" onClick={handleDelete} disabled={isPending}>
                    <Trash2 className="h-4 w-4" />
                </Button>
             </div>
        </div>
    </div>
  );
}
