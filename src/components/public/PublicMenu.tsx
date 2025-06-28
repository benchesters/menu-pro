
'use client';

import type { Restaurant, MenuItem as MenuItemType } from '@/lib/types';
import Image from 'next/image';
import { Card } from '@/components/ui/card';

interface PublicMenuProps {
  restaurant: Restaurant;
}

export function PublicMenu({ restaurant }: PublicMenuProps) {
  const visibleCategories = restaurant.menu.menu_categories.filter(c => c.visible && c.products.length > 0);

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 md:p-8 font-body">
      <header className="text-center mb-10">
        <h1 className="text-5xl font-bold font-headline text-gray-800">{restaurant.restaurant_name}</h1>
        {restaurant.restaurant_name_th && <h2 className="text-3xl font-headline text-gray-600 mt-2">{restaurant.restaurant_name_th}</h2>}
        {restaurant.cuisine && <p className="text-lg text-muted-foreground mt-3">{restaurant.cuisine}</p>}
      </header>

      <div className="space-y-12">
        {visibleCategories.map(category => (
          <section key={category.id} id={category.id}>
            <h2 className="text-3xl font-bold font-headline text-primary mb-6 pb-2 border-b-2 border-accent">{category.name}</h2>
            <div className="grid gap-6">
              {category.products.map(item => (
                <MenuItem key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))}
      </div>
       <footer className="text-center mt-16 text-sm text-muted-foreground">
            <p>Powered by MenuPro</p>
        </footer>
    </div>
  );
}

function MenuItem({ item }: { item: MenuItemType }) {
    const displayPrice = () => {
        if (!item.variations || item.variations.length === 0) {
            return 'N/A';
        }
        if (item.variations.length === 1) {
            return item.variations[0].price.toFixed(2);
        }
        const prices = item.variations.map(v => v.price);
        const minPrice = Math.min(...prices);
        return `${minPrice.toFixed(2)}+`;
    };

    return (
        <Card className="flex flex-col md:flex-row overflow-hidden shadow-md hover:shadow-lg transition-shadow duration-300 bg-card">
            {item.imageUrl && (
                <div className="md:w-48 flex-shrink-0 h-48 md:h-auto relative">
                    <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        className="object-cover"
                        data-ai-hint="food meal"
                    />
                </div>
            )}
            <div className="p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-start gap-4">
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">{item.name}</h3>
                        {item.name_th && <h4 className="text-lg text-gray-600">{item.name_th}</h4>}
                    </div>
                    <p className="text-xl font-bold font-price text-accent whitespace-nowrap">฿{displayPrice()}</p>
                </div>
                <p className="text-muted-foreground mt-2 flex-grow">{item.description}</p>
                 {item.variations.length > 1 && (
                    <div className="mt-4 pt-3 border-t border-dashed">
                        {item.variations.map(v => (
                             <div key={v.id} className="flex justify-between text-sm">
                                <span>{v.name}</span>
                                <span className="font-price text-muted-foreground">฿{v.price.toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </Card>
    );
}
