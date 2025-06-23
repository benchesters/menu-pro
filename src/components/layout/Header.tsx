
'use client';

import { useState, useEffect } from 'react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { getRestaurantListAction } from '@/lib/actions';

type RestaurantListItem = Pick<Restaurant, 'id' | 'restaurant_name'>;

export function Header() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const currentRestaurantId = searchParams.get('restaurant_id') || '99999';
    const { language, setLanguage } = useLanguage();
    
    const [restaurants, setRestaurants] = useState<RestaurantListItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        getRestaurantListAction().then(data => {
            if (data) {
                setRestaurants(data);
            }
            setIsLoading(false);
        });
    }, []);

    const handleRestaurantChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', value);
        router.push(`${pathname}?${params.toString()}`);
    }

  return (
    <header className="sticky top-0 z-10 hidden h-20 items-center gap-4 border-b bg-background px-4 md:px-6 md:flex">
      <div className="flex items-center gap-4 flex-1">
        <SidebarTrigger className="md:hidden" />
        <h1 className="text-xl font-semibold tracking-tight">Menu Management</h1>
      </div>
      <div className="flex items-center gap-4 ml-auto">
        <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Restaurant</span>
            <Select value={currentRestaurantId} onValueChange={handleRestaurantChange} disabled={isLoading}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder={isLoading ? "Loading..." : "Select restaurant"} />
              </SelectTrigger>
              <SelectContent>
                {restaurants.map(r => (
                    <SelectItem key={r.id} value={String(r.id)}>{r.restaurant_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
        </div>
        <div className="flex items-center gap-2">
            <Button variant={language === 'en' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('en')}>EN</Button>
            <Button variant={language === 'th' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('th')} className={language === 'th' ? 'text-primary' : ''}>ไทย</Button>
            <Button variant={language === 'both' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('both')}>Both</Button>
        </div>
      </div>
    </header>
  );
}
