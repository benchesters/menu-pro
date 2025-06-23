
'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload } from 'lucide-react';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';

interface HeaderProps {
    restaurants: Pick<Restaurant, 'id' | 'restaurant_name'>[];
}

export function Header({ restaurants }: HeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const currentRestaurantId = searchParams.get('restaurant_id') || '99999';
    const { language, setLanguage } = useLanguage();

    const handleRestaurantChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', value);
        // Reset section when changing restaurant
        params.delete('section'); 
        router.push(`${pathname}?${params.toString()}`);
    }

  return (
    <header className="sticky top-0 z-10 hidden h-20 items-center gap-4 border-b bg-background px-4 md:px-6 md:flex">
      <div className="flex items-center gap-4 flex-1">
        <SidebarTrigger className="md:hidden" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Menu Management</h1>
          <p className="text-muted-foreground text-sm">
            Edit your offerings by easily changing anything about your menu below
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 ml-auto">
        <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Restaurant</span>
            <Select value={currentRestaurantId} onValueChange={handleRestaurantChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select restaurant" />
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
        <Button className="bg-green-600 hover:bg-green-700 text-white">
          <Upload className="mr-2 h-4 w-4" />
          Import CSV
        </Button>
      </div>
    </header>
  );
}
