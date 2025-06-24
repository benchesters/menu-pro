
'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { useMemo } from 'react';
import { useTranslations } from '@/hooks/use-translations';

interface HeaderProps {
    restaurants: Pick<Restaurant, 'id' | 'restaurant_name'>[];
}

export function Header({ restaurants }: HeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const currentRestaurantId = searchParams.get('restaurant_id') || '99999';
    const { language, setLanguage } = useLanguage();
    const { t } = useTranslations();

    const handleRestaurantChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', value);
        if (pathname === '/') {
            params.delete('section'); 
        }
        router.push(`${pathname}?${params.toString()}`);
    }

    const handlePageChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        router.push(`${value}?${params.toString()}`);
    }

    const currentPage = useMemo(() => {
        if (pathname.startsWith('/choice-groups')) return {value: '/choice-groups', label: t('CHOICE_GROUPS')};
        if (pathname.startsWith('/trash')) return {value: '/trash', label: t('TRASH')};
        if (pathname.startsWith('/translations')) return {value: '/translations', label: t('TRANSLATIONS')};
        return { value: '/', label: t('MENU_MANAGEMENT')};
    }, [pathname, t]);

  return (
    <header className="sticky top-0 z-10 flex h-20 items-center gap-4 border-b bg-background px-4 wide:px-6">
        {/* Mobile View */}
        <SidebarTrigger className="wide:hidden" />
        <h1 className="font-semibold text-lg wide:hidden flex-1 text-center">{currentPage.label}</h1>

        {/* Desktop View */}
        <div className="hidden wide:flex items-center gap-4 flex-1">
            <Select value={currentPage.value} onValueChange={handlePageChange}>
                <SelectTrigger className="w-[280px] h-12 text-lg font-semibold">
                    <SelectValue placeholder="Select an area" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="/">{t('MENU_MANAGEMENT')}</SelectItem>
                    <SelectItem value="/choice-groups">{t('CHOICE_GROUPS')}</SelectItem>
                    <SelectItem value="/translations">{t('TRANSLATIONS')}</SelectItem>
                    <SelectItem value="/trash">{t('TRASH')}</SelectItem>
                </SelectContent>
            </Select>
        </div>
      
        <div className="flex items-center gap-4 ml-auto">
            <div className="hidden wide:flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t('RESTAURANT')}</span>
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
            <div className="hidden wide:flex items-center gap-2">
                <Button variant={language === 'en' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('en')}>EN</Button>
                <Button variant={language === 'th' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('th')} className={language === 'th' ? 'text-primary' : ''}>ไทย</Button>
                <Button variant={language === 'both' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('both')}>Both</Button>
            </div>
        </div>
    </header>
  );
}
