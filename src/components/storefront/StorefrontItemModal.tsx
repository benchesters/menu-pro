
'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import type { MenuItem, ProductVariation, ToppingGroup } from '@/lib/types';
import { Plus, Minus } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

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
        
        if (currentGroupSelections.length < maxChoices) {
            return { ...prev, [groupId]: [...currentGroupSelections, optionName] };
        }
        
        return prev;
    });
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl p-0 gap-0">
        <DialogHeader className="p-0">
          <div className="relative h-64 w-full">
            <Image src={item.imageUrl || `https://placehold.co/600x400.png`} alt={item.name} fill className="object-cover" data-ai-hint="food meal"/>
          </div>
          <div className="p-6">
            <DialogTitle className="text-2xl font-bold">{item.name}</DialogTitle>
            <DialogDescription className="mt-2 text-base">{item.description}</DialogDescription>
          </div>
        </DialogHeader>
        
        <ScrollArea className="max-h-[calc(80vh-300px)]">
            <div className="px-6 space-y-6">
                {item.variations.length > 1 && (
                    <div className="space-y-2">
                        <h3 className="font-semibold">Variations</h3>
                        <RadioGroup value={selectedVariation?.id.toString()} onValueChange={(val) => {
                            const variation = item.variations.find(v => v.id.toString() === val);
                            if (variation) setSelectedVariation(variation);
                        }}>
                             {item.variations.map(variation => (
                                <Label key={variation.id} className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover:bg-muted">
                                    <span>{variation.name}</span>
                                    <div className="flex items-center gap-4">
                                        <span className="font-semibold">฿{variation.price.toFixed(2)}</span>
                                        <RadioGroupItem value={variation.id.toString()} id={`var-${variation.id}`} />
                                    </div>
                                </Label>
                             ))}
                        </RadioGroup>
                    </div>
                )}
                
                {selectedVariation?.topping_ids?.map(groupId => {
                    const group = toppingGroups.find(g => g.id === groupId);
                    if (!group) return null;

                    const groupSelections = selections[group.id] || [];
                    const isRequired = group.quantity_minimum > 0;
                    const isSelectionMissing = isRequired && groupSelections.length < group.quantity_minimum;

                    return (
                        <div key={group.id} className={cn("p-4 rounded-md border", isSelectionMissing ? 'border-destructive bg-destructive/10' : '')}>
                            <div className="flex justify-between items-center">
                                <h3 className="font-semibold">{group.name} {isRequired && <span className="text-destructive">*</span>}</h3>
                                <span className="text-sm text-muted-foreground">Select up to {group.quantity_maximum}</span>
                            </div>
                            <p className="text-sm text-muted-foreground">{group.description}</p>
                             {isSelectionMissing && <p className="text-xs text-destructive mt-1">Please select at least {group.quantity_minimum} option(s).</p>}
                            <div className="space-y-2 mt-4">
                                {group.options.map(option => (
                                    <Label key={option.id} className="flex items-center p-2 border rounded-md cursor-pointer hover:bg-muted/50">
                                        <Checkbox
                                            id={`opt-${option.id}`}
                                            checked={groupSelections.includes(option.name)}
                                            onCheckedChange={() => handleSelection(group.id, option.name, group.quantity_maximum)}
                                        />
                                        <span className="ml-3 flex-1">{option.name}</span>
                                        {option.price > 0 && <span className="text-sm">+ ฿{option.price.toFixed(2)}</span>}
                                    </Label>
                                ))}
                            </div>
                        </div>
                    )
                })}
                 <div className="space-y-2">
                    <Label htmlFor="special-instructions" className="font-semibold">Special Instructions</Label>
                    <Textarea id="special-instructions" placeholder="e.g. No peanuts, extra spicy..."/>
                </div>
            </div>
        </ScrollArea>
        
        <DialogFooter className="p-6 bg-muted/50 flex-row !justify-between">
           <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setQuantity(q => Math.max(1, q - 1))}>
                    <Minus className="h-6 w-6" />
                </Button>
                <span className="font-bold text-xl w-12 text-center">{quantity}</span>
                <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setQuantity(q => q + 1)}>
                    <Plus className="h-6 w-6" />
                </Button>
            </div>
          <Button type="button" size="lg" className="h-12 flex-1 text-base" onClick={addToCart} disabled={isAddToCartDisabled}>
            Add to Cart
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
