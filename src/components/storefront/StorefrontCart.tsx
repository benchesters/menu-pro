
'use client';

import { Button } from '@/components/ui/button';
import type { CartItem, ToppingGroup } from '@/lib/types';
import { Plus, Minus } from 'lucide-react';
import Image from 'next/image';
import { useState, useMemo, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/hooks/use-language';
import Link from 'next/link';

interface StorefrontCartProps {
  cartItems: CartItem[];
  adjustQuantity: (uniqueId: string, change: number) => void;
  onEditItem: (cartItem: CartItem) => void;
  toppingGroups: ToppingGroup[];
}

export function StorefrontCart({ cartItems, adjustQuantity, onEditItem, toppingGroups }: StorefrontCartProps) {
    const [deliveryOption, setDeliveryOption] = useState<'delivery' | 'pickup'>('delivery');
    const { language } = useLanguage();
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cartItems.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);

    const groupNameMap = useMemo(() => {
        const map = new Map<string, string>();
        toppingGroups.forEach(group => {
            if (group.name && group.name_th) map.set(group.name, group.name_th);
        });
        return map;
    }, [toppingGroups]);

    const optionNameMap = useMemo(() => {
        const map = new Map<string, string>();
        toppingGroups.forEach(group => {
            group.options.forEach(option => {
                if (option.name && option.name_th) map.set(option.name, option.name_th);
            });
        });
        return map;
    }, [toppingGroups]);

    const renderCartContent = () => {
        if (!isClient || cartItems.length === 0) {
            return (
                <div className="text-center text-muted-foreground py-8">
                    <Image src="https://images.deliveryhero.io/image/bento/production/web/fp/empty-state/illu_cart_empty.svg" alt="Empty Cart" width={100} height={100} className="mx-auto mb-4" data-ai-hint="shopping empty"/>
                    <h3 className="font-bold text-lg">Hungry?</h3>
                    <p>You haven't added anything to your cart!</p>
                </div>
            );
        }

        return (
            <div className="space-y-4">
                {cartItems.map((item) => {
                   const displayName = language === 'th' && item.name_th ? item.name_th : item.name;
                   return (
                   <div key={item.uniqueId} className="py-2 border-b border-dashed last:border-none flex items-start gap-3">
                        <div className="flex-shrink-0 mt-1">
                            <Image 
                                src={item.imageUrl || `https://placehold.co/64x64.png`} 
                                alt={item.name}
                                width={56}
                                height={56}
                                className="rounded-md object-cover w-14 h-14"
                                data-ai-hint="food meal"
                            />
                        </div>
                        <div className="flex-1">
                            <div className="cursor-pointer" onClick={() => onEditItem(item)}>
                                <p className="font-semibold leading-tight">{displayName}</p>
                                <p className="text-sm text-muted-foreground">{item.variationName}</p>
                                {Object.entries(item.selectedChoices).map(([groupName, optionNames]) => {
                                    const displayGroupName = language === 'th' ? groupNameMap.get(groupName) || groupName : groupName;
                                    const displayOptionNames = optionNames.map(optName => language === 'th' ? optionNameMap.get(optName) || optName : optName).join(', ');
                                    return (
                                        <p key={groupName} className="text-sm text-muted-foreground">
                                            {displayGroupName}: {displayOptionNames}
                                        </p>
                                    )
                                })}
                                {item.specialInstructions && (
                                    <p className="text-sm text-muted-foreground font-medium mt-1 italic">"{item.specialInstructions}"</p>
                                )}
                            </div>
                             <div className="flex items-center justify-between mt-2">
                                <p className="font-price font-semibold text-primary">฿{item.totalPrice.toFixed(2)}</p>
                                <div className="flex items-center h-9 bg-card border rounded-full shadow-sm p-0.5">
                                    <button type="button" className="quantity-button" onClick={() => adjustQuantity(item.uniqueId, -1)}>
                                        {item.quantity === 1 ? <svg aria-hidden="false" focusable="false" className="h-5 w-5" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" data-testid="quantity-stepper-trash-icon" fill="currentColor"><path d="M10.55 16.9C10.1358 16.9 9.8 16.5663 9.8 16.1547L9.8 9.84534C9.8 9.4337 10.1358 9.1 10.55 9.1C10.9642 9.1 11.3 9.4337 11.3 9.84534L11.3 16.1547C11.3 16.5663 10.9642 16.9 10.55 16.9Z"></path><path d="M13.45 16.9C13.0358 16.9 12.7 16.5663 12.7 16.1547L12.7 9.84534C12.7 9.4337 13.0358 9.1 13.45 9.1C13.8642 9.1 14.2 9.4337 14.2 9.84534L14.2 16.1547C14.2 16.5663 13.8642 16.9 13.45 16.9Z"></path><path fillRule="evenodd" clipRule="evenodd" d="M20 7.05C20 7.46421 19.6663 7.8 19.2547 7.8H18.7206C18.5225 7.8 18.3543 7.94499 18.325 8.1409L16.7584 18.6281C16.6406 19.4167 15.968 20 15.1762 20H8.82376C8.03205 20 7.35938 19.4167 7.24157 18.6281L5.675 8.1409C5.64573 7.94499 5.47748 7.8 5.27938 7.8H4.74534C4.3337 7.8 4 7.46421 4 7.05C4 6.63579 4.3337 6.3 4.74534 6.3H19.2547C19.6663 6.3 20 6.63579 20 7.05ZM16.354 7.8H7.64599C7.40874 7.80366 7.22618 8.01248 7.25533 8.2489L8.50069 18.3489C8.52541 18.5494 8.6957 18.7 8.89768 18.7H15.1023C15.3043 18.7 15.4745 18.5494 15.4993 18.3489L16.7446 8.2489C16.7738 8.01248 16.5912 7.80366 16.354 7.8Z"></path><path fillRule="evenodd" clipRule="evenodd" d="M8 3.75C8 3.33579 8.31603 3 8.70588 3H15.2941C15.684 3 16 3.33579 16 3.75C16 4.16421 15.684 4.5 15.2941 4.5H8.70588C8.31603 4.5 8 4.16421 8 3.75Z"></path></svg> : <Minus className="h-5 w-5" />}
                                    </button>
                                    <span className="font-bold text-sm w-6 text-center tabular-nums">{item.quantity}</span>
                                    <button type="button" className="quantity-button" onClick={() => adjustQuantity(item.uniqueId, 1)}>
                                        <Plus className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )})}
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full bg-card text-card-foreground min-h-0">
            <div className="p-4 border-b text-center flex-shrink-0">
                <h2 className="text-xl font-bold">Your Cart ({isClient ? totalItems : 0})</h2>
            </div>
            <div className="p-4 border-b flex-shrink-0">
                <div className="flex items-center gap-2">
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
            </div>
            <div className="flex-1 overflow-y-auto p-6 min-h-0">
                {renderCartContent()}
            </div>
            {isClient && cartItems.length > 0 && (
                <div className="p-6 border-t flex-shrink-0">
                    <div className="flex justify-between w-full font-bold text-lg mb-4">
                        <span>Total</span>
                        <span>฿{totalPrice.toFixed(2)}</span>
                    </div>
                     <Button asChild className="w-full" size="lg">
                        <Link href="/checkout">Review Payment & Address</Link>
                    </Button>
                </div>
            )}
        </div>
    );
}
