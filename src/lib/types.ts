import type { ObjectId } from "mongodb";

// This is the shape the frontend components will use.
// It's transformed from the raw DB product data.
export interface MenuItem {
  id: string;
  name: string;
  name_th: string;
  description: string;
  description_th: string;
  price: number;
  category: string; // The category name (e.g., "Pizzas")
  imageUrl: string;
  restaurantId: number;
  categoryId: string;
}

export interface ProductVariation {
    id: number;
    price: number;
}

// Raw product structure from the database based on user-provided schema
export interface Product {
    id: number;
    food_name: string;
    food_name_th: string;
    description: string;
    section: string;
    food_image_url: string;
    variations: ProductVariation[];
    description_th: string;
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
