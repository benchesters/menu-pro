
'use client';

import { Button } from '@/components/ui/button';
import { MenuItem } from '@/lib/types';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import { getLowestPrice } from '@/lib/storefront-utils';

interface StorefrontItemProps {
  item: MenuItem;
  onOpenModal: (item: MenuItem) => void;
}

export function StorefrontItem({ item, onOpenModal }: StorefrontItemProps) {
  const lowestPrice = getLowestPrice(item.variations);

  return (
    <div className="product-tile" onClick={() => onOpenModal(item)}>
      <div className="product-info flex-1 pr-4">
        <h2>{item.name}</h2>
        <p className="line-clamp-2">{item.description}</p>
        <p className="price mt-2">from ฿{lowestPrice.toFixed(2)}</p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <Image
          src={item.imageUrl || `https://placehold.co/112x112.png`}
          alt={item.name}
          width={112}
          height={112}
          className="food-image"
          data-ai-hint="food meal"
        />
        <Button 
          variant="outline" 
          size="icon" 
          className="h-10 w-10 rounded-full"
          onClick={(e) => {
            e.stopPropagation();
            onOpenModal(item);
          }}
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
