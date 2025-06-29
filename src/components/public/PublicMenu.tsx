
'use client';

import { useState, useMemo } from 'react';
import type { Restaurant } from '@/lib/types';
import { PublicMenuItem } from './PublicMenuItem';
import { CategoryFilters } from '@/components/menu/CategoryFilters';

interface PublicMenuProps {
  restaurant: Restaurant;
}

const ALL_CATEGORIES = 'All';

export function PublicMenu({ restaurant }: PublicMenuProps) {
  const [activeCategory, setActiveCategory] = useState(ALL_CATEGORIES);

  const categories = useMemo(() => {
    const allCats = restaurant.menu.menu_categories
      .filter(cat => cat.products.length > 0 && cat.visible)
      .map(cat => cat.name);
    return [ALL_CATEGORIES, ...new Set(allCats)];
  }, [restaurant.menu.menu_categories]);

  const filteredItems = useMemo(() => {
    if (activeCategory === ALL_CATEGORIES) {
      return restaurant.menu.menu_categories
        .filter(cat => cat.visible)
        .flatMap(cat => cat.products);
    }
    const category = restaurant.menu.menu_categories.find(c => c.name === activeCategory);
    return category ? category.products : [];
  }, [activeCategory, restaurant.menu.menu_categories]);

  return (
    <div className="bg-gray-50 min-h-screen font-body">
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
            <h1 className="text-3xl font-bold font-headline text-center text-primary">{restaurant.restaurant_name}</h1>
            {restaurant.cuisine && <p className="text-center text-muted-foreground mt-1">{restaurant.cuisine}</p>}
        </div>
      </header>
      
      <main className="container mx-auto px-4 py-8">
        <CategoryFilters 
            categories={categories}
            activeCategory={activeCategory}
            setActiveCategory={setActiveCategory}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map(item => (
                <PublicMenuItem key={item.id} item={item} />
            ))}
        </div>
        {filteredItems.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-lg">No items found in this category.</p>
          </div>
        )}
      </main>

      <footer className="bg-white mt-12 py-6 border-t">
        <div className="container mx-auto px-4 text-center text-muted-foreground text-sm">
            <p>&copy; {new Date().getFullYear()} {restaurant.restaurant_name}. All Rights Reserved.</p>
        </div>
      </footer>
    </div>
  );
}
