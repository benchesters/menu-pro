
'use client';

import React, { useState, useMemo, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import type { MenuItem, ProductVariation, ToppingGroup } from '@/lib/types';
import { Plus, Minus, X } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { getLowestPrice } from '@/lib/storefront-utils';

interface StorefrontItemModalProps {
  item: MenuItem;
  isOpen: boolean;
  onClose: () => void;
  addToCart: () => void;
  quantity: number;
  setQuantity: (updater: (prev: number) => number) => void;
  selectedVariation: ProductVariation | null;
  setSelectedVariation: (variation: ProductVariation) => void;
  selections: Record<number, string[]>;
  setSelections: React.Dispatch<React.SetStateAction<Record<number, string[]>>>;
  toppingGroups: ToppingGroup[];
  isAddToCartDisabled: boolean;
}

export function StorefrontItemModal({
  item, isOpen, onClose, addToCart, quantity, setQuantity,
  selectedVariation, setSelectedVariation, selections, setSelections,
  toppingGroups, isAddToCartDisabled
}: StorefrontItemModalProps) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop } = scrollRef.current;
      // Show sticky header after scrolling past the main title area.
      setIsScrolled(scrollTop > 50); 
    }
  };

  const handleSelection = (groupId: number, optionName: string, maxChoices: number) => {
    setSelections(prev => {
        const currentGroupSelections = prev[groupId] || [];
        const isSelected = currentGroupSelections.includes(optionName);
        
        if (maxChoices === 1) {
            return { ...prev, [groupId]: [optionName] };
        }

        if (isSelected) {
            return { ...prev, [groupId]: currentGroupSelections.filter(name => name !== optionName) };
        }
        
        // Use a high number for unlimited choices (when maxChoices is 0 or undefined)
        if (currentGroupSelections.length < (maxChoices || 99)) {
            return { ...prev, [groupId]: [...currentGroupSelections, optionName] };
        }
        
        return prev;
    });
  };

  const currentPrice = useMemo(() => {
    if (!selectedVariation) return getLowestPrice(item.variations);
    
    let total = selectedVariation.price;
    const allOptions = toppingGroups.flatMap(g => g.options);

    Object.values(selections).flat().forEach(optionName => {
        const option = allOptions.find(opt => opt.name === optionName);
        if (option) {
            total += option.price;
        }
    });
    return total;
  }, [selectedVariation, selections, toppingGroups, item.variations]);
  
  const optionPriceDisplay = (price: number) => {
    if (price > 0) {
        return `+ ฿${price.toFixed(2)}`;
    }
    return "Free";
  }

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl p-0 gap-0 flex flex-col h-[85vh] sm:h-[90vh]">
        <div 
            className={cn(
                "flex items-center justify-center relative border-b transition-opacity duration-200",
                isScrolled ? 'opacity-100' : 'opacity-0 pointer-events-none h-0'
            )}
        >
            <h2 className="text-lg font-bold p-4 truncate">{item.name}</h2>
             <DialogClose className="absolute top-1/2 -translate-y-1/2 right-4 z-20 rounded-full bg-black/50 text-white hover:bg-black/70 p-1.5 transition-colors">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
            </DialogClose>
        </div>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto">
            <div className="relative">
                <div className="relative h-64 w-full">
                    <Image src={item.imageUrl || `https://placehold.co/600x400.png`} alt={item.name} fill className="object-cover" data-ai-hint="food meal"/>
                </div>
                 <DialogClose className="absolute top-4 right-4 z-20 rounded-full bg-black/50 text-white hover:bg-black/70 p-1.5 transition-colors">
                    <X className="h-5 w-5" />
                    <span className="sr-only">Close</span>
                </DialogClose>
            </div>
            
            <div className="p-6">
                <h1 className="text-2xl font-bold">{item.name}</h1>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
            </div>

            <div className="px-6 pb-6 space-y-4">
                {item.variations.length > 1 && (
                    <div className="p-4 rounded-lg border bg-card">
                        <div className="flex justify-between items-center mb-1">
                            <h3 className="font-semibold text-lg">Variation</h3>
                            <Badge variant="default">Required</Badge>
                        </div>
                         <p className="text-sm text-muted-foreground mb-4">Select 1</p>
                        <RadioGroup value={selectedVariation?.id.toString()} onValueChange={(val) => {
                            const variation = item.variations.find(v => v.id.toString() === val);
                            if (variation) setSelectedVariation(variation);
                        }} className="space-y-2">
                             {item.variations.map(variation => (
                                <Label key={variation.id} className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover:bg-muted bg-background [&:has([data-state=checked])]:bg-muted/80">
                                    <div className="flex items-center gap-3">
                                        <RadioGroupItem value={variation.id.toString()} id={`var-${variation.id}`} />
                                        <span>{variation.name}</span>
                                    </div>
                                    <span className="font-semibold font-price">฿{variation.price.toFixed(2)}</span>
                                </Label>
                             ))}
                        </RadioGroup>
                    </div>
                )}
                
                {selectedVariation?.topping_ids?.map(groupId => {
                    const group = toppingGroups.find(g => g.id === groupId);
                    if (!group) return null;

                    const isRequired = group.quantity_minimum > 0;
                    const isRadio = group.quantity_maximum === 1;
                    const subtitle = isRadio
                        ? `Select ${group.quantity_minimum}`
                        : `Select up to ${group.quantity_maximum || 'any'}`;

                    return (
                        <div key={group.id} className={cn("p-4 rounded-lg border", isRequired ? 'bg-accent' : 'bg-card')}>
                            <div className="flex justify-between items-center mb-1">
                                <h3 className="font-semibold text-lg">{group.name}</h3>
                                {isRequired && <Badge variant="default">Required</Badge>}
                            </div>
                            <p className="text-sm text-muted-foreground mb-4">{subtitle}</p>

                            {isRadio ? (
                                <RadioGroup
                                    value={(selections[group.id] || [])[0]}
                                    onValueChange={(val) => handleSelection(group.id, val, 1)}
                                    className="space-y-2"
                                >
                                    {group.options.map(option => (
                                        <Label key={option.id} className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover:bg-muted bg-background [&:has([data-state=checked])]:bg-muted/80">
                                            <div className="flex items-center gap-3">
                                                <RadioGroupItem value={option.name} id={`opt-${option.id}`} />
                                                <span>{option.name}</span>
                                            </div>
                                            <span className="text-sm font-semibold font-price">{optionPriceDisplay(option.price)}</span>
                                        </Label>
                                    ))}
                                </RadioGroup>
                            ) : (
                                <div className="space-y-2">
                                    {group.options.map(option => (
                                        <Label key={option.id} className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover:bg-muted/50 bg-background [&:has([data-state=checked])]:bg-muted/80">
                                            <div className="flex items-center gap-3">
                                                <Checkbox
                                                    id={`opt-${option.id}`}
                                                    checked={(selections[group.id] || []).includes(option.name)}
                                                    onCheckedChange={() => handleSelection(group.id, option.name, group.quantity_maximum)}
                                                />
                                                <span>{option.name}</span>
                                            </div>
                                            <span className="text-sm font-semibold font-price">{optionPriceDisplay(option.price)}</span>
                                        </Label>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
                 <div className="space-y-2 pt-2">
                    <Label htmlFor="special-instructions" className="font-semibold text-lg">Special Instructions</Label>
                    <Textarea id="special-instructions" placeholder="e.g. No peanuts, extra spicy..."/>
                </div>
            </div>
        </div>
        
        <DialogFooter className="p-4 bg-background border-t flex-row !justify-between items-center w-full">
           <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={() => setQuantity(q => Math.max(1, q - 1))}>
                    <Minus className="h-6 w-6" />
                </Button>
                <span className="font-bold text-xl w-12 text-center">{quantity}</span>
                <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={() => setQuantity(q => q + 1)}>
                    <Plus className="h-6 w-6" />
                </Button>
            </div>
          <Button type="button" size="lg" className="h-12 flex-1 text-base" onClick={addToCart} disabled={isAddToCartDisabled}>
            Add {quantity} to Cart - ฿{(currentPrice * quantity).toFixed(2)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
