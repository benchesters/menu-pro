'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Restaurant, MenuItem, ToppingGroup, ProductVariation, CartItem } from '@/lib/types';
import { StorefrontCategorySlider } from './StorefrontCategorySlider';
import { StorefrontItem } from './StorefrontItem';
import { StorefrontCart } from './StorefrontCart';
import { StorefrontItemModal } from './StorefrontItemModal';
import { StorefrontViewCartButton } from './StorefrontViewCartButton';
import { categorizeFoods, foodHasOptions, hasMissingMandatoryOptions } from '@/lib/storefront-utils';
import { Input } from '@/components/ui/input';
import { Search, X, Phone, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TopBar } from './TopBar';
import { cn } from '@/lib/utils';

interface StorefrontProps {
  restaurant: Restaurant;
}

export function Storefront({ restaurant }: StorefrontProps) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [modalSelections, setModalSelections] = useState<Record<number, string[]>>({});
  const [modalVariation, setModalVariation] = useState<ProductVariation | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('');

  const categorizedFoods = useMemo(() => categorizeFoods(restaurant.menu.menu_categories || []), [restaurant.menu.menu_categories]);
  const allItems = useMemo(() => restaurant.menu.menu_categories.flatMap(cat => cat.products), [restaurant.menu.menu_categories]);


  useEffect(() => {
    if (categorizedFoods.length > 0 && !searchQuery) {
      setActiveSection(categorizedFoods[0][0]);
    }
  }, [categorizedFoods, searchQuery]);
  
  // Scroll tracking for active section
  useEffect(() => {
    if (searchQuery) return; // Disable scroll tracking during search

    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const offset = 150; 
      
      for (const [category] of categorizedFoods) {
        const section = document.getElementById(category);
        if (section) {
          const { offsetTop, offsetHeight } = section;
          if (scrollPosition >= offsetTop - offset && scrollPosition < offsetTop + offsetHeight - offset) {
            setActiveSection(category);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [categorizedFoods, searchQuery]);

  const searchResults = useMemo(() => {
    if (!searchQuery) return [];
    const lowerCaseQuery = searchQuery.toLowerCase();
    return allItems.filter(
      (item) =>
        item.name.toLowerCase().includes(lowerCaseQuery) ||
        item.description.toLowerCase().includes(lowerCaseQuery)
    );
  }, [searchQuery, allItems]);
  
  const handleOpenModal = (item: MenuItem) => {
    const existingCartItem = cartItems.find(cartItem => cartItem.id === item.id);
    
    setModalItem(item);
    setModalQuantity(existingCartItem?.quantity || 1);
    setModalSelections(existingCartItem?.selections ? JSON.parse(JSON.stringify(existingCartItem.selections)) : {});
    if (item.variations.length > 0) {
      const initialVariation = existingCartItem 
        ? item.variations.find(v => v.id === existingCartItem.variationId) || item.variations[0]
        : item.variations[0];
      setModalVariation(initialVariation);
    }
  };

  const handleCloseModal = () => {
    setModalItem(null);
    setModalVariation(null);
    setModalSelections({});
  };

  const addItemToCartFromModal = () => {
    if (!modalItem || !modalVariation) return;

    const basePrice = modalVariation.price;
    let additionalPrice = 0;
    const selectedChoices: Record<string, string[]> = {};

    const toppingGroups = modalVariation.topping_ids
      .map(id => restaurant.menu.toppings?.find(g => g.id === id))
      .filter((g): g is ToppingGroup => !!g);

    for (const group of toppingGroups) {
      const selectionsForGroup = modalSelections[group.id] || [];
      if (selectionsForGroup.length > 0) {
        selectedChoices[group.name] = [];
        for (const optionName of selectionsForGroup) {
          const option = group.options.find(opt => opt.name === optionName);
          if (option) {
            additionalPrice += option.price;
            selectedChoices[group.name].push(option.name);
          }
        }
      }
    }

    const uniqueId = `${modalItem.id}-${modalVariation.id}-${JSON.stringify(modalSelections)}`;
    const existingItemIndex = cartItems.findIndex(item => item.uniqueId === uniqueId);
    
    if (existingItemIndex > -1) {
      const updatedCart = [...cartItems];
      updatedCart[existingItemIndex].quantity = modalQuantity;
      setCartItems(updatedCart);
    } else {
      const newCartItem: CartItem = {
        uniqueId,
        id: modalItem.id,
        name: modalItem.name,
        quantity: modalQuantity,
        totalPrice: basePrice + additionalPrice,
        variationId: modalVariation.id,
        variationName: modalVariation.name,
        selectedChoices,
      };
      setCartItems([...cartItems, newCartItem]);
    }
    handleCloseModal();
  };
  
  const handleAddItemDirectly = (item: MenuItem) => {
    if (!item.variations || item.variations.length === 0 || foodHasOptions(item)) return;
    const variation = item.variations[0];

    const uniqueId = `${item.id}-${variation.id}-{}`; 
    
    const existingItemIndex = cartItems.findIndex(cartItem => cartItem.uniqueId === uniqueId);

    if (existingItemIndex > -1) {
      const newCart = [...cartItems];
      newCart[existingItemIndex].quantity += 1;
      setCartItems(newCart);
    } else {
      const newCartItem: CartItem = {
        uniqueId,
        id: item.id,
        name: item.name,
        quantity: 1,
        totalPrice: variation.price,
        variationId: variation.id,
        variationName: variation.name,
        selectedChoices: {},
      };
      setCartItems([...cartItems, newCartItem]);
    }
  };


  const adjustQuantity = (uniqueId: string, change: number) => {
    setCartItems(currentCart => {
      const itemIndex = currentCart.findIndex(item => item.uniqueId === uniqueId);
      if (itemIndex === -1) return currentCart;
  
      const newQuantity = currentCart[itemIndex].quantity + change;
  
      if (newQuantity <= 0) {
        return currentCart.filter((_, i) => i !== itemIndex);
      }
  
      return currentCart.map((item, i) =>
        i === itemIndex ? { ...item, quantity: newQuantity } : item
      );
    });
  };

  const isAddToCartDisabled = useMemo(() => {
    if (!modalItem || !modalVariation) return true;
    const toppingGroups = modalVariation.topping_ids
        .map(id => restaurant.menu.toppings?.find(g => g.id === id))
        .filter((g): g is ToppingGroup => !!g);

    return hasMissingMandatoryOptions(modalSelections, toppingGroups);
  }, [modalItem, modalVariation, modalSelections, restaurant.menu.toppings]);
  
  const { itemQuantities, simpleItemUniqueIds } = useMemo(() => {
    const quantities = new Map<string, number>();
    const uniqueIds = new Map<string, string>();
    const itemObjects = new Map<string, MenuItem>();
    allItems.forEach(item => itemObjects.set(item.id, item));

    cartItems.forEach(cartItem => {
      quantities.set(cartItem.id, (quantities.get(cartItem.id) || 0) + cartItem.quantity);
      
      const originalItem = itemObjects.get(cartItem.id);
      if (originalItem && !foodHasOptions(originalItem)) {
        uniqueIds.set(cartItem.id, cartItem.uniqueId);
      }
    });

    return { itemQuantities: quantities, simpleItemUniqueIds: uniqueIds };
  }, [cartItems, allItems]);


  const totalCartItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);


  return (
    <>
      <TopBar restaurant={restaurant} cartItemCount={totalCartItems} />
      
      <div className="font-body">
        <header className="pt-4 sm:pt-6 lg:pt-8 px-4 sm:px-6 lg:px-8 max-w-screen-xl mx-auto">
            <h1 className="text-4xl font-extrabold font-headline mb-2">{restaurant.restaurant_name}</h1>
            {restaurant.cuisine && <p className="text-lg text-muted-foreground">{restaurant.cuisine}</p>}
            <div className="flex items-center space-x-4 text-muted-foreground mt-4">
                <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <span>Delivery: {restaurant.schedules?.[0] ? `${restaurant.schedules[0].opening_time} - ${restaurant.schedules[0].closing_time}` : 'Not available'}</span>
                </div>
                {restaurant.phone_number && (
                    <div className="flex items-center gap-2">
                        <Phone className="h-5 w-5 text-primary" />
                        <span>{restaurant.phone_number}</span>
                    </div>
                )}
            </div>
        </header>

        <div className="sticky top-[57px] bg-background/95 backdrop-blur-sm z-20 border-b mt-6">
          <div className="max-w-screen-xl mx-auto flex items-stretch gap-4 px-4 sm:px-6 lg:px-8 h-14">
              <div className="relative flex-shrink-0 w-64 flex items-center">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                      type="text"
                      placeholder="Search in menu..."
                      className="w-full pl-10 rounded-full h-9 text-base"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                      <Button variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full" onClick={() => setSearchQuery('')}>
                          <X className="h-5 w-5" />
                      </Button>
                  )}
              </div>
              <StorefrontCategorySlider
                  categorizedFoods={categorizedFoods}
                  activeSection={activeSection}
              />
          </div>
        </div>

        <div className="max-w-screen-xl mx-auto flex flex-col lg:flex-row gap-8 mt-8">
            <main className="flex-1">
                {searchQuery ? (
                    <div className="space-y-8">
                        <h2 className="section-header mb-4">Found {searchResults.length} results for "{searchQuery}"</h2>
                          <div className="grid md:grid-cols-2 gap-4">
                            {searchResults.map(item => (
                                <StorefrontItem key={item.id} item={item} onOpenModal={handleOpenModal} onAddItemDirectly={handleAddItemDirectly} adjustQuantity={adjustQuantity} quantity={itemQuantities.get(item.id) || 0} simpleItemUniqueId={simpleItemUniqueIds.get(item.id)} />
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="space-y-8">
                    {categorizedFoods.map(([category, items]) => (
                        <section key={category} id={category}>
                        <h2 className="section-header mb-4">{category}</h2>
                        <div className="grid md:grid-cols-2 gap-4">
                            {items.map(item => (
                            <StorefrontItem key={item.id} item={item} onOpenModal={handleOpenModal} onAddItemDirectly={handleAddItemDirectly} adjustQuantity={adjustQuantity} quantity={itemQuantities.get(item.id) || 0} simpleItemUniqueId={simpleItemUniqueIds.get(item.id)} />
                            ))}
                        </div>
                        </section>
                    ))}
                    </div>
                )}
            </main>
            <aside className="w-full lg:w-96 lg:sticky self-start top-[calc(57px+3.5rem)] max-h-[calc(100vh-57px-3.5rem)] flex flex-col">
                <div className="bg-card rounded-lg border border-[#dcdcdc] shadow-[0_2px_5px_rgba(0,0,0,0.1)] h-full flex flex-col">
                    <StorefrontCart cartItems={cartItems} adjustQuantity={adjustQuantity} />
                </div>
            </aside>
        </div>
      </div>
      {modalItem && (
        <StorefrontItemModal
            item={modalItem}
            isOpen={!!modalItem}
            onClose={handleCloseModal}
            addToCart={addItemToCartFromModal}
            quantity={modalQuantity}
            setQuantity={setModalQuantity}
            selectedVariation={modalVariation}
            setSelectedVariation={setModalVariation}
            selections={modalSelections}
            setSelections={setModalSelections}
            toppingGroups={restaurant.menu.toppings || []}
            isAddToCartDisabled={isAddToCartDisabled}
        />
      )}
      <StorefrontViewCartButton cartItems={cartItems} adjustQuantity={adjustQuantity} />
    </>
  );
}
