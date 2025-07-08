
'use client';

import { Button } from '@/components/ui/button';
import { MenuItem } from '@/lib/types';
import Image from 'next/image';
import { Plus, Minus } from 'lucide-react';
import { foodHasOptions } from '@/lib/storefront-utils';
import { cn } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '@/hooks/use-language';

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
  const [showStepper, setShowStepper] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wasQuantityRef = useRef(quantity);
  const { language } = useLanguage();

  const startTimer = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setShowStepper(false), 2000);
  };

  const handleMouseEnter = () => {
    if (quantity > 0 && !hasOptions) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setShowStepper(true);
    }
  };

  const handleMouseLeave = () => {
    if (quantity > 0 && !hasOptions) {
      startTimer();
    }
  };

  useEffect(() => {
    if (!hasOptions) {
      if (quantity > 0 && wasQuantityRef.current === 0) {
        setShowStepper(true);
        startTimer();
      }
      if (quantity === 0) {
        setShowStepper(false);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      }
    }
    wasQuantityRef.current = quantity;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantity, hasOptions]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleContainerClick = () => {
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
    setShowStepper(true);
    startTimer();
    onAddItemDirectly(item);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowStepper(true);
    startTimer();
    if (simpleItemUniqueId) {
      adjustQuantity(simpleItemUniqueId, -1);
    }
  };

  const displayPrice = item.variations.length > 0
    ? `฿${item.variations[0].price.toFixed(2)}`
    : '';

  const displayName = language === 'th' && item.name_th ? item.name_th : item.name;
  const displayDescription = language === 'th' && item.description_th ? item.description_th : item.description;

  return (
    <div className="product-tile" onClick={handleContainerClick} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <div className="product-info">
        <h2 className="text-lg font-bold">{displayName}</h2>
        {displayDescription && <p className="text-sm text-muted-foreground line-clamp-2">{displayDescription}</p>}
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
        <div className="absolute bottom-2 right-2">
            {hasOptions ? (
                 <Button
                    size="icon"
                    className={cn(
                        "h-9 w-9 rounded-full shadow-lg",
                        quantity > 0
                            ? "bg-primary text-primary-foreground hover:bg-primary/90"
                            : "bg-card text-card-foreground border border-input hover:bg-muted"
                    )}
                    onClick={handleAddClick}
                >
                    {quantity > 0 ? <span className="font-bold">{quantity}</span> : <Plus className="h-5 w-5" />}
                </Button>
            ) : (
                <>
                    {quantity === 0 ? (
                        <Button
                            size="icon"
                            className="h-9 w-9 rounded-full shadow-lg bg-card text-card-foreground border border-input hover:bg-muted"
                            onClick={handleAddClick}
                        >
                            <Plus className="h-5 w-5" />
                        </Button>
                    ) : showStepper ? (
                        <div className="flex items-center h-9 bg-card border rounded-full shadow-lg p-0.5" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
                            <button type="button" className="quantity-button" onClick={handleDecrement}>
                            {quantity === 1 ? <svg aria-hidden="false" focusable="false" className="h-5 w-5" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" data-testid="quantity-stepper-trash-icon" fill="currentColor"><path d="M10.55 16.9C10.1358 16.9 9.8 16.5663 9.8 16.1547L9.8 9.84534C9.8 9.4337 10.1358 9.1 10.55 9.1C10.9642 9.1 11.3 9.4337 11.3 9.84534L11.3 16.1547C11.3 16.5663 10.9642 16.9 10.55 16.9Z"></path><path d="M13.45 16.9C13.0358 16.9 12.7 16.5663 12.7 16.1547L12.7 9.84534C12.7 9.4337 13.0358 9.1 13.45 9.1C13.8642 9.1 14.2 9.4337 14.2 9.84534L14.2 16.1547C14.2 16.5663 13.8642 16.9 13.45 16.9Z"></path><path fillRule="evenodd" clipRule="evenodd" d="M20 7.05C20 7.46421 19.6663 7.8 19.2547 7.8H18.7206C18.5225 7.8 18.3543 7.94499 18.325 8.1409L16.7584 18.6281C16.6406 19.4167 15.968 20 15.1762 20H8.82376C8.03205 20 7.35938 19.4167 7.24157 18.6281L5.675 8.1409C5.64573 7.94499 5.47748 7.8 5.27938 7.8H4.74534C4.3337 7.8 4 7.46421 4 7.05C4 6.63579 4.3337 6.3 4.74534 6.3H19.2547C19.6663 6.3 20 6.63579 20 7.05ZM16.354 7.8H7.64599C7.40874 7.80366 7.22618 8.01248 7.25533 8.2489L8.50069 18.3489C8.52541 18.5494 8.6957 18.7 8.89768 18.7H15.1023C15.3043 18.7 15.4745 18.5494 15.4993 18.3489L16.7446 8.2489C16.7738 8.01248 16.5912 7.80366 16.354 7.8Z"></path><path fillRule="evenodd" clipRule="evenodd" d="M8 3.75C8 3.33579 8.31603 3 8.70588 3H15.2941C15.684 3 16 3.33579 16 3.75C16 4.16421 15.684 4.5 15.2941 4.5H8.70588C8.31603 4.5 8 4.16421 8 3.75Z"></path></svg> : <Minus className="h-5 w-5" />}
                            </button>
                            <span className="font-bold text-sm w-6 text-center tabular-nums">{quantity}</span>
                            <button type="button" className="quantity-button" onClick={handleIncrement}>
                            <Plus className="h-5 w-5" />
                            </button>
                        </div>
                    ) : (
                        <div className="quantity-badge" onClick={(e) => { e.stopPropagation(); setShowStepper(true); startTimer(); }}>
                            {quantity}
                        </div>
                    )}
                </>
            )}
        </div>
      </div>
    </div>
  );
}
