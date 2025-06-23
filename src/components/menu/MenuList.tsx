'use client';

import type { MenuItem } from '@/lib/types';
import { useState, useMemo } from 'react';
import { MenuItemCard } from './MenuItemCard';
import { CategoryFilters } from './CategoryFilters';

interface MenuListProps {
  initialItems: MenuItem[];
}

export function MenuList({ initialItems }: MenuListProps) {
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = useMemo(() => {
    const allCategories = initialItems.map((item) => item.category);
    return ['All', ...Array.from(new Set(allCategories))];
  }, [initialItems]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'All') {
      return initialItems;
    }
    return initialItems.filter((item) => item.category === activeCategory);
  }, [initialItems, activeCategory]);

  return (
    <div>
      <CategoryFilters
        categories={categories}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
      />
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((item) => (
            <MenuItemCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          <p>No items found for '{activeCategory}'.</p>
        </div>
      )}
    </div>
  );
}
