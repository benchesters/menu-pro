'use client';

import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Trash2, GripVertical, Pencil } from 'lucide-react';

interface MenuItemCardProps {
  item: MenuItem;
}

export function MenuItemCard({ item }: MenuItemCardProps) {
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
                <p className="text-sm text-muted-foreground">คำอธิบายภาษาไทย</p>
            </div>
        </div>
        <div className="flex items-center gap-6 ml-4">
             <div className="font-semibold text-lg whitespace-nowrap w-24 text-right">
                ฿{item.price.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
             </div>
             <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                </Button>
             </div>
        </div>
    </div>
  );
}
