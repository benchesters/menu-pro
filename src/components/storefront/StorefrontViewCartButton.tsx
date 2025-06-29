
'use client';

import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import type { CartItem } from '@/lib/types';
import { ShoppingCart } from 'lucide-react';
import { StorefrontCart } from './StorefrontCart'; // Assuming this will be the content

interface StorefrontViewCartButtonProps {
    cartItems: CartItem[];
}

export function StorefrontViewCartButton({ cartItems }: StorefrontViewCartButtonProps) {
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cartItems.reduce((sum, item) => sum + (item.totalPrice * item.quantity), 0);

  if (totalItems === 0) return null;

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur-sm border-t z-40">
        <Sheet>
            <SheetTrigger asChild>
                <Button className="w-full h-14 text-lg">
                    <div className="flex justify-between items-center w-full">
                        <div className="flex items-center gap-2">
                             <div className="bg-primary-foreground/20 text-primary-foreground h-6 w-6 text-sm flex items-center justify-center rounded-full font-bold">{totalItems}</div>
                             <span>View Your Cart</span>
                        </div>
                        <span>฿{totalPrice.toFixed(2)}</span>
                    </div>
                </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[80vh] flex flex-col p-0">
                <div className="p-4">
                     {/* The content of the cart will be rendered here.
                         The actual cart logic is handled in Storefront.tsx and passed to StorefrontCart.
                         We will need to pass adjustQuantity function down to this component if we want it to be interactive.
                         For now, this is a placeholder to show the structure.
                     */}
                    <h2 className="text-xl font-bold">Your Cart</h2>
                </div>
                 <div className="flex-1 overflow-y-auto">
                    {/* Placeholder for now. Ideally, we would pass the real cart component here. */}
                    <div className="p-4">
                        <p>Cart items will be displayed here.</p>
                    </div>
                 </div>
            </SheetContent>
        </Sheet>
    </div>
  );
}
