'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button, buttonVariants } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { useState, useTransition } from 'react';
import { useTranslations } from '@/hooks/use-translations';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { RefreshCw, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { refreshAllFromSheetsAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';


interface HeaderProps {
    restaurants: Pick<Restaurant, 'id' | 'restaurant_name'>[];
}

export function Header({ restaurants }: HeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const currentRestaurantId = searchParams.get('restaurant_id') || '99999';
    const currentView = searchParams.get('view') || 'menu';
    const { language, setLanguage } = useLanguage();
    const { t } = useTranslations();
    const [isRefreshing, startRefreshTransition] = useTransition();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    const handleRestaurantChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', value);
        if (params.has('section')) {
            params.delete('section'); 
        }
        router.push(`${pathname}?${params.toString()}`);
    }

    const handleViewChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('view', value);
        router.push(`${pathname}?${params.toString()}`);
    }

    const handleRefresh = () => {
        startRefreshTransition(async () => {
            setIsConfirmOpen(false);
            toast({
                title: t('REFRESH_IN_PROGRESS'),
                description: "This may take a moment...",
            });
            const result = await refreshAllFromSheetsAction(Number(currentRestaurantId));
            if (result.error) {
                toast({
                    variant: 'destructive',
                    title: t('REFRESH_ERROR'),
                    description: result.error,
                });
            } else {
                 toast({
                    title: t('REFRESH_SUCCESS'),
                    description: t('REFRESH_SUCCESS_DESC', {
                        menu: result.menuCount,
                        choices: result.choiceCount
                    }),
                });
            }
        });
    }

    const pageOptions = [
        { value: 'menu', label: t('MENU_MANAGEMENT') },
        { value: 'choices', label: t('CHOICE_GROUPS') },
        { value: 'translations', label: t('TRANSLATIONS') },
        { value: 'trash', label: t('TRASH') },
        { value: 'settings', label: t('SETTINGS') }
    ];
    
    const currentPage = pageOptions.find(p => p.value === currentView) || pageOptions[0];

  return (
    <>
    <header className="sticky top-0 z-10 flex h-20 items-center gap-4 border-b bg-background px-4 wide:px-6">
        {/* Mobile View */}
        <SidebarTrigger className="wide:hidden" />
        <h1 className="font-semibold text-lg wide:hidden flex-1 text-center">{currentPage.label}</h1>

        {/* Desktop View */}
        <div className="hidden wide:flex items-center gap-4 flex-1">
            <Select value={currentPage.value} onValueChange={handleViewChange}>
                <SelectTrigger className="w-[280px] h-12 text-lg font-semibold">
                    <SelectValue placeholder="Select an area" />
                </SelectTrigger>
                <SelectContent>
                    {pageOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      
        <div className="flex items-center gap-4 ml-auto">
            <div className="hidden wide:flex items-center gap-2">
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button variant="outline" size="icon" onClick={() => setIsConfirmOpen(true)} disabled={isRefreshing}>
                                {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                                <span className="sr-only">Refresh Menu</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t('REFRESH_MENU_FROM_SHEETS')}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>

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
    <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>{t('REFRESH_CONFIRM_TITLE')}</AlertDialogTitle>
                <AlertDialogDescription>{t('REFRESH_CONFIRM_DESC')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>{t('CANCEL')}</AlertDialogCancel>
                <AlertDialogAction onClick={handleRefresh} className={buttonVariants({ variant: 'destructive'})}>
                    {isRefreshing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Confirm & Refresh
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
