'use client';

import type { MenuItem } from '@/lib/types';
import { MenuItemCard } from './MenuItemCard';

interface MenuListProps {
  items: MenuItem[];
}

export function MenuList({ items }: MenuListProps) {
  if (items.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <p>No items in this section.</p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {items.map((item) => (
        <MenuItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}
