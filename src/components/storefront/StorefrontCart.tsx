
'use client';

import { Button } from '@/components/ui/button';
import type { CartItem } from '@/lib/types';
import { Plus, Minus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface StorefrontCartProps {
  cartItems: CartItem[];
  adjustQuantity: (uniqueId: string, change: number) => void;
}

export function StorefrontCart({ cartItems, adjustQuantity }: StorefrontCartProps) {
    const [deliveryOption, setDeliveryOption] = useState<'delivery' | 'pickup'>('delivery');
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cartItems.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);

    return (
        <div className="flex flex-col h-full bg-card text-card-foreground">
            <div className="p-6 border-b">
                <div className="flex items-center gap-2 mb-4">
                    <Button
                        onClick={() => setDeliveryOption('delivery')}
                        className={cn("flex-1 rounded-full", deliveryOption === 'delivery' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80')}
                    >
                        Delivery
                    </Button>
                    <Button
                        onClick={() => setDeliveryOption('pickup')}
                        className={cn("flex-1 rounded-full", deliveryOption === 'pickup' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80')}
                    >
                        Pick-up
                    </Button>
                </div>
                <h2 className="text-xl font-bold text-center">Your Cart ({totalItems})</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
                {cartItems.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                    <Image src="https://images.deliveryhero.io/image/bento/production/web/fp/empty-state/illu_cart_empty.svg" alt="Empty Cart" width={100} height={100} className="mx-auto mb-4" data-ai-hint="shopping empty"/>
                    <h3 className="font-bold text-lg">Hungry?</h3>
                    <p>You haven't added anything to your cart!</p>
                </div>
                ) : (
                <div className="space-y-4">
                    {cartItems.map((item) => (
                       <div key={item.uniqueId} className="py-2 border-b border-dashed last:border-none">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 space-y-1">
                                    <p className="font-semibold leading-tight">{item.name}</p>
                                    <p className="text-sm text-muted-foreground">{item.variationName}</p>
                                    {Object.entries(item.selectedChoices).map(([group, options]) => (
                                        <p key={group} className="text-sm text-muted-foreground">
                                            {group}: {options.join(', ')}
                                        </p>
                                    ))}
                                </div>
                            </div>
                             <div className="flex items-center justify-between mt-2">
                                <p className="font-price font-semibold text-primary">฿{item.totalPrice.toFixed(2)}</p>
                                <div className="flex items-center h-9 bg-card border rounded-full shadow-sm p-0.5">
                                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => adjustQuantity(item.uniqueId, -1)}>
                                        {item.quantity === 1 ? <Trash2 className="h-4 w-4 text-destructive" /> : <Minus className="h-4 w-4" />}
                                    </Button>
                                    <span className="font-bold text-sm w-6 text-center tabular-nums">{item.quantity}</span>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => adjustQuantity(item.uniqueId, 1)}>
                                        <Plus className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                )}
            </div>
            {cartItems.length > 0 && (
                <div className="p-6 border-t mt-auto">
                    <div className="flex justify-between w-full font-bold text-lg mb-4">
                        <span>Total</span>
                        <span>฿{totalPrice.toFixed(2)}</span>
                    </div>
                    <Button className="w-full" size="lg">Review Payment & Address</Button>
                </div>
            )}
        </div>
    );
}
