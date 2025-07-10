
'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { CartItem } from '@/lib/types';
import { ArrowUp } from 'lucide-react';

interface StorefrontViewCartButtonProps {
    cartItems: CartItem[];
    onCartClick: () => void;
}

export function StorefrontViewCartButton({ cartItems, onCartClick }: StorefrontViewCartButtonProps) {
    const [showBackToTop, setShowBackToTop] = useState(false);
    const [isClient, setIsClient] = useState(false);
    const lastScrollY = useRef(0);

    useEffect(() => {
        setIsClient(true);
    }, []);
    
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cartItems.reduce((sum, item) => sum + (item.totalPrice * item.quantity), 0);

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            
            if (currentScrollY > lastScrollY.current && currentScrollY > window.innerHeight) {
                setShowBackToTop(true);
            } 
            else if (currentScrollY < lastScrollY.current) {
                setShowBackToTop(false);
            }

            lastScrollY.current = currentScrollY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const handleBackToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (!isClient || totalItems === 0) return null;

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
                <Button className="w-full h-14 text-lg" onClick={onCartClick}>
                    <div className="flex justify-between items-center w-full">
                        <div className="flex items-center gap-2">
                            <div className="bg-primary-foreground/20 text-primary-foreground h-6 w-6 text-sm flex items-center justify-center rounded-full font-bold">{totalItems}</div>
                            <span>View Your Cart</span>
                        </div>
                        <span>฿{totalPrice.toFixed(2)}</span>
                    </div>
                </Button>
            )}
        </div>
    );
}
