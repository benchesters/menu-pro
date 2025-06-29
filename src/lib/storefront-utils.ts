
import type { MenuItem, MenuCategory, ToppingGroup, ProductVariation } from '@/lib/types';

export function categorizeFoods(menuCategories: MenuCategory[]): [string, MenuItem[]][] {
    if (!menuCategories) return [];
    
    const categoryMap = new Map<string, MenuItem[]>();
    
    menuCategories.forEach(category => {
        if (category.visible && category.products.length > 0) {
            categoryMap.set(category.name, category.products);
        }
    });

    return Array.from(categoryMap.entries());
}

export function getLowestPrice(variations: ProductVariation[]): number {
  if (!variations || variations.length === 0) {
    return 0;
  }
  return variations.reduce((min, v) => (v.price < min ? v.price : min), variations[0].price);
}

export function foodHasOptions(item: MenuItem): boolean {
  if (!item) return false;
  
  // Has options if there are multiple variations to choose from
  if (item.variations.length > 1) {
    return true;
  }
  
  // Has options if there are any choice groups attached
  if (item.topping_ids && item.topping_ids.length > 0) {
    return true;
  }

  return false;
}


export function hasMissingMandatoryOptions(
  selections: Record<number, string[]>,
  toppingGroups: ToppingGroup[]
): boolean {
  for (const group of toppingGroups) {
    if (group.quantity_minimum > 0) {
      const groupSelections = selections[group.id] || [];
      if (groupSelections.length < group.quantity_minimum) {
        return true;
      }
    }
  }
  return false;
}
