
'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button, buttonVariants } from '@/components/ui/button';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { useState, useTransition, useEffect, useRef } from 'react';
import { useTranslations } from '@/hooks/use-translations';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { RefreshCw, Loader2, Check, ChevronsUpDown, ChevronDown } from 'lucide-react';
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
import { refreshAllFromSheetsAction, searchRestaurantsAction, getRestaurantNameAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';


interface HeaderProps {
    restaurants: Pick<Restaurant, 'id' | 'restaurant_name'>[];
}

export function Header({ restaurants: initialRestaurants }: HeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const currentRestaurantId = searchParams.get('restaurant_id') || '99999';
    
    const { language, setLanguage } = useLanguage();
    const { t } = useTranslations();
    const [isRefreshing, startRefreshTransition] = useTransition();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    
    const [open, setOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<Pick<Restaurant, 'id' | 'restaurant_name'>[]>(initialRestaurants);
    const [selectedRestaurant, setSelectedRestaurant] = useState<Pick<Restaurant, 'id' | 'restaurant_name'> | null>(null);
    const [isSearching, startSearchTransition] = useTransition();

    const selectedRestaurantRef = useRef(selectedRestaurant);
    selectedRestaurantRef.current = selectedRestaurant;

    const currentView = (pathname === '/translations' ? 'translations' : searchParams.get('view')) || 'menu';

    useEffect(() => {
        const findAndSetCurrent = async () => {
            const foundInInitial = initialRestaurants.find(r => String(r.id) === currentRestaurantId);
            const foundInSearch = searchResults.find(r => String(r.id) === currentRestaurantId);
            
            if (foundInInitial) {
                setSelectedRestaurant(foundInInitial);
            } else if (foundInSearch) {
                setSelectedRestaurant(foundInSearch);
            } else {
                const name = await getRestaurantNameAction(Number(currentRestaurantId));
                if (name) {
                    setSelectedRestaurant({ id: Number(currentRestaurantId), restaurant_name: name });
                } else {
                    setSelectedRestaurant(null); 
                }
            }
        };
        findAndSetCurrent();
    }, [currentRestaurantId, initialRestaurants, searchResults]);

    useEffect(() => {
        const handler = setTimeout(() => {
            if (searchQuery.length > 0) {
                startSearchTransition(async () => {
                    const results = await searchRestaurantsAction(searchQuery);
                    const currentSelected = selectedRestaurantRef.current;
                    if (currentSelected && !results.some(r => r.id === currentSelected.id)) {
                        setSearchResults([currentSelected, ...results]);
                    } else {
                        setSearchResults(results);
                    }
                });
            } else {
                setSearchResults(initialRestaurants);
            }
        }, 200);

        return () => {
            clearTimeout(handler);
        };
    }, [searchQuery, initialRestaurants]);

    const handleRestaurantChange = (restaurantId: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', String(restaurantId));
        if (params.has('section')) {
            params.delete('section'); 
        }
        router.push(`${pathname}?${params.toString()}`);
        setOpen(false);
    };


    const handleViewChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        const path = value === 'translations' ? '/translations' : '/';
        params.set('view', value);
        router.push(`${path}?${params.toString()}`);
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

    const restaurantSearchCombobox = (
         <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="w-[200px] justify-between"
                >
                    <span className="truncate">
                        {selectedRestaurant ? selectedRestaurant.restaurant_name : "Select restaurant..."}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-0">
                <Command>
                    <CommandInput 
                        placeholder="Search restaurants..."
                        value={searchQuery}
                        onValueChange={setSearchQuery}
                    />
                    <CommandList>
                        {isSearching && <div className="p-2 flex justify-center"><Loader2 className="h-4 w-4 animate-spin"/></div>}
                        <CommandEmpty>No restaurant found.</CommandEmpty>
                        <CommandGroup>
                            {searchResults.map((restaurant) => (
                                <CommandItem
                                    key={restaurant.id}
                                    value={restaurant.restaurant_name}
                                    onSelect={() => {
                                        handleRestaurantChange(restaurant.id);
                                    }}
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            String(selectedRestaurant?.id) === String(restaurant.id) ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    {restaurant.restaurant_name}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );

    const pageSelectorDropdown = (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" className="text-xl font-semibold h-auto py-2 px-4">
                    <span>{currentPage.label}</span>
                    <ChevronDown className="ml-2 h-5 w-5" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                <DropdownMenuRadioGroup value={currentView} onValueChange={handleViewChange}>
                    {pageOptions.map(option => (
                        <DropdownMenuRadioItem key={option.value} value={option.value}>
                            {option.label}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );

  return (
    <>
    <header className="sticky top-0 z-10 flex h-20 items-center gap-4 border-b bg-background px-4 wide:px-6">
        {/* Mobile View */}
        <SidebarTrigger className="wide:hidden" />
        <h1 className="font-semibold text-lg wide:hidden flex-1 text-center">{currentPage.label}</h1>

        {/* Desktop View */}
        <div className="hidden wide:flex items-center gap-4 flex-1">
            {pageSelectorDropdown}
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
                {restaurantSearchCombobox}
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
