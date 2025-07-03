
'use client';

import { Button } from '@/components/ui/button';
import { MenuItem } from '@/lib/types';
import Image from 'next/image';
import { Plus, Minus, Trash2 } from 'lucide-react';
import { foodHasOptions } from '@/lib/storefront-utils';
import { cn } from '@/lib/utils';

interface StorefrontItemProps {
  item: MenuItem;
  onOpenModal: (item: MenuItem) => void;
  onAddItemDirectly: (item: MenuItem) => void;
  adjustQuantity: (uniqueId: string, change: number) => void;
  quantity: number;
  simpleItemUniqueId?: string;
}

export function StorefrontItem({ item, onOpenModal, onAddItemDirectly, adjustQuantity, quantity, simpleItemUniqueId }: StorefrontItemProps) {
  const hasOptions = foodHasOptions(item);

  const handleContainerClick = () => {
    // A simple item doesn't need a modal, but one with options does.
    if (hasOptions) {
      onOpenModal(item);
    }
  };

  const handleAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasOptions) {
      onOpenModal(item);
    } else {
      onAddItemDirectly(item);
    }
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddItemDirectly(item);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (simpleItemUniqueId) {
      adjustQuantity(simpleItemUniqueId, -1);
    }
  };

  const displayPrice = item.variations.length > 0
    ? `฿${item.variations[0].price.toFixed(2)}`
    : '';

  return (
    <div className="product-tile" onClick={handleContainerClick}>
      <div className="product-info">
        <h2 className="text-lg font-bold">{item.name}</h2>
        {item.description && <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>}
        <p className="price mt-2">
          {hasOptions ? 'from ' : ''}{displayPrice}
        </p>
      </div>
      <div className="relative flex-shrink-0">
        <Image
          src={item.imageUrl || `https://placehold.co/128x128.png`}
          alt={item.name}
          width={128}
          height={128}
          className="food-image"
          data-ai-hint="food meal"
        />
        {!hasOptions && quantity > 0 ? (
          <div className="absolute bottom-2 right-2 flex items-center h-9 bg-card border rounded-full shadow-lg p-0.5">
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={handleDecrement}>
              {quantity === 1 ? <Trash2 className="h-4 w-4 text-destructive" /> : <Minus className="h-4 w-4" />}
            </Button>
            <span className="font-bold text-sm w-6 text-center tabular-nums">{quantity}</span>
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={handleIncrement}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <Button
            size="icon"
            className={cn(
              "absolute bottom-2 right-2 h-9 w-9 rounded-full shadow-lg",
              quantity > 0
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-card text-card-foreground border border-input hover:bg-muted"
            )}
            onClick={handleAddClick}
          >
            {quantity > 0 ? <span className="font-bold">{quantity}</span> : <Plus className="h-5 w-5" />}
          </Button>
        )}
      </div>
    </div>
  );
}
