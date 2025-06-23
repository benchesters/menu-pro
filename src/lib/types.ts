import type { ObjectId } from "mongodb";

// This is the shape the frontend components will use.
// It's transformed from the raw DB product data.
export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string; // The category name (e.g., "Pizzas")
  imageUrl: string;
  restaurantId: number;
  categoryId: string;
}

// Raw product structure from the database
export interface Product {
    _id: ObjectId;
    id: string;
    name: string;
    description: string;
    file_path: string | null;
    product_variations: {
        _id: ObjectId;
        id: string;
        name: string;
        price: number;
    }[];
}

export interface MenuCategory {
    id: string;
    name: string;
    products: (Product[] | MenuItem[]); // Can hold raw or transformed products
}

export interface Restaurant {
    _id: ObjectId;
    id: number;
    restaurant_name: string;
    restaurant_name_th: string;
    schedules: { opening_time: string; closing_time: string }[];
    menu: {
        menu_categories: MenuCategory[];
    };
}
