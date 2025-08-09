
// This is the shape the frontend components will use.
// It's transformed from the raw DB product data.
export interface MenuItem {
  id: string;
  name: string;
  name_th: string;
  description: string;
  description_th: string;
  price: number; // Kept for display/export of first variation, variations is source of truth
  variations: ProductVariation[];
  imageUrl: string;
  restaurantId: number;
  sectionId: string;
  topping_ids: number[];
  deletedAt?: string;
}

export interface ProductVariation {
    id: number;
    name: string;
    code: string;
    remote_code: string;
    container_price: number;
    price: number;
    price_before_discount: number;
    topping_ids: number[];
    topping_properties: any[];
    unit_pricing: null | any;
    total_price: number;
    dietary_attributes: object;
}

export interface UserAddress {
  id: string;
  address: string;
  unit?: string;
  roomNumber?: string;
  postcode: string;
  type: 'home' | 'work' | 'other';
  isDefault?: boolean;
  label?: string;
  latitude?: number;
  longitude?: number;
}

// Raw product structure from the database based on user-provided schema
export interface Product {
    id: number;
    restaurant_url: string;
    section: string;
    food_name: string;
    description: string;
    food_image_filename: string;
    food_image_url: string;
    variations: ProductVariation[];
    section_th: string;
    food_name_th: string;
    description_th: string;
    deletedAt?: string;
}

export interface MenuCategory {
    id: string;
    name: string;
    name_th: string;
    products: MenuItem[];
    visible: boolean;
}

export interface MenuSection {
  name: string;
  name_th?: string;
  visible: boolean;
  hide_reason?: {
    reason: string;
    notes?: string;
    timestamp: string;
  };
}

export interface ToppingOption {
  id: number;
  product_id: number;
  name: string;
  name_th: string;
  description: string;
  description_th: string;
  price: number;
}

export interface ToppingGroup {
  id: number;
  name: string;
  name_th: string;
  description: string;
  description_th: string;
  quantity_minimum: number;
  quantity_maximum: number;
  options: ToppingOption[];
  deletedAt?: string;
}

export interface ClientDetails {
    isLive: boolean;
    isApproved?: boolean;
    contactName: string;
    contactEmail: string;
    subscription: {
        amount: number;
        frequency: 'monthly' | 'annual';
        lengthInMonths: number;
    };
    deletedAt?: string;
}

export interface Restaurant {
    _id: string;
    id: number;
    restaurant_name: string;
    restaurant_name_th: string;
    restaurant_image?: string;
    schedules: { opening_time: string; closing_time: string }[];
    menu: {
        menu_categories: MenuCategory[];
        menu_sections?: MenuSection[];
        toppings?: ToppingGroup[];
    };
    menuImportUrl?: string;
    choiceGroupImportUrl?: string;
    translationsImportUrl?: string;
    contact_email?: string;
    phone_number?: string;
    street_address?: string;
    street_address_th?: string;
    city?: string;
    city_th?: string;
    postal_code?: string;
    cuisine?: string;
    cuisine_th?: string;
    clientDetails?: ClientDetails;
}

export interface CartItem {
  uniqueId: string; // A unique identifier for this specific combination of item, variation, choices and instructions
  id: string;
  name: string;
  name_th: string;
  quantity: number;
  totalPrice: number; // Price of one unit with selected options
  variationId: number;
  variationName: string;
  selectedChoices: { [groupName: string]: string[] };
  imageUrl?: string;
  specialInstructions?: string;
}
