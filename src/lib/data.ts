import type { MenuItem } from './types';

let menuItems: MenuItem[] = [
  {
    id: 'promo-1',
    name: 'Buy Beef Burgers Get Free Nashville Chicken Sandwich No Side Order',
    description: 'Buy beef burgers get free pork burgers ( no side order )',
    price: 280,
    category: 'Buy1 Get 1 Promotion',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 'promo-2',
    name: 'Buy Smoke Bar B Q Ribs Full Rack No Side Order Get Free Garlic Wings No Side Order',
    description: '1 serving',
    price: 496.8,
    category: 'Buy1 Get 1 Promotion',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 'promo-3',
    name: 'Buy Big Bourbon St. Pizza Get 1 Small Havaian Pizza',
    description: 'Buy Big Bourbon St. Pizza Get 1 Small Havaian Pizza',
    price: 407.2,
    category: 'Buy1 Get 1 Promotion',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: 'promo-4',
    name: 'Buy carrot cake get free pumpkin carrots cake.',
    description: 'Buy carrot cake get free pumpkin carrots cake.',
    price: 100,
    category: 'Buy1 Get 1 Promotion',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: '1',
    name: 'Margherita Pizza',
    description: 'Classic pizza with fresh mozzarella, tomatoes, and basil.',
    price: 12.99,
    category: 'Pizzas',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: '2',
    name: 'Caesar Salad',
    description: 'Crisp romaine lettuce with Caesar dressing, croutons, and Parmesan cheese.',
    price: 8.50,
    category: 'Salads',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: '3',
    name: 'Spaghetti Carbonara',
    description: 'Pasta with eggs, cheese, pancetta, and black pepper.',
    price: 15.00,
    category: 'Classic Pastas',
    imageUrl: 'https://placehold.co/100x100.png',
  },
    {
    id: '4',
    name: 'Tiramisu',
    description: 'Coffee-flavoured Italian dessert.',
    price: 7.00,
    category: 'Desserts',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: '5',
    name: 'Bruschetta',
    description: 'Grilled bread topped with garlic, olive oil, and tomato.',
    price: 6.50,
    category: 'Appetizers',
    imageUrl: 'https://placehold.co/100x100.png',
  },
  {
    id: '6',
    name: 'Lemonade',
    description: 'Freshly squeezed lemonade.',
    price: 3.50,
    category: 'Drinks',
    imageUrl: 'https://placehold.co/100x100.png',
  },
];

// Simulate network delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function getMenuItems(): Promise<MenuItem[]> {
  await delay(200);
  return JSON.parse(JSON.stringify(menuItems));
}

export async function getUniqueCategories(): Promise<string[]> {
  await delay(100);
  const categories = new Set(menuItems.map(item => item.category));
  return Array.from(categories);
}

export async function addMenuItem(item: Omit<MenuItem, 'id'>): Promise<MenuItem> {
  await delay(500);
  const newItem: MenuItem = {
    id: (Math.random() * 10000).toString(),
    ...item,
  };
  menuItems.push(newItem);
  return newItem;
}

export async function updateMenuItem(id: string, data: Partial<Omit<MenuItem, 'id'>>): Promise<MenuItem | null> {
  await delay(300);
  const itemIndex = menuItems.findIndex(item => item.id === id);
  if (itemIndex === -1) {
    return null;
  }
  menuItems[itemIndex] = { ...menuItems[itemIndex], ...data };
  return menuItems[itemIndex];
}

export async function deleteMenuItem(id: string): Promise<{ success: boolean }> {
  await delay(500);
  const initialLength = menuItems.length;
  menuItems = menuItems.filter(item => item.id !== id);
  return { success: menuItems.length < initialLength };
}
