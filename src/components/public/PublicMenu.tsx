
'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import type { Restaurant, MenuItem, ToppingGroup, CartItem, CartItemChoice } from '@/lib/types';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { PublicMenuItem } from '@/components/public/PublicMenuItem';
import { CategoryFilters } from '@/components/public/CategoryFilters';
import { ItemDetailModal } from '@/components/public/ItemDetailModal';
import { Cart } from '@/components/public/Cart';

export function PublicMenu({ restaurant }: { restaurant: Restaurant }) {
  const [cart, setCart] = useLocalStorage<CartItem[]>(`cart-${restaurant.id}`, []);
  const [activeCategory, setActiveCategory] = useState('All');
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);

  const categories = useMemo(() => {
    const allCategories = restaurant.menu.menu_categories.map(c => c.name);
    return ['All', ...[...new Set(allCategories)]];
  }, [restaurant.menu.menu_categories]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'All') {
      return restaurant.menu.menu_categories.flatMap(c => c.products);
    }
    const category = restaurant.menu.menu_categories.find(c => c.name === activeCategory);
    return category ? category.products : [];
  }, [activeCategory, restaurant.menu.menu_categories]);

  const handleAddToCart = (itemToAdd: Omit<CartItem, 'uniqueId'>) => {
    setCart(prevCart => {
      const newCart = [...prevCart];
      const uniqueId = `${itemToAdd.id}-${itemToAdd.variationId}-${JSON.stringify(itemToAdd.selectedChoices)}`;
      const existingItemIndex = newCart.findIndex(item => item.uniqueId === uniqueId);

      if (existingItemIndex > -1) {
        newCart[existingItemIndex].quantity += itemToAdd.quantity;
      } else {
        newCart.push({ ...itemToAdd, uniqueId });
      }
      return newCart;
    });
  };

  const handleUpdateQuantity = (uniqueId: string, newQuantity: number) => {
    setCart(prevCart => {
      if (newQuantity <= 0) {
        return prevCart.filter(item => item.uniqueId !== uniqueId);
      }
      return prevCart.map(item => item.uniqueId === uniqueId ? { ...item, quantity: newQuantity } : item);
    });
  };
  
  const allChoiceGroups = restaurant.menu.toppings || [];

  return (
    <>
      <div className="container mx-auto px-4 py-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold font-headline text-primary">{restaurant.restaurant_name}</h1>
          <p className="text-muted-foreground mt-2">{restaurant.cuisine}</p>
        </header>

        <CategoryFilters 
          categories={categories}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
        />
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <main className="md:col-span-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {filteredItems.map(item => (
                        <PublicMenuItem key={item.id} item={item} onOpenModal={() => setModalItem(item)} />
                    ))}
                </div>
            </main>
            <aside className="md:col-span-4">
               <Cart cart={cart} onUpdateQuantity={handleUpdateQuantity} restaurant={restaurant} />
            </aside>
        </div>

      </div>
      <ItemDetailModal 
        isOpen={!!modalItem}
        onOpenChange={(isOpen) => !isOpen && setModalItem(null)}
        item={modalItem}
        allChoiceGroups={allChoiceGroups}
        onAddToCart={handleAddToCart}
      />
    </>
  );
}
