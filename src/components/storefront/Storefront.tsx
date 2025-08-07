'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { Restaurant, MenuItem, ToppingGroup, ProductVariation, CartItem, MenuCategory } from '@/lib/types';
import { StorefrontCategorySlider } from './StorefrontCategorySlider';
import { StorefrontItem } from './StorefrontItem';
import { StorefrontCart } from './StorefrontCart';
import { StorefrontItemModal } from './StorefrontItemModal';
import { StorefrontViewCartButton } from './StorefrontViewCartButton';
import { categorizeFoods, foodHasOptions, hasMissingMandatoryOptions } from '@/lib/storefront-utils';
import { Input } from '@/components/ui/input';
import { Search, X, Phone, Clock } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { TopBar } from './TopBar';
import { cn } from '@/lib/utils';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useLanguage } from '@/hooks/use-language';
import { useToast } from '@/hooks/use-toast';
import { SessionData } from '@/lib/session';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getRestaurantHeaderDataAction } from '@/lib/actions/restaurant.actions';

interface StorefrontProps {
  restaurant: Restaurant;
  session: SessionData | null;
}

export function Storefront({ restaurant: initialRestaurant, session }: StorefrontProps) {
  const [cartItems, setCartItems] = useLocalStorage<CartItem[]>('menuaid-cart', []);
  const [cartRestaurantId, setCartRestaurantId] = useLocalStorage<number | null>('menuaid-restaurant-id', null);
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [isCartSheetOpen, setIsCartSheetOpen] = useState(false);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [modalSelections, setModalSelections] = useState<Record<number, string[]>>({});
  const [modalVariation, setModalVariation] = useState<ProductVariation | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingCartItemUniqueId, setEditingCartItemUniqueId] = useState<string | null>(null);
  const [modalSpecialInstructions, setModalSpecialInstructions] = useState('');
  const [isConfirmingNewCart, setIsConfirmingNewCart] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [restaurant, setRestaurant] = useState(initialRestaurant);

  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  
  const { language } = useLanguage();
  const { toast } = useToast();

  // Session validation helper
  const validateSession = () => {
    if (!session?.isLoggedIn) {
      toast({
        title: "Login Required",
        description: "Please log in to add items to your cart.",
        variant: "destructive"
      });
      return false;
    }
    return true;
  };

  const categorizedFoods = useMemo(() => categorizeFoods(restaurant.menu.menu_categories || []), [restaurant.menu.menu_categories]);
  const allItems = useMemo(() => restaurant.menu.menu_categories.flatMap(cat => cat.products), [restaurant.menu.menu_categories]);

  useEffect(() => {
    if (categorizedFoods.length > 0 && !searchQuery) {
      setActiveSection(categorizedFoods[0].id);
    }
  }, [categorizedFoods, searchQuery]);

  useEffect(() => {
    const fetchRestaurant = async () => {
        if(cartRestaurantId && cartRestaurantId !== restaurant.id) {
            const newRestaurant = await getRestaurantHeaderDataAction(cartRestaurantId);
            if(newRestaurant) {
                setRestaurant(newRestaurant)
            }
        }
    }
    if (cartRestaurantId) {
        fetchRestaurant();
    }
  }, [cartRestaurantId, restaurant.id]);

  // Social login handler - add this effect
useEffect(() => {
  const handleSocialLogin = async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const socialLogin = urlParams.get('social_login');
    
    if (socialLogin === 'success' && !session?.isLoggedIn) {
      try {
        console.log('Social login detected, syncing session...');
        
        // Get the latest social user
        const response = await fetch('/api/get-latest-social-user');
        const userData = await response.json();
        
        if (userData.email) {
          // Sync the session
          const syncResponse = await fetch('/api/sync-social-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              email: userData.email, 
              restaurantId: restaurant.id 
            }),
          });
          
          if (syncResponse.ok) {
            console.log('Session synced successfully');
            // Remove the social_login parameter and reload
            const url = new URL(window.location.href);
            url.searchParams.delete('social_login');
            window.history.replaceState({}, '', url.toString());
            window.location.reload();
          }
        }
      } catch (error) {
        console.error('Social login sync failed:', error);
      }
    }
  };

  handleSocialLogin();
}, [session?.isLoggedIn, restaurant.id]);

  // Clear cart on logout
  useEffect(() => {
    if (!session?.isLoggedIn && cartItems.length > 0) {
      setCartItems([]);
      setCartRestaurantId(null);
      toast({
        title: "Cart Cleared",
        description: "Your cart has been cleared after logout.",
      });
    }
  }, [session?.isLoggedIn, cartItems.length, setCartItems, setCartRestaurantId, toast]);

  // Validate cart on page load
  useEffect(() => {
    if (cartItems.length > 0 && cartRestaurantId && cartRestaurantId !== restaurant.id) {
      setCartItems([]);
      setCartRestaurantId(null);
      toast({
        title: "Cart Cleared",
        description: "Cart cleared due to restaurant change.",
      });
    }
  }, [restaurant.id, cartRestaurantId, cartItems.length, setCartItems, setCartRestaurantId, toast]);
  
  // Scroll tracking for active section
  useEffect(() => {
    if (searchQuery) return; // Disable scroll tracking during search

    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const offset = 150; 
      
      for (const category of categorizedFoods) {
        const section = document.getElementById(category.id);
        if (section) {
          const { offsetTop, offsetHeight } = section;
          if (scrollPosition >= offsetTop - offset && scrollPosition < offsetTop + offsetHeight - offset) {
            setActiveSection(category.id);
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
        (item.name_th && item.name_th.toLowerCase().includes(lowerCaseQuery)) ||
        item.description.toLowerCase().includes(lowerCaseQuery) ||
        (item.description_th && item.description_th.toLowerCase().includes(lowerCaseQuery))
    );
  }, [searchQuery, allItems]);
  
  const handleOpenModal = (item: MenuItem) => {
     // Add session validation FIRST
     if (!validateSession()) return;

     const action = () => {
        setModalItem(item);
        setModalMode('add');
        setModalQuantity(1);
        setModalSelections({});
        setModalSpecialInstructions('');
        if (item.variations.length > 0) {
          setModalVariation(item.variations[0]);
        }
     }
     
     if (cartRestaurantId && cartRestaurantId !== restaurant.id) {
         setPendingAction(() => action);
         setIsConfirmingNewCart(true);
     } else {
         action();
     }
  };

  const handleOpenModalForEdit = (cartItem: CartItem) => {
    const item = allItems.find(i => i.id === cartItem.id);
    if (!item) return;

    const toppingGroups = restaurant.menu.toppings || [];
    const groupNameToIdMap = new Map(toppingGroups.map(g => [g.name, g.id]));

    const newSelections: Record<number, string[]> = {};
    for (const [groupName, optionNames] of Object.entries(cartItem.selectedChoices)) {
        const groupId = groupNameToIdMap.get(groupName);
        if (groupId) {
            newSelections[groupId] = optionNames;
        }
    }
    setModalSelections(newSelections);

    const variation = item.variations.find(v => v.id === cartItem.variationId) || item.variations[0];
    
    setModalItem(item);
    setModalMode('edit');
    setEditingCartItemUniqueId(cartItem.uniqueId);
    setModalVariation(variation);
    setModalQuantity(cartItem.quantity);
    setModalSpecialInstructions(cartItem.specialInstructions || '');
  };

  const handleCloseModal = () => {
    setModalItem(null);
    setModalVariation(null);
    setModalSelections({});
    setModalSpecialInstructions('');
    setModalMode('add');
    setEditingCartItemUniqueId(null);
  };
  
  const handleCartUpdate = (updatedCart: CartItem[]) => {
    setCartItems(updatedCart);
  }

  const upsertCartItemFromModal = () => {
    // Add session validation FIRST
    if (!validateSession()) return;

    if (!modalItem || !modalVariation) return;

    let updatedCart = [...cartItems];

    if (modalMode === 'edit' && editingCartItemUniqueId) {
      updatedCart = updatedCart.filter(item => item.uniqueId !== editingCartItemUniqueId);
    }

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

    const uniqueId = `${modalItem.id}-${modalVariation.id}-${JSON.stringify(modalSelections)}-${modalSpecialInstructions}`;
    const existingItemIndex = updatedCart.findIndex(item => item.uniqueId === uniqueId);
    
    if (existingItemIndex > -1) {
      const newQuantity = (modalMode === 'edit')
        ? modalQuantity
        : updatedCart[existingItemIndex].quantity + modalQuantity;
      updatedCart[existingItemIndex].quantity = newQuantity;
      handleCartUpdate(updatedCart);
    } else {
      const newCartItem: CartItem = {
        uniqueId,
        id: modalItem.id,
        name: modalItem.name,
        name_th: modalItem.name_th,
        quantity: modalQuantity,
        totalPrice: basePrice + additionalPrice,
        variationId: modalVariation.id,
        variationName: modalVariation.name,
        selectedChoices,
        imageUrl: modalItem.imageUrl,
        specialInstructions: modalSpecialInstructions,
      };
      handleCartUpdate([...updatedCart, newCartItem]);
    }
    setCartRestaurantId(restaurant.id);
    handleCloseModal();
  };
  
  const handleAddItemDirectly = (item: MenuItem) => {
    // Add session validation FIRST
    if (!validateSession()) return;

    const action = () => {
        if (!item.variations || item.variations.length === 0 || foodHasOptions(item)) return;
        const variation = item.variations[0];

        const uniqueId = `${item.id}-${variation.id}-{}-`; 
        
        const existingItemIndex = cartItems.findIndex(cartItem => cartItem.uniqueId === uniqueId);

        if (existingItemIndex > -1) {
          const newCart = [...cartItems];
          newCart[existingItemIndex].quantity += 1;
          handleCartUpdate(newCart);
        } else {
          const newCartItem: CartItem = {
            uniqueId,
            id: item.id,
            name: item.name,
            name_th: item.name_th,
            quantity: 1,
            totalPrice: variation.price,
            variationId: variation.id,
            variationName: variation.name,
            selectedChoices: {},
            imageUrl: item.imageUrl,
          };
          handleCartUpdate([...cartItems, newCartItem]);
        }
        setCartRestaurantId(restaurant.id);
    };
    
    if (cartRestaurantId && cartRestaurantId !== restaurant.id) {
        setPendingAction(() => action);
        setIsConfirmingNewCart(true);
    } else {
        action();
    }
  };

  const adjustQuantity = (uniqueId: string, change: number) => {
    const updatedCart = cartItems.map(item => {
        if (item.uniqueId === uniqueId) {
            return { ...item, quantity: item.quantity + change };
        }
        return item;
    }).filter(item => item.quantity > 0);

    if (updatedCart.length === 0) {
        setCartRestaurantId(null);
    }
    handleCartUpdate(updatedCart);
  };

  const handleConfirmNewCart = () => {
    setCartItems([]);
    setCartRestaurantId(restaurant.id);
    if (pendingAction) {
        pendingAction();
    }
    setIsConfirmingNewCart(false);
    setPendingAction(null);
  };

  const isAddToCartDisabled = useMemo(() => {
    if (!modalItem || !modalVariation) return true;
    const toppingGroups = modalVariation.topping_ids
        .map(id => restaurant.menu.toppings?.find(g => g.id === id))
        .filter((g): g is ToppingGroup => !!g);

    return hasMissingMandatoryOptions(modalSelections, toppingGroups);
  }, [modalItem, modalVariation, modalSelections, restaurant.menu.toppings]);
  
  const { itemQuantities, simpleItemUniqueIds } = useMemo(() => {
    if (cartRestaurantId !== restaurant.id) {
        return { itemQuantities: new Map(), simpleItemUniqueIds: new Map() };
    }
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
  }, [cartItems, allItems, cartRestaurantId, restaurant.id]);

  const totalCartItems = (cartRestaurantId === restaurant.id) ? cartItems.reduce((sum, item) => sum + item.quantity, 0) : 0;

  return (
    <>
      <AlertDialog open={isConfirmingNewCart} onOpenChange={setIsConfirmingNewCart}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Start a new cart?</AlertDialogTitle>
                <AlertDialogDescription>
                    You have items in your cart from a different restaurant. Would you like to clear your current cart and start a new one here?
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setPendingAction(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmNewCart} className={buttonVariants({ variant: "destructive" })}>
                    New Cart
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet open={isCartSheetOpen} onOpenChange={setIsCartSheetOpen}>
        <SheetContent side="bottom" className="h-screen flex flex-col p-0 lg:hidden">
            <StorefrontCart cartItems={cartRestaurantId === restaurant.id ? cartItems : []} adjustQuantity={adjustQuantity} onEditItem={handleOpenModalForEdit} toppingGroups={restaurant.menu.toppings || []}/>
        </SheetContent>
      </Sheet>

      <TopBar 
        restaurant={restaurant} 
        cartItemCount={totalCartItems} 
        onCartClick={() => setIsCartSheetOpen(true)} 
        isLoggedIn={session?.isLoggedIn}
        username={session?.username}
      />
      
      {isMobileSearchOpen && (
        <div className="lg:hidden fixed top-0 left-0 right-0 bg-white z-50 p-4 border-b shadow-md">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                    type="text"
                    placeholder="Search in menu..."
                    className="w-full pl-10 rounded-full h-10 text-base"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus
                />
                <Button variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full" onClick={() => {
                    setIsMobileSearchOpen(false);
                    setSearchQuery('');
                }}>
                    <X className="h-5 w-5" />
                </Button>
            </div>
        </div>
      )}

      <div className="font-body">
        <header className="pt-4 sm:pt-6 lg:pt-8 px-4 sm:px-6 lg:px-8 max-w-screen-xl mx-auto">
            <h1 className="text-4xl font-extrabold font-headline mb-2">{language === 'th' && restaurant.restaurant_name_th ? restaurant.restaurant_name_th : restaurant.restaurant_name}</h1>
            {restaurant.cuisine && <p className="text-lg text-muted-foreground">{language === 'th' && restaurant.cuisine_th ? restaurant.cuisine_th : restaurant.cuisine}</p>}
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

        <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-20 border-b h-16">
          <div className="max-w-screen-xl mx-auto flex items-stretch gap-4 px-4 sm:px-6 lg:px-8 h-full">
              <div className="flex items-center">
                  {/* Desktop Search Input */}
                  <div className="relative flex-shrink-0 w-64 items-center hidden lg:flex">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                          type="text"
                          placeholder="Search in menu..."
                          className="w-full pl-10 rounded-full h-10 text-base"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      {searchQuery && (
                          <Button variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full" onClick={() => setSearchQuery('')}>
                              <X className="h-5 w-5" />
                          </Button>
                      )}
                  </div>
                  {/* Mobile Search Toggle */}
                  <div className="flex items-center lg:hidden">
                      <Button
                          variant="ghost"
                          className="rounded-full w-10 h-10 p-0 border bg-white"
                          onClick={() => setIsMobileSearchOpen(prev => !prev)}
                      >
                          <Search className="h-5 w-5 text-muted-foreground" />
                      </Button>
                  </div>
              </div>

              <StorefrontCategorySlider
                  categorizedFoods={categorizedFoods}
                  activeSection={activeSection}
                  onSectionSelect={setActiveSection}
              />
          </div>
        </div>

        <div className="max-w-screen-xl mx-auto flex flex-col lg:flex-row gap-8 mt-8 px-4 sm:px-6 lg:px-8">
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
                    {categorizedFoods.map((category) => (
                        <section key={category.id} id={category.id}>
                        <h2 className="section-header mb-4">{language === 'th' && category.name_th ? category.name_th : category.name}</h2>
                        <div className="grid md:grid-cols-2 gap-4">
                            {category.products.map(item => (
                            <StorefrontItem key={item.id} item={item} onOpenModal={handleOpenModal} onAddItemDirectly={handleAddItemDirectly} adjustQuantity={adjustQuantity} quantity={itemQuantities.get(item.id) || 0} simpleItemUniqueId={simpleItemUniqueIds.get(item.id)} />
                            ))}
                        </div>
                        </section>
                    ))}
                    </div>
                )}
            </main>
            <aside className="w-full lg:w-96 lg:sticky self-start top-24 max-h-[calc(100vh-8rem)] hidden lg:flex flex-col">
                <div className="bg-card rounded-lg border border-[#dcdcdc] shadow-[0_2px_5px_rgba(0,0,0,0.1)] flex-1 flex flex-col min-h-0">
                    <StorefrontCart cartItems={cartRestaurantId === restaurant.id ? cartItems : []} adjustQuantity={adjustQuantity} onEditItem={handleOpenModalForEdit} toppingGroups={restaurant.menu.toppings || []} />
                </div>
            </aside>
        </div>
      </div>
      {modalItem && (
        <StorefrontItemModal
            item={modalItem}
            isOpen={!!modalItem}
            onClose={handleCloseModal}
            addToCart={upsertCartItemFromModal}
            quantity={modalQuantity}
            setQuantity={setModalQuantity}
            selectedVariation={modalVariation}
            setSelectedVariation={setModalVariation}
            selections={modalSelections}
            setSelections={setModalSelections}
            toppingGroups={restaurant.menu.toppings || []}
            isAddToCartDisabled={isAddToCartDisabled}
            mode={modalMode}
            specialInstructions={modalSpecialInstructions}
            setSpecialInstructions={setModalSpecialInstructions}
        />
      )}
      <StorefrontViewCartButton cartItems={cartRestaurantId === restaurant.id ? cartItems : []} onCartClick={() => setIsCartSheetOpen(true)} />
    </>
  );
}