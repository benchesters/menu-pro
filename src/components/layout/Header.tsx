
'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button, buttonVariants } from '@/components/ui/button';
import type { Restaurant } from '@/lib/types';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { useState, useTransition, useEffect, useCallback } from 'react';
import { useTranslations } from '@/hooks/use-translations';
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { RefreshCw, Loader2, ChevronsUpDown, ChevronDown, LogOut, CircleUserRound, ExternalLink, Copy } from 'lucide-react';
import Link from 'next/link';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logoutAction } from '@/lib/actions/auth.actions';
import { refreshAllFromSheetsAction, getRestaurantHeaderDataAction, searchRestaurantsAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import _debounce from 'lodash/debounce';
import { LogoutButton } from '../auth/LogoutButton';
import { cn } from '@/lib/utils';

interface HeaderProps {
    restaurants: Pick<Restaurant, 'id' | 'restaurant_name' | 'menuImportUrl' | 'choiceGroupImportUrl'> & { clientDetails?: { isLive?: boolean } }[];
    isLoggedIn?: boolean;
    username?: string;
    role?: 'admin' | 'client';
}

type RestaurantForHeader = Pick<Restaurant, 'id' | 'restaurant_name' | 'menuImportUrl' | 'choiceGroupImportUrl'> & Partial<Pick<Restaurant, 'street_address' | 'city' | 'clientDetails'>>;

export function Header({ restaurants, isLoggedIn, username, role }: HeaderProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const currentRestaurantId = searchParams.get('restaurant_id') || (restaurants[0]?.id ? String(restaurants[0].id) : '');
    
    const { language, setLanguage } = useLanguage();
    const { t } = useTranslations();
    const [isRefreshing, startRefreshTransition] = useTransition();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    
    // State for the restaurant search combobox
    const [open, setOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<RestaurantForHeader[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    const [currentRestaurantDetails, setCurrentRestaurantDetails] = useState<RestaurantForHeader | null>(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(true);

    useEffect(() => {
        const fetchCurrentRestaurantDetails = async () => {
            setIsLoadingDetails(true);
            const restaurantToLoadId = Number(currentRestaurantId);
            if (!restaurantToLoadId) {
                setCurrentRestaurantDetails(restaurants[0] || null);
                setIsLoadingDetails(false);
                return;
            };

            const foundInList = restaurants.find(r => r.id === restaurantToLoadId);

            if (foundInList) {
                setCurrentRestaurantDetails(foundInList);
            } else if (restaurantToLoadId) {
                const details = await getRestaurantHeaderDataAction(restaurantToLoadId);
                if (details) setCurrentRestaurantDetails(details);
            }
            setIsLoadingDetails(false);
        };
        
        fetchCurrentRestaurantDetails();
    }, [currentRestaurantId, restaurants]);

    const debouncedSearch = useCallback(
        _debounce(async (query: string) => {
            if (query.trim().length < 2) {
                setSearchResults([]);
                setIsSearching(false);
                return;
            }
            const results = await searchRestaurantsAction(query);
            setSearchResults(results);
            setIsSearching(false);
        }, 300),
        []
    );

    useEffect(() => {
        if (!open) return;
        setIsSearching(true);
        debouncedSearch(searchQuery);
        // Cleanup function to cancel debounce on unmount
        return () => debouncedSearch.cancel();
    }, [searchQuery, debouncedSearch, open]);

    const handleRestaurantChange = (restaurantId: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('restaurant_id', String(restaurantId));
        if (params.has('section')) {
            params.delete('section'); 
        }
        router.push(`${pathname}?${params.toString()}`);
        setOpen(false);
    };

    const handleViewChange = (view: string) => {
        const currentParams = new URLSearchParams(searchParams.toString());
        let path = '/';
        
        if (view === 'admin') path = '/admin';
        else if (view === 'translations') path = '/translations';

        if (path === '/') {
            currentParams.set('view', view);
        } else {
            currentParams.delete('view');
        }

        if (view === 'admin') {
            router.push('/admin');
        } else {
            router.push(`${path}?${currentParams.toString()}`);
        }
    }

    const handleRefreshClick = () => {
        setIsConfirmOpen(true);
    };

    const handleRefresh = () => {
        startRefreshTransition(async () => {
            setIsConfirmOpen(false);
            const freshDetails = await getRestaurantHeaderDataAction(Number(currentRestaurantId));
            
            if (!freshDetails?.menuImportUrl && !freshDetails?.choiceGroupImportUrl) {
                toast({
                    variant: 'destructive',
                    title: 'Missing Import URL(s)',
                    description: 'Please set at least one import URL in the Settings page to enable refresh.',
                });
                return;
            }
            
            const hasMenuUrl = !!freshDetails?.menuImportUrl;
            const hasChoiceUrl = !!freshDetails?.choiceGroupImportUrl;
            
            let toastMessage = 'Refreshing ';
            if (hasMenuUrl && hasChoiceUrl) toastMessage += 'menu and choice groups...';
            else if (hasMenuUrl) toastMessage += 'menu...';
            else if (hasChoiceUrl) toastMessage += 'choice groups...';

            toast({
                title: 'Refresh Started',
                description: toastMessage,
            });

            const result = await refreshAllFromSheetsAction(Number(currentRestaurantId));
            
            if (result.errors && result.errors.length > 0) {
                 toast({
                    variant: 'destructive',
                    title: t('REFRESH_ERROR'),
                    description: result.errors.join(' '),
                });
            } else if (result.success) {
                 toast({
                    title: t('REFRESH_SUCCESS'),
                    description: `Menu: ${result.menuStatus}. Choices: ${result.choiceStatus}.`
                });
            }
        });
    }

    const handleCopyToClipboard = () => {
        if (!currentRestaurantId) return;
        navigator.clipboard.writeText(currentRestaurantId);
        toast({
            title: "Copied to clipboard!",
            description: `Restaurant ID: ${currentRestaurantId}`,
        });
    }

    const allPageOptions = [
        { value: 'admin', label: 'Dashboard', adminOnly: true },
        { value: 'menu', label: t('MENU_MANAGEMENT'), adminOnly: false },
        { value: 'choices', label: t('CHOICE_GROUPS'), adminOnly: false },
        { value: 'translations', label: t('TRANSLATIONS'), adminOnly: true },
        { value: 'trash', label: t('TRASH'), adminOnly: false },
        { value: 'settings', label: t('SETTINGS'), adminOnly: false }
    ];
    
    const pageOptions = role === 'admin' ? allPageOptions : allPageOptions.filter(opt => !opt.adminOnly);
    
    let currentView = searchParams.get('view') || (pathname === '/' ? 'menu' : '');
    if (pathname === '/translations') currentView = 'translations';
    if (pathname === '/admin') currentView = 'admin';

    const currentPage = pageOptions.find(p => p.value === currentView) || pageOptions[0];

    const restaurantSearchCombobox = (
        <div>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className="w-[250px] justify-between"
                    >
                        <span className="truncate">
                            {isLoadingDetails ? "Loading..." : (currentRestaurantDetails ? currentRestaurantDetails.restaurant_name : "Select restaurant...")}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command
                    filter={() => 1}
                    >
                        <CommandInput 
                            placeholder="Search restaurants..."
                            value={searchQuery}
                            onValueChange={setSearchQuery}
                        />
                        <CommandList>
                            {isSearching && searchQuery.length >= 2 && <div className="p-2 flex justify-center"><Loader2 className="h-4 w-4 animate-spin"/></div>}
                            {!isSearching && searchQuery.length >= 2 && searchResults.length === 0 && <CommandEmpty>No restaurant found.</CommandEmpty>}
                            <CommandGroup>
                                {searchResults.map((restaurant) => (
                                    <CommandItem
                                        key={restaurant.id}
                                        value={restaurant.restaurant_name}
                                        onSelect={() => handleRestaurantChange(restaurant.id)}
                                        className="flex flex-col items-start px-2 py-1.5 cursor-pointer"
                                    >
                                        <div className="font-medium">{restaurant.restaurant_name}</div>
                                        {(restaurant.street_address && restaurant.street_address !== 'No address provided') && (
                                            <div className="text-xs text-muted-foreground mt-1">
                                                {restaurant.street_address}{restaurant.city && restaurant.city !== 'No city provided' ? `, ${restaurant.city}` : ''}
                                            </div>
                                        )}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
            {currentRestaurantId && (
                <button 
                    onClick={handleCopyToClipboard}
                    className={cn(
                        "mt-1 text-xs text-muted-foreground font-mono flex items-center gap-1 hover:text-primary transition-colors",
                        "focus:outline-none focus:ring-1 focus:ring-ring rounded-sm p-0.5 -m-0.5"
                    )}
                >
                    ID: {currentRestaurantId}
                    <Copy className="h-3 w-3" />
                </button>
            )}
        </div>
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
                <DropdownMenuRadioGroup value={currentPage.value} onValueChange={handleViewChange}>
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
                              <Button variant="outline" size="icon" onClick={handleRefreshClick} disabled={isRefreshing}>
                                  {isRefreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                                  <span className="sr-only">Refresh Menu</span>
                              </Button>
                          </TooltipTrigger>
                          <TooltipContent>{t('REFRESH_MENU_FROM_SHEETS')}</TooltipContent>
                      </Tooltip>
                      {currentRestaurantDetails?.clientDetails?.isLive && (
                          <Tooltip>
                              <TooltipTrigger asChild>
                                  <Button asChild variant="outline" size="icon">
                                      <Link href={`/${currentRestaurantId}`} target="_blank" rel="noopener noreferrer">
                                          <ExternalLink className="h-4 w-4" />
                                          <span className="sr-only">{t('VIEW_STOREFRONT')}</span>
                                      </Link>
                                  </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                  <p>{t('VIEW_STOREFRONT')}</p>
                              </TooltipContent>
                          </Tooltip>
                      )}
                  </TooltipProvider>

                  {restaurants.length > 1 ? (
                       <div className="flex items-start gap-4">
                          <div className="text-right">
                              <span className="text-sm text-muted-foreground">{t('RESTAURANT')}</span>
                          </div>
                          {restaurantSearchCombobox}
                      </div>
                  ) : (
                      restaurants.length === 1 && 
                      <div className="text-right">
                          <span className="font-semibold">{restaurants[0].restaurant_name}</span>
                          <button 
                              onClick={handleCopyToClipboard}
                              className={cn(
                                  "mt-1 text-xs text-muted-foreground font-mono flex items-center gap-1 hover:text-primary transition-colors w-full justify-end",
                                  "focus:outline-none focus:ring-1 focus:ring-ring rounded-sm p-0.5 -m-0.5"
                              )}
                          >
                              ID: {currentRestaurantId}
                              <Copy className="h-3 w-3" />
                          </button>
                      </div>
                  )}
              </div>
              {isLoggedIn && username && (
                   <div className="hidden wide:flex items-center gap-2 border-l pl-4">
                      <CircleUserRound className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm font-medium">{username}</span>
                  </div>
              )}
              <div className="hidden wide:flex items-center gap-2">
                  <Button variant={language === 'en' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('en')}>EN</Button>
                  <Button variant={language === 'th' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('th')} className={language === 'th' ? 'text-primary' : ''}>ไทย</Button>
                  <Button variant={language === 'both' ? 'outline' : 'ghost'} size="sm" onClick={() => setLanguage('both')}>Both</Button>
              </div>
              {isLoggedIn && (
                   <form action={logoutAction}>
                      <LogoutButton />
                  </form>
              )}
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
