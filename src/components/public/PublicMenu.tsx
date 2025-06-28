
'use client';

import type { Restaurant, MenuCategory, ProductVariation } from '@/lib/types';
import Image from 'next/image';

interface PublicMenuProps {
    restaurant: Restaurant;
}

const getDisplayPrice = (variations: ProductVariation[]) => {
    if (!variations || variations.length === 0) return '';
    const prices = variations.map(v => v.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    if (minPrice === maxPrice) {
        return `฿${minPrice.toFixed(2)}`;
    }
    return `From ฿${minPrice.toFixed(2)}`;
};

export function PublicMenu({ restaurant }: PublicMenuProps) {
    const visibleCategories = restaurant.menu.menu_categories.filter(c => c.visible && c.products.length > 0);

    return (
        <div className="max-w-4xl mx-auto bg-white min-h-screen">
            <header className="p-4 md:p-8 text-center border-b">
                <h1 className="text-4xl font-bold font-headline">{restaurant.restaurant_name}</h1>
                <p className="text-muted-foreground mt-2">{restaurant.cuisine}</p>
            </header>

            <div className="p-4 md:p-8">
                {visibleCategories.map(category => (
                    <section key={category.id} id={category.id} className="mb-12">
                        <h2 className="text-3xl font-bold font-headline mb-6 border-b pb-2">{category.name}</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {category.products.map(item => (
                                <div key={item.id} className="flex gap-4">
                                    <div className="flex-shrink-0">
                                        <Image
                                            src={item.imageUrl || 'https://placehold.co/150x150.png'}
                                            alt={item.name}
                                            width={150}
                                            height={150}
                                            className="rounded-lg object-cover w-[100px] h-[100px] md:w-[150px] md:h-[150px]"
                                            data-ai-hint="food meal"
                                        />
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg font-semibold font-headline">{item.name}</h3>
                                        {item.description && <p className="text-muted-foreground text-sm mt-1">{item.description}</p>}
                                        <p className="font-price font-bold mt-2">{getDisplayPrice(item.variations)}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
             <footer className="text-center p-8 border-t text-muted-foreground">
                <p>&copy; {new Date().getFullYear()} {restaurant.restaurant_name}. Powered by MenuPro.</p>
            </footer>
        </div>
    );
}
