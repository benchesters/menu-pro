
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
import { useLanguage } from '@/hooks/use-language';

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
  mode: 'add' | 'edit';
  specialInstructions: string;
  setSpecialInstructions: (instructions: string) => void;
}

export function StorefrontItemModal({
  item, isOpen, onClose, addToCart, quantity, setQuantity,
  selectedVariation, setSelectedVariation, selections, setSelections,
  toppingGroups, isAddToCartDisabled, mode, specialInstructions, setSpecialInstructions
}: StorefrontItemModalProps) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const groupRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [isScrolled, setIsScrolled] = useState(false);
  const { language } = useLanguage();
  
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

  const handleSelection = (groupId: number, optionName: string, maxChoices: number, minChoices: number, currentIndex: number) => {
    const isRadio = maxChoices === 1;

    setSelections(prevSelections => {
        const oldSelections = prevSelections[groupId] || [];
        
        let newSelections: string[];
        if (isRadio) {
            newSelections = [optionName];
        } else {
            const isSelected = oldSelections.includes(optionName);
            if (isSelected) {
                newSelections = oldSelections.filter(name => name !== optionName);
            } else {
                newSelections = (maxChoices === 0 || oldSelections.length < maxChoices)
                    ? [...oldSelections, optionName]
                    : oldSelections;
            }
        }
        
        const updatedSelectionsState = { ...prevSelections, [groupId]: newSelections };

        // --- Corrected Scroll Logic ---
        const justMetRequirement = newSelections.length === minChoices && oldSelections.length < minChoices;

        if (justMetRequirement) {
            let nextUnsatisfiedGroupIndex = -1;
            for (let i = currentIndex + 1; i < relevantToppingGroups.length; i++) {
                const nextGroup = relevantToppingGroups[i];
                if (nextGroup.quantity_minimum > 0) {
                    const selectionsForNextGroup = updatedSelectionsState[nextGroup.id] || [];
                    if (selectionsForNextGroup.length < nextGroup.quantity_minimum) {
                        nextUnsatisfiedGroupIndex = i;
                        break;
                    }
                }
            }
            
            if (nextUnsatisfiedGroupIndex !== -1) {
                setTimeout(() => {
                    groupRefs.current[nextUnsatisfiedGroupIndex]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }, 150);
            }
        }
        
        return updatedSelectionsState;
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
    if (price > 0) return `+ ฿${price.toFixed(2)}`;
    return "Free";
  }

  const displayName = language === 'th' && item.name_th ? item.name_th : item.name;
  const displayDescription = language === 'th' && item.description_th ? item.description_th : item.description;

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl p-0 gap-0 flex flex-col h-[85vh] sm:h-[90vh]">
        <div 
            className={cn(
                "flex items-center justify-center relative border-b bg-background overflow-hidden transition-all duration-300 ease-in-out",
                isScrolled ? 'max-h-20 opacity-100' : 'max-h-0 opacity-0 pointer-events-none'
            )}
        >
            <h2 className="text-lg font-bold p-4 truncate">{displayName}</h2>
             <DialogClose className="absolute top-1/2 -translate-y-1/2 right-4 z-20 rounded-full bg-black/50 text-white hover:bg-black/70 p-1.5 transition-colors">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
            </DialogClose>
        </div>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto bg-background">
            <div className="relative">
                <div className="relative h-64 w-full">
                    <Image src={item.imageUrl || `https://placehold.co/600x400.png`} alt={item.name} fill className="object-cover" data-ai-hint="food meal"/>
                </div>
                 <DialogClose className="absolute top-4 right-4 z-20 rounded-full bg-black/50 text-white hover:bg-black/70 p-1.5 transition-colors">
                    <X className="h-5 w-5" />
                    <span className="sr-only">Close</span>
                </DialogClose>
            </div>
            
            <div className="p-4 sm:p-6 bg-background">
                <h1 className="text-3xl font-bold font-headline">{displayName}</h1>
                <p className="mt-2 text-muted-foreground text-base">{displayDescription}</p>
            </div>

            <div className="p-4 sm:p-6 space-y-4 bg-background">
                {item.variations.length > 1 && (
                     <div className="p-4 bg-accent rounded-lg">
                        <div className="flex justify-between items-center mb-1">
                            <h3 className="font-bold text-xl leading-tight">Size</h3>
                            <Badge variant="default">Required</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">Select 1</p>
                        <RadioGroup value={selectedVariation?.id.toString()} onValueChange={(val) => {
                            const variation = item.variations.find(v => v.id.toString() === val);
                            if (variation) setSelectedVariation(variation);
                        }} className="space-y-1">
                             {item.variations.map((variation, index) => (
                               <React.Fragment key={variation.id}>
                                {index > 0 && <div className="border-b border-dotted border-primary/40 my-1"></div>}
                                <Label className="flex items-center p-3 cursor-pointer rounded-lg">
                                    <RadioGroupItem value={variation.id.toString()} id={`var-${variation.id}`} className={cn(selectedVariation?.id === variation.id && "border-primary")} />
                                    <span className="text-base font-medium ml-3 flex-1">{variation.name}</span>
                                    <span className="font-semibold font-price text-base">฿{variation.price.toFixed(2)}</span>
                                </Label>
                               </React.Fragment>
                             ))}
                        </RadioGroup>
                    </div>
                )}
                
                {relevantToppingGroups.map((group, index) => {
                    const groupSelections = selections[group.id] || [];
                    const isRequired = group.quantity_minimum > 0;
                    const isSatisfied = isRequired && groupSelections.length >= group.quantity_minimum;
                    const isRadio = group.quantity_maximum === 1;

                    const subtitle = isRadio
                        ? 'Select 1'
                        : `Select up to ${group.quantity_maximum || 'any'}${group.quantity_minimum > 1 ? ` (min ${group.quantity_minimum})` : ''}`;
                    
                    const displayGroupName = language === 'th' && group.name_th ? group.name_th : group.name;

                    return (
                        <div 
                            key={group.id} 
                            ref={el => groupRefs.current[index] = el}
                            className={cn("p-4 transition-colors duration-300 rounded-lg", 
                                isRequired && !isSatisfied ? 'bg-accent' : 'bg-muted/50'
                            )}
                        >
                            <div className="flex justify-between items-center mb-1">
                                <h3 className="font-bold text-xl leading-tight">{displayGroupName}</h3>
                                { isRequired ? (
                                    isSatisfied ? (
                                        <Badge variant="secondary" className="bg-green-100 text-green-800 font-medium">Completed</Badge>
                                    ) : (
                                        <Badge variant="default">Required</Badge>
                                    )
                                ) : (
                                    <Badge variant="outline">Optional</Badge>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">{subtitle}</p>

                            {isRadio ? (
                                <RadioGroup
                                    value={groupSelections[0]}
                                    onValueChange={(val) => handleSelection(group.id, val, 1, group.quantity_minimum, index)}
                                    className="space-y-1"
                                >
                                    {group.options.map((option, optIndex) => {
                                      const displayOptionName = language === 'th' && option.name_th ? option.name_th : option.name;
                                      return (
                                        <React.Fragment key={option.id}>
                                            {optIndex > 0 && <div className="border-b border-dotted border-primary/40 my-1"></div>}
                                            <Label className="flex items-center p-3 cursor-pointer rounded-lg">
                                                <RadioGroupItem value={option.name} id={`opt-${option.id}`} className={cn(groupSelections.includes(option.name) && "border-primary")} />
                                                <span className="text-base font-medium ml-3 flex-1">{displayOptionName}</span>
                                                <span className="font-semibold font-price text-base">{optionPriceDisplay(option.price)}</span>
                                            </Label>
                                        </React.Fragment>
                                    )})}
                                </RadioGroup>
                            ) : (
                                <div className="space-y-1">
                                    {group.options.map((option, optIndex) => {
                                      const displayOptionName = language === 'th' && option.name_th ? option.name_th : option.name;
                                      return (
                                        <React.Fragment key={option.id}>
                                            {optIndex > 0 && <div className="border-b border-dotted border-primary/40 my-1"></div>}
                                            <Label className="flex items-center p-3 cursor-pointer rounded-lg">
                                                <Checkbox
                                                    id={`opt-${option.id}`}
                                                    checked={groupSelections.includes(option.name)}
                                                    onCheckedChange={() => handleSelection(group.id, option.name, group.quantity_maximum, group.quantity_minimum, index)}
                                                    className="mr-3 h-5 w-5 rounded-md border-primary/50 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                                />
                                                <span className="text-base font-medium flex-1">{displayOptionName}</span>
                                                <span className="text-base font-semibold font-price">{optionPriceDisplay(option.price)}</span>
                                            </Label>
                                        </React.Fragment>
                                    )})}
                                </div>
                            )}
                        </div>
                    );
                })}
                 <div className="p-4 space-y-2 rounded-lg bg-muted/50">
                    <Label htmlFor="special-instructions" className="font-semibold text-lg">Special Instructions</Label>
                    <Textarea
                        id="special-instructions"
                        placeholder="e.g. No peanuts, extra spicy..."
                        className="bg-background"
                        value={specialInstructions}
                        onChange={(e) => setSpecialInstructions(e.target.value)}
                    />
                </div>
            </div>
        </div>
        
        <DialogFooter className="p-4 bg-background border-t flex-row !justify-between items-center w-full mt-auto">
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
            {mode === 'edit'
                ? 'Update Cart'
                : `Add ${quantity} to Cart - ฿${(currentPrice * quantity).toFixed(2)}`
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
