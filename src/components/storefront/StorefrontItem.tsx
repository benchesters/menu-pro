'use client';

import { Button } from '@/components/ui/button';
import { MenuItem } from '@/lib/types';
import Image from 'next/image';
import { Plus } from 'lucide-react';
import { getLowestPrice, foodHasOptions } from '@/lib/storefront-utils';
import { cn } from '@/lib/utils';

interface StorefrontItemProps {
  item: MenuItem;
  onOpenModal: (item: MenuItem) => void;
  onAddItemDirectly: (item: MenuItem) => void;
  quantity: number;
}

export function StorefrontItem({ item, onOpenModal, onAddItemDirectly, quantity }: StorefrontItemProps) {
  const lowestPrice = getLowestPrice(item.variations);
  const hasOptions = foodHasOptions(item);

  const handleButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (quantity > 0 || hasOptions) {
      onOpenModal(item);
    } else {
      onAddItemDirectly(item);
    }
  };

  return (
    <div className="product-tile" onClick={() => onOpenModal(item)}>
      <div className="product-info flex-1 pr-4">
        <h2>{item.name}</h2>
        {item.description && <p className="line-clamp-2">{item.description}</p>}
        <p className="price mt-2">
            {hasOptions ? 'from ' : ''}฿{lowestPrice.toFixed(2)}
        </p>
      </div>
      <div className="relative flex-shrink-0">
        <Image
          src={item.imageUrl || `https://placehold.co/112x112.png`}
          alt={item.name}
          width={112}
          height={112}
          className="food-image"
          data-ai-hint="food meal"
        />
        <Button 
          size="icon" 
          className={cn(
            "absolute -bottom-2 -right-2 h-10 w-10 rounded-full shadow-lg",
            quantity > 0 
              ? "bg-primary text-primary-foreground hover:bg-primary/90" 
              : "bg-card text-card-foreground border border-input hover:bg-muted"
          )}
          onClick={handleButtonClick}
        >
          {quantity > 0 ? <span className="font-bold text-lg">{quantity}</span> : <Plus className="h-5 w-5" />}
        </Button>
      </div>
    </div>
  );
}
