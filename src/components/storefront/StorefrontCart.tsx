
'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import type { CartItem } from '@/lib/types';
import { Plus, Minus, Trash2 } from 'lucide-react';
import Image from 'next/image';

interface StorefrontCartProps {
  cartItems: CartItem[];
  adjustQuantity: (uniqueId: string, change: number) => void;
}

export function StorefrontCart({ cartItems, adjustQuantity }: StorefrontCartProps) {
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cartItems.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);

    return (
        <Card className="shadow-lg">
        <CardHeader>
            <CardTitle>Your Cart ({totalItems})</CardTitle>
        </CardHeader>
        <CardContent>
            {cartItems.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
                <Image src="https://images.deliveryhero.io/image/bento/production/web/fp/empty-state/illu_cart_empty.svg" alt="Empty Cart" width={100} height={100} className="mx-auto mb-4" data-ai-hint="shopping empty"/>
                <h3 className="font-bold text-lg">Hungry?</h3>
                <p>You haven't added anything to your cart!</p>
            </div>
            ) : (
            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2">
                {cartItems.map((item) => (
                    <div key={item.uniqueId} className="flex items-start gap-4">
                        <div className="flex-1">
                            <p className="font-semibold">{item.name}</p>
                            <p className="text-sm text-muted-foreground">{item.variationName}</p>
                            {Object.entries(item.selectedChoices).map(([group, options]) => (
                                <p key={group} className="text-xs text-muted-foreground pl-2">
                                    {group}: {options.join(', ')}
                                </p>
                            ))}
                            <p className="font-price font-semibold text-primary mt-1">฿{item.totalPrice.toFixed(2)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => adjustQuantity(item.uniqueId, -1)}>
                                {item.quantity === 1 ? <Trash2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                            </Button>
                            <span className="font-bold w-4 text-center">{item.quantity}</span>
                             <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => adjustQuantity(item.uniqueId, 1)}>
                                <Plus className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
            )}
        </CardContent>
        {cartItems.length > 0 && (
             <CardFooter className="flex flex-col gap-4 !p-6">
                <div className="flex justify-between w-full font-bold text-lg">
                    <span>Total</span>
                    <span>฿{totalPrice.toFixed(2)}</span>
                </div>
                <Button className="w-full" size="lg">Review Payment & Address</Button>
            </CardFooter>
        )}
        </Card>
    );
}
