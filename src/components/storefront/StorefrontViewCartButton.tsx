
'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import type { CartItem } from '@/lib/types';
import { ArrowUp } from 'lucide-react';
import { StorefrontCart } from './StorefrontCart';

interface StorefrontViewCartButtonProps {
    cartItems: CartItem[];
    adjustQuantity: (uniqueId: string, change: number) => void;
    onEditItem: (cartItem: CartItem) => void;
}

export function StorefrontViewCartButton({ cartItems, adjustQuantity, onEditItem }: StorefrontViewCartButtonProps) {
    const [showBackToTop, setShowBackToTop] = useState(false);
    const lastScrollY = useRef(0);
    
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cartItems.reduce((sum, item) => sum + (item.totalPrice * item.quantity), 0);

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            
            // Show "Back to Top" only if scrolling down AND past the first screen height
            if (currentScrollY > lastScrollY.current && currentScrollY > window.innerHeight) {
                setShowBackToTop(true);
            } 
            // Hide it immediately when scrolling up
            else if (currentScrollY < lastScrollY.current) {
                setShowBackToTop(false);
            }

            // Update last scroll position for the next event
            lastScrollY.current = currentScrollY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const handleBackToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (totalItems === 0) return null;

    return (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur-sm border-t z-40">
            {showBackToTop ? (
                <Button className="w-full h-14 text-lg" onClick={handleBackToTop}>
                    <div className="flex justify-center items-center w-full gap-2">
                        <ArrowUp className="h-6 w-6" />
                        <span>Back to Top</span>
                    </div>
                </Button>
            ) : (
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
                        <StorefrontCart cartItems={cartItems} adjustQuantity={adjustQuantity} onEditItem={onEditItem} />
                    </SheetContent>
                </Sheet>
            )}
        </div>
    );
}
