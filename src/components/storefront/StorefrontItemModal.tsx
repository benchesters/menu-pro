
'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  const groupRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [isScrolled, setIsScrolled] = useState(false);

  const relevantToppingGroups = useMemo(() => {
    if (!selectedVariation) return [];
    return selectedVariation.topping_ids
      .map(id => toppingGroups.find(g => g.id === id))
      .filter((g): g is ToppingGroup => !!g);
  }, [selectedVariation, toppingGroups]);

  useEffect(() => {
    groupRefs.current = groupRefs.current.slice(0, relevantToppingGroups.length);
  }, [relevantToppingGroups]);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop } = scrollRef.current;
      setIsScrolled(scrollTop > 50); 
    }
  };

  const handleSelection = (groupId: number, optionName: string, maxChoices: number, currentIndex: number) => {
    setSelections(prev => {
        const newSelections = { ...prev };
        let currentGroupSelections = newSelections[groupId] ? [...newSelections[groupId]] : [];
        const isSelected = currentGroupSelections.includes(optionName);
        
        if (maxChoices === 1) {
            newSelections[groupId] = [optionName];
        } else {
            if (isSelected) {
                currentGroupSelections = currentGroupSelections.filter(name => name !== optionName);
            } else if (maxChoices === 0 || currentGroupSelections.length < maxChoices) {
                currentGroupSelections.push(optionName);
            }
            newSelections[groupId] = currentGroupSelections;
        }

        const currentGroup = relevantToppingGroups[currentIndex];
        const updatedSelectionsCount = newSelections[groupId]?.length || 0;
        
        let shouldScroll = false;
        if (currentGroup.quantity_maximum === 1) { // Radio group, always scroll on change
             shouldScroll = true;
        } else if (currentGroup.quantity_maximum > 1 && updatedSelectionsCount === currentGroup.quantity_maximum) { // Checkbox group is full
             shouldScroll = true;
        }
        
        if (shouldScroll) {
            for (let i = currentIndex + 1; i < relevantToppingGroups.length; i++) {
                const nextGroup = relevantToppingGroups[i];
                if (nextGroup.quantity_minimum > 0) {
                    const nextGroupSelections = newSelections[nextGroup.id] || [];
                    if (nextGroupSelections.length < nextGroup.quantity_minimum) {
                        setTimeout(() => {
                            groupRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 100);
                        break;
                    }
                }
            }
        }
        
        return newSelections;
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
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h3 className="font-semibold text-lg leading-tight">Size</h3>
                                <div className="text-sm text-muted-foreground">Select 1</div>
                            </div>
                            <Badge variant="default">Required</Badge>
                        </div>
                        <RadioGroup value={selectedVariation?.id.toString()} onValueChange={(val) => {
                            const variation = item.variations.find(v => v.id.toString() === val);
                            if (variation) setSelectedVariation(variation);
                        }} className="space-y-0">
                             {item.variations.map((variation, vIndex) => (
                                <Label key={variation.id} className={cn("flex items-center justify-between p-3 cursor-pointer rounded-md transition-colors",
                                     vIndex < item.variations.length -1 && "border-b border-dotted border-primary/20"
                                )}>
                                    <div className="flex items-center gap-3">
                                        <RadioGroupItem value={variation.id.toString()} id={`var-${variation.id}`} />
                                        <span className="text-lg">{variation.name}</span>
                                    </div>
                                    <span className="font-semibold font-price text-lg">฿{variation.price.toFixed(2)}</span>
                                </Label>
                             ))}
                        </RadioGroup>
                    </div>
                )}
                
                {relevantToppingGroups.map((group, index) => {
                    const isRequired = group.quantity_minimum > 0;
                    const isRadio = group.quantity_maximum === 1;
                    const subtitle = isRadio
                        ? 'Select 1'
                        : `Select up to ${group.quantity_maximum || 'any'}`;
                    const groupSelections = selections[group.id] || [];
                    const isSatisfied = groupSelections.length >= group.quantity_minimum;

                    return (
                        <div 
                            key={group.id} 
                            ref={el => groupRefs.current[index] = el}
                            className={cn("p-4 rounded-lg transition-colors duration-300", 
                                isRequired ? (isSatisfied ? 'bg-muted/50' : 'bg-accent') : 'bg-card border'
                            )}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <div>
                                    <h3 className="font-semibold text-lg leading-tight">{group.name}</h3>
                                    <div className="text-sm text-muted-foreground">{subtitle}</div>
                                </div>
                                {isRequired && <Badge variant="default">Required</Badge>}
                            </div>

                            {isRadio ? (
                                <RadioGroup
                                    value={groupSelections[0]}
                                    onValueChange={(val) => handleSelection(group.id, val, 1, index)}
                                    className="space-y-0"
                                >
                                    {group.options.map((option, optIndex) => (
                                        <Label key={option.id} className={cn("flex items-center justify-between p-3 cursor-pointer rounded-md transition-colors",
                                            optIndex < group.options.length - 1 && "border-b border-dotted border-primary/20"
                                        )}>
                                            <div className="flex items-center gap-3">
                                                <RadioGroupItem value={option.name} id={`opt-${option.id}`} />
                                                <span className="text-lg">{option.name}</span>
                                            </div>
                                            <span className="text-lg font-semibold font-price">{optionPriceDisplay(option.price)}</span>
                                        </Label>
                                    ))}
                                </RadioGroup>
                            ) : (
                                <div className="space-y-0">
                                    {group.options.map((option, optIndex) => (
                                        <Label key={option.id} className={cn("flex items-center justify-between p-3 cursor-pointer rounded-md transition-colors",
                                            optIndex < group.options.length - 1 && "border-b border-dotted border-primary/20"
                                        )}>
                                            <div className="flex items-center gap-3">
                                                <Checkbox
                                                    id={`opt-${option.id}`}
                                                    checked={groupSelections.includes(option.name)}
                                                    onCheckedChange={() => handleSelection(group.id, option.name, group.quantity_maximum, index)}
                                                />
                                                <span className="text-lg">{option.name}</span>
                                            </div>
                                            <span className="text-lg font-semibold font-price">{optionPriceDisplay(option.price)}</span>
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
