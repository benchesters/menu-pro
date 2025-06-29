'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { MenuItem, ProductVariation, ToppingGroup, CartItem, CartItemChoice } from '@/lib/types';

interface ItemDetailModalProps {
  item: MenuItem | null;
  allChoiceGroups: ToppingGroup[];
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onAddToCart: (item: CartItem) => void;
}

export function ItemDetailModal({ item, allChoiceGroups, isOpen, onOpenChange, onAddToCart }: ItemDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedVariation, setSelectedVariation] = useState<ProductVariation | null>(null);
  const [selectedChoices, setSelectedChoices] = useState<CartItemChoice>({});
  const [totalPrice, setTotalPrice] = useState(0);

  useEffect(() => {
    if (item) {
      const initialVariation = item.variations[0];
      setSelectedVariation(initialVariation);
      setQuantity(1);
      setSelectedChoices({});
    }
  }, [item]);

  useEffect(() => {
    if (!item || !selectedVariation) {
      setTotalPrice(0);
      return;
    }

    let price = selectedVariation.price;
    Object.values(selectedChoices).forEach(choicesArray => {
      choicesArray.forEach(choice => {
        price += choice.price;
      });
    });

    setTotalPrice(price);
  }, [item, selectedVariation, selectedChoices]);

  if (!item) return null;

  const choiceGroups = allChoiceGroups.filter(g => item.topping_ids.includes(g.id));

  const handleChoiceChange = (groupId: number, groupMax: number, option: { id: number, name: string, price: number }, checked: boolean) => {
    setSelectedChoices(prevChoices => {
      const newGroupChoices = prevChoices[groupId] ? [...prevChoices[groupId]] : [];
      if (checked) {
        if (newGroupChoices.length < groupMax) {
          newGroupChoices.push(option);
        }
      } else {
        const index = newGroupChoices.findIndex(c => c.id === option.id);
        if (index > -1) {
          newGroupChoices.splice(index, 1);
        }
      }
      return { ...prevChoices, [groupId]: newGroupChoices };
    });
  };

  const handleAddToCartClick = () => {
    if (!selectedVariation) return;

    const cartItem: Omit<CartItem, 'uniqueId'> = {
      id: item.id,
      name: item.name,
      quantity: quantity,
      totalPrice: totalPrice,
      variationId: selectedVariation.id,
      variationName: selectedVariation.name,
      selectedChoices: Object.fromEntries(
        Object.entries(selectedChoices).map(([groupId, choices]) => [
          allChoiceGroups.find(g => g.id === parseInt(groupId))?.name || 'Unknown Group',
          choices.map(c => c.name)
        ])
      )
    };
    // @ts-ignore
    onAddToCart(cartItem);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 grid grid-cols-1 md:grid-cols-2 gap-0">
        <div className="relative h-64 md:h-full">
          <Image
            src={item.imageUrl || `https://placehold.co/600x400.png`}
            alt={item.name}
            fill
            className="object-cover rounded-l-lg"
            data-ai-hint="food meal"
          />
        </div>
        <div className="flex flex-col">
          <ScrollArea className="h-[calc(90vh-80px)] md:h-auto">
            <div className="p-6 space-y-4">
              <h2 className="text-2xl font-bold font-headline">{item.name}</h2>
              <p className="text-muted-foreground">{item.description}</p>
              <Separator />

              {item.variations.length > 1 && (
                <div className="space-y-2">
                  <h3 className="font-semibold">Size</h3>
                  <RadioGroup value={String(selectedVariation?.id)} onValueChange={(id) => setSelectedVariation(item.variations.find(v => v.id === parseInt(id)) || null)}>
                    {item.variations.map((variation) => (
                      <div key={variation.id} className="flex items-center space-x-2">
                        <RadioGroupItem value={String(variation.id)} id={`v-${variation.id}`} />
                        <Label htmlFor={`v-${variation.id}`} className="flex justify-between w-full">
                          <span>{variation.name}</span>
                          <span>฿{variation.price.toFixed(2)}</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              )}

              {choiceGroups.map(group => (
                <div key={group.id} className="space-y-2">
                  <Separator />
                  <h3 className="font-semibold">{group.name}</h3>
                  <p className="text-sm text-muted-foreground">Select up to {group.quantity_maximum}.</p>
                  {group.options.map(option => (
                    <div key={option.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`c-${option.id}`}
                        onCheckedChange={(checked) => handleChoiceChange(group.id, group.quantity_maximum, {id: option.id, name: option.name, price: option.price}, !!checked)}
                        checked={selectedChoices[group.id]?.some(c => c.id === option.id)}
                      />
                      <Label htmlFor={`c-${option.id}`} className="flex justify-between w-full font-normal">
                        <span>{option.name}</span>
                        {option.price > 0 && <span>+ ฿{option.price.toFixed(2)}</span>}
                      </Label>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </ScrollArea>
          <div className="p-6 bg-secondary/50 mt-auto flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => setQuantity(q => Math.max(1, q - 1))}>-</Button>
              <span className="font-bold text-lg w-10 text-center">{quantity}</span>
              <Button variant="outline" size="icon" onClick={() => setQuantity(q => q + 1)}>+</Button>
            </div>
            <Button className="flex-1" size="lg" onClick={handleAddToCartClick}>
              Add to Cart - ฿{(totalPrice * quantity).toFixed(2)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
