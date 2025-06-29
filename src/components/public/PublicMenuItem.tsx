
'use client';

import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus } from 'lucide-react';

interface PublicMenuItemProps {
  item: MenuItem;
}

export function PublicMenuItem({ item }: PublicMenuItemProps) {
    const prices = item.variations.map(v => v.price);
    const minPrice = prices.length > 0 ? Math.min(...prices) : item.price;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : item.price;
    
    const displayPrice = minPrice === maxPrice 
        ? `฿${minPrice.toFixed(2)}`
        : `฿${minPrice.toFixed(2)} - ฿${maxPrice.toFixed(2)}`;

    return (
        <Card className="flex flex-col h-full overflow-hidden transition-shadow duration-300 hover:shadow-lg">
            {item.imageUrl && (
                <div className="relative w-full aspect-[4/3]">
                    <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        data-ai-hint="food meal"
                        onError={(e) => { e.currentTarget.src = 'https://placehold.co/400x300.png'; }}
                    />
                </div>
            )}
            <CardHeader>
                <CardTitle className="font-headline text-xl">{item.name}</CardTitle>
            </CardHeader>
            <CardContent className="flex-grow space-y-2">
                <p className="text-muted-foreground text-sm">{item.description}</p>
                {item.variations.length > 1 && (
                    <div className="pt-2">
                        {item.variations.map(v => (
                            <div key={v.id} className="flex justify-between items-center text-sm">
                                <span>{v.name}</span>
                                <span className="font-price text-base">฿{v.price.toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
            <CardFooter className="flex justify-between items-center mt-auto">
                <p className="font-price text-2xl text-accent font-bold">{displayPrice}</p>
                <Button>
                    <Plus className="mr-2 h-4 w-4" /> Add
                </Button>
            </CardFooter>
        </Card>
    );
}
