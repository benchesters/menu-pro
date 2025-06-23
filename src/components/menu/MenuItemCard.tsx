'use client';

import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { GripVertical } from 'lucide-react';
import { useTransition } from 'react';
import { deleteItemAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { Trash2 } from 'lucide-react';

interface MenuItemCardProps {
  item: MenuItem;
}

export function MenuItemCard({ item }: MenuItemCardProps) {
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();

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
    <div className="flex items-center p-4 hover:bg-muted/50 transition-colors group">
        <div className="flex items-center gap-4 flex-1">
            <GripVertical className="h-5 w-5 text-muted-foreground cursor-move" />
            <Image
                src={item.imageUrl || 'https://placehold.co/100x100.png'}
                alt={item.name}
                width={50}
                height={50}
                className="rounded-md object-cover w-[50px] h-[50px]"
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
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={handleDelete} disabled={isPending}>
                    <Trash2 className="h-4 w-4" />
                </Button>
             </div>
        </div>
    </div>
  );
}
