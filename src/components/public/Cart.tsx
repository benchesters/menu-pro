'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trash2, ShoppingCart } from 'lucide-react';
import type { CartItem, Restaurant } from '@/lib/types';

interface CartProps {
  cart: CartItem[];
  onUpdateQuantity: (uniqueId: string, newQuantity: number) => void;
  restaurant: Restaurant;
}

export function Cart({ cart, onUpdateQuantity, restaurant }: CartProps) {
  const subtotal = cart.reduce((acc, item) => acc + item.totalPrice * item.quantity, 0);
  const deliveryFee = 5.00; // Example fee
  const total = subtotal + deliveryFee;

  return (
    <Card className="sticky top-24">
      <CardHeader>
        <CardTitle>Your Order</CardTitle>
      </CardHeader>
      <CardContent>
        {cart.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">
            <ShoppingCart className="mx-auto h-12 w-12" />
            <p className="mt-4">Your cart is empty.</p>
          </div>
        ) : (
          <>
            <ScrollArea className="h-[40vh]">
              <div className="space-y-4 pr-4">
                {cart.map((item) => (
                  <div key={item.uniqueId} className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-semibold">{item.name}</p>
                      {item.variationName && <p className="text-sm text-muted-foreground">{item.variationName}</p>}
                       {Object.entries(item.selectedChoices).map(([groupName, choices]) => (
                          <div key={groupName} className="text-sm text-muted-foreground pl-2">
                              <span className="font-medium">{groupName}:</span> {choices.join(', ')}
                          </div>
                      ))}
                    </div>
                    <div className="flex flex-col items-end">
                      <p className="font-semibold">฿{(item.totalPrice * item.quantity).toFixed(2)}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onUpdateQuantity(item.uniqueId, item.quantity - 1)}>
                          -
                        </Button>
                        <span>{item.quantity}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onUpdateQuantity(item.uniqueId, item.quantity + 1)}>
                          +
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Separator className="my-4" />
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>฿{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery fee</span>
                <span>฿{deliveryFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>฿{total.toFixed(2)}</span>
              </div>
            </div>
            <Button className="w-full mt-6">Proceed to Checkout</Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
