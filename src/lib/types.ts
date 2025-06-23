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

export interface ProductVariation {
    _id: ObjectId;
    id: string;
    name: string;
    price: number;
}

// Raw product structure from the database
export interface Product {
    _id: ObjectId;
    id: number;
    name: string;
    description: string;
    section: string;
    file_path: string | null;
    product_variations: ProductVariation[];
}

export interface MenuCategory {
    id: string;
    name: string;
    products: MenuItem[];
}

export interface Restaurant {
    _id: ObjectId;
    id: number;
    restaurant_name: string;
    restaurant_name_th: string;
    schedules: { opening_time: string; closing_time: string }[];
    menu: {
        // This is the structure of the data AFTER transformation in getRestaurantData
        menu_categories: MenuCategory[];
    };
}
