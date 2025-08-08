'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from '@/components/ui/button';
import { Check, User, LogOut } from 'lucide-react';
import type { Restaurant } from '@/lib/types';
import { SessionData } from '@/lib/session';
import { useLanguage } from '@/hooks/use-language';
import Link from 'next/link';
import { AuthModal } from './AuthModal';
import { logoutAction, verifyLoginTokenAction } from '@/lib/actions/auth.actions';

interface TopBarProps {
  restaurant: Restaurant;
  cartItemCount: number;
  onCartClick: () => void;
  isLoggedIn?: boolean;
  username?: string;
  session?: SessionData | null;
}

export function TopBar({ restaurant, cartItemCount, onCartClick, isLoggedIn, username, session }: TopBarProps) {
  const { language, setLanguage } = useLanguage();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [authModalProps, setAuthModalProps] = useState<{
    initialView: 'welcome' | 'complete_profile';
    verifyToken: string;
    userEmail: string;
  }>({
    initialView: 'welcome',
    verifyToken: '',
    userEmail: '',
  });

  const searchParams = useSearchParams();

  // Handle logout
  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    
    try {
      const result = await logoutAction();
      
      if (result?.clearCart) {
        // Customer logout - clear cart and refresh current page
        localStorage.removeItem('menuaid-cart');
        localStorage.removeItem('menuaid-restaurant-id');
        window.location.reload(); // Stay on same page, just refresh to show logged-out state
      }
      // Admin/client logout with server-side redirect is handled automatically
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoggingOut(false);
    }
  };
  
  useEffect(() => {
    setIsClient(true);
    
    // Check for verify parameter in URL
    const verifyToken = searchParams.get('verify');
    const loginToken = searchParams.get('login');
    
    if (verifyToken) {
      // User clicked email verification link - we need to get the email from the token
      // For now, we'll pass empty email and let the modal handle token verification
      setAuthModalProps({
        initialView: 'complete_profile',
        verifyToken: verifyToken,
        userEmail: '', // Will be extracted during verification
      });
      setIsAuthModalOpen(true);
      
      // Clean up URL to remove verify parameter
      const url = new URL(window.location.href);
      url.searchParams.delete('verify');
      window.history.replaceState({}, '', url.toString());
    }
    
    if (loginToken) {
      // User clicked passwordless login link
      const handleLoginToken = async () => {
        try {
          const result = await verifyLoginTokenAction(loginToken);
          if (result.success) {
            // User is now logged in, reload the page
            const url = new URL(window.location.href);
            url.searchParams.delete('login');
            window.history.replaceState({}, '', url.toString());
            window.location.reload();
          } else {
            console.error('Login failed:', result.message);
            // Could show an error toast here
          }
        } catch (error) {
          console.error('Login token verification failed:', error);
        }
      };
      
      handleLoginToken();
    }
  }, [searchParams]);

  const logoUrl = restaurant.restaurant_image || "https://seeklogo.com/images/F/foodpanda-logo-85F3D494D3-seeklogo.com.png";

  // Get display name - prioritize firstName, then displayName first word, then username
  const getDisplayName = () => {
    if (session?.firstName) return session.firstName;
    if (session?.displayName) return session.displayName.split(' ')[0];
    return username;
  };

  return (
    <>
      <header className="bg-white shadow-sm py-3 px-4 z-30">
        <div className="max-w-screen-xl mx-auto flex items-center justify-between">
          {/* Left: Logo */}
          <div className="flex items-center">
            <Image src={logoUrl} alt="Logo" height={24} width={135} className="h-6 w-auto mr-4 object-contain" data-ai-hint="logo"/>
          </div>

          {/* Center: Address */}
          <div className="text-sm text-gray-800 font-medium hidden md:flex items-center gap-1">
            <svg aria-hidden="true" focusable="false" className="fl-interaction-secondary" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path fillRule="evenodd" clipRule="evenodd" d="M12.3224 2C16.9186 2 20.6446 5.72596 20.6446 10.3222C20.6446 11.8203 20.2487 13.226 19.5559 14.4404L18.4715 15.8911C17.8726 16.5162 16.6838 17.706 14.9052 19.4602L13.0213 21.313C12.6322 21.6947 12.0092 21.6946 11.6203 21.3128L7.91833 17.6571L6.59648 16.3282C6.2846 16.0104 5.78156 15.3801 5.08734 14.4375C4.3955 13.2238 4.00024 11.8192 4.00024 10.3222C4.00024 5.72596 7.72621 2 12.3224 2ZM12.3224 3.5C8.55463 3.5 5.50024 6.55439 5.50024 10.3222C5.50024 11.4141 5.75604 12.466 6.23886 13.4136L6.37241 13.66L6.96356 14.5436L7.18196 14.7804L7.77128 15.385C8.23371 15.8535 8.88147 16.5011 9.70239 17.3151C10.6866 18.2861 11.4247 19.0143 11.9168 19.4998C11.9577 19.5401 11.9986 19.5805 12.0395 19.6209C12.1953 19.7745 12.4456 19.7745 12.6013 19.6209L12.6754 19.5478L15.3017 16.9571L17.2047 15.0461C17.3404 14.9068 17.4503 14.7925 17.5337 14.7039L17.6874 14.534L18.2724 13.659L18.4049 13.4158C18.84 12.5624 19.0911 11.6245 19.1369 10.6487L19.1446 10.3222C19.1446 6.55439 16.0902 3.5 12.3224 3.5ZM12.3224 6.75C14.3935 6.75 16.0724 8.42893 16.0724 10.5C16.0724 12.5711 14.3935 14.25 12.3224 14.25C10.2513 14.25 8.57241 12.5711 8.57241 10.5C8.57241 8.42893 10.2513 6.75 12.3224 6.75ZM12.3224 8.25C11.0798 8.25 10.0724 9.25736 10.0724 10.5C10.0724 11.7426 11.0798 12.75 12.3224 12.75C13.5651 12.75 14.5724 11.7426 14.5724 10.5C14.5724 9.25736 13.5651 8.25 12.3224 8.25Z" fill="currentColor"></path>
            </svg>
            <span>{restaurant.street_address} {restaurant.city}</span>
            <svg aria-hidden="true" focusable="false" className="fl-none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="24" height="24">
              <path fillRule="evenodd" clipRule="evenodd" d="M12 3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3ZM12 4.5C7.85786 4.5 4.5 7.85786 4.5 12C4.5 16.1421 7.85786 19.5 12 19.5C16.1421 19.5 19.5 16.1421 19.5 12C19.5 7.85786 16.1421 4.5 12 4.5ZM12 7C12.4141 7 12.7498 7.33572 12.7498 7.74984L12.749 11.5223C12.749 11.6284 12.7912 11.7302 12.8662 11.8052L15 13.9393C15.2929 14.2322 15.2929 14.7071 15 15C14.7071 15.2929 14.2322 15.2929 13.9393 15L11.3672 12.4278C11.2921 12.3528 11.25 12.2511 11.25 12.145V7.75C11.25 7.33579 11.5858 7 12 7Z" fill="currentColor"></path>
            </svg>
          </div>

          {/* Right: Menu */}
          <div className="flex items-center gap-2">
            {isLoggedIn && username ? (
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="px-3 py-1.5 rounded-lg flex items-center space-x-1 text-sm text-gray-800 hover:bg-gray-100 hover:text-primary group">
                            <User className="h-5 w-5 mr-1" />
                            <span className="truncate max-w-[100px]">
                              {getDisplayName()}
                            </span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent id="userMenu" className="animate-slide-up mt-2 shadow-lg border-gray-100 text-[14px] text-popover-foreground py-4 w-56">
                        <DropdownMenuItem asChild className="py-2 px-4 font-semibold gap-2 cursor-pointer">
                           <Link href="/account">
                            <User className="w-5 h-5"/> Profile
                           </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="py-2 px-4 font-semibold gap-2 cursor-pointer" onSelect={(e) => e.preventDefault()}>
                            <button 
                                type="button" 
                                className="flex items-center gap-2 w-full" 
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                            >
                                <LogOut className="w-5 h-5"/> 
                                {isLoggingOut ? 'Logging out...' : 'Logout'}
                            </button>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : (
                <Button variant="ghost" onClick={() => setIsAuthModalOpen(true)}>Login</Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="px-3 py-1.5 rounded-lg flex items-center space-x-1 text-sm text-gray-800 hover:bg-gray-100 hover:text-primary group">
                  <svg aria-hidden="true" focusable="false" className="fl-none" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" clipRule="evenodd" d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12ZM10.6635 19.3813C9.79267 18.1369 9.11658 16.9361 8.65036 15.75H5.50337C6.58707 17.6234 8.45784 18.9845 10.6635 19.3813ZM4.84335 14.25H8.17237C7.98964 13.4966 7.89523 12.7442 7.8931 11.9853C7.891 11.2379 7.97842 10.4952 8.15242 9.75H4.84335C4.62027 10.4603 4.5 11.2161 4.5 12C4.5 12.7839 4.62027 13.5397 4.84335 14.25ZM5.50337 8.25H8.61663C9.06884 7.07159 9.72906 5.8752 10.586 4.63309C8.41405 5.04747 6.57436 6.39858 5.50337 8.25ZM18.4966 15.75C17.4415 17.574 15.6402 18.9124 13.5102 19.3479C14.3698 18.1154 15.038 16.9255 15.5 15.75H18.4966ZM19.1566 14.25H15.978C16.1608 13.4966 16.2552 12.7442 16.2573 11.9853C16.2594 11.2379 16.172 10.4952 15.998 9.75H19.1566C19.3797 10.4603 19.5 11.2161 19.5 12C19.5 12.7839 19.3797 13.5397 19.1566 14.25ZM18.4966 8.25H15.5338C15.0859 7.08283 14.4339 5.89803 13.5888 4.66862C15.6845 5.12065 17.4545 6.44847 18.4966 8.25ZM12.0752 5.12312C12.8682 6.22942 13.4764 7.26325 13.9116 8.25H10.2388C10.674 7.26325 11.2822 6.22942 12.0752 5.12312ZM9.69994 9.75H14.4504C14.6591 10.5113 14.7593 11.2505 14.7573 11.981C14.7552 12.7258 14.6467 13.4775 14.4269 14.25H9.72354C9.50364 13.4775 9.39519 12.7258 9.3931 11.981C9.39105 11.2505 9.49129 10.5113 9.69994 9.75ZM10.2783 15.75H13.8721C13.4389 16.7093 12.8428 17.7109 12.0752 18.7788C11.3076 17.7109 10.7115 16.7093 10.2783 15.75Z" fill="currentColor"></path>
                  </svg>
                  <span>{language === 'th' ? 'ไทย' : 'EN'}</span>
                  <svg className="transition-transform duration-200 group-data-[state=open]:rotate-180" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="hsl(var(--primary))">
                    <path fillRule="evenodd" clipRule="evenodd" d="M18.5303 9.26347C18.7966 9.52971 18.8208 9.94638 18.603 10.24L18.5304 10.3241L12.3286 16.5269C12.1728 16.6827 11.9204 16.6832 11.764 16.528L5.47165 10.2823C5.17767 9.9905 5.1759 9.51563 5.4677 9.22165C5.73297 8.95439 6.14955 8.92864 6.44397 9.1454L6.52835 9.2177L11.7602 14.4093C11.9165 14.5645 12.169 14.564 12.3248 14.4083L17.4696 9.26356C17.7359 8.99727 18.1525 8.97303 18.4462 9.19086L18.5303 9.26347Z"/>
                  </svg>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent id="languageMenu" className="animate-slide-up mt-2 shadow-lg border-gray-100 text-popover-foreground py-4 w-48">
                  <DropdownMenuItem className="py-2 px-4 justify-between text-base font-semibold" onClick={() => setLanguage('en')}>
                    English {language === 'en' && <Check className="w-5 h-5 text-primary"/>}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="py-2 px-4 font-semibold text-base" onClick={() => setLanguage('th')}>
                    ภาษาไทย {language === 'th' && <Check className="w-5 h-5 text-primary"/>}
                  </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <button className="icon-hover w-10 h-10" aria-label="Wishlist">
                <svg aria-hidden="true" focusable="false" className="fl-interaction-primary" width="24" height="24" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                  <path d="M18.338 4.438c2.764 1.316 4.015 4.757 2.795 7.686-1.548 3.243-4.436 5.835-8.665 7.776-.254.114-.543.13-.807.05l-.13-.05c-4.228-1.94-7.116-4.533-8.664-7.776-1.22-2.93.031-6.37 2.795-7.686 1.89-.9 3.826-.315 5.378.855.112.084.246.195.403.333l.286.257a.4.4 0 00.542 0l.315-.283c.145-.125.27-.228.374-.307 1.555-1.171 3.49-1.754 5.378-.855zm-.644 1.355c-1.178-.56-2.506-.3-3.831.699l-.151.12c-.115.096-.258.222-.427.376-.207.19-.553.467-1.038.83a.4.4 0 01-.487-.007 99.836 99.836 0 00-.909-.708l-.13-.11-.158-.143a7.024 7.024 0 00-.426-.36c-1.323-.997-2.652-1.258-3.83-.697-2.032.966-2.972 3.553-2.086 5.685 1.335 2.798 3.822 5.087 7.52 6.863l.259.122.259-.121c3.561-1.711 5.998-3.895 7.34-6.493l.149-.301c.888-2.133.034-4.627-1.867-5.66l-.187-.095z" fillRule="evenodd" fill="currentColor"></path>
                </svg>
            </button>
            <button onClick={onCartClick} className="flex items-center cart-hover relative lg:pointer-events-none" aria-label="Cart">
                <svg aria-hidden="true" focusable="false" className="fl-none" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12.0021 2C14.5418 2 16.4241 3.6512 16.5538 6.15854H19.8491C20.4014 6.15854 20.8491 6.60625 20.8491 7.15854C20.8491 7.20585 20.8457 7.25311 20.8391 7.29996L19.1248 19.1414C19.0544 19.6341 18.6325 20 18.1348 20H5.86942C5.37176 20 4.94984 19.6341 4.87947 19.1414L3.16518 7.29996C3.08707 6.75322 3.46697 6.24669 4.0137 6.16859C4.06055 6.16189 4.10781 6.15854 4.15513 6.15854L7.36129 6.16397C7.49108 3.65663 9.46248 2 12.0021 2ZM17.5607 16.25H6.44235C6.22143 16.25 6.04235 16.4291 6.04235 16.65C6.04235 16.669 6.04369 16.6879 6.04638 16.7067L6.25397 18.1567C6.28217 18.3537 6.45092 18.5 6.64993 18.5H17.3533C17.5523 18.5 17.7211 18.3537 17.7492 18.1566L17.9567 16.7066C17.988 16.488 17.836 16.2853 17.6174 16.254C17.5986 16.2513 17.5797 16.25 17.5607 16.25ZM18.8109 7.65854H5.19233C4.97142 7.65854 4.79233 7.83762 4.79233 8.05854C4.79233 8.32251 4.79367 8.09637 4.79635 8.11511L5.71793 14.4066C5.74609 14.6036 5.91486 14.75 6.11391 14.75H17.8891C18.0882 14.75 18.2569 14.6036 18.2851 14.4066L19.2069 8.11513C19.2381 7.89643 19.0862 7.69381 18.8675 7.66256C18.8487 7.65988 18.8298 7.65854 18.8109 7.65854ZM12.0021 3.40323C10.4163 3.40323 9.15495 4.32251 8.91234 5.80175C8.88507 5.96802 8.98943 6.12701 9.15495 6.15854C9.17377 6.16212 9.19289 6.16392 9.21204 6.1639L14.7134 6.15847C14.8772 6.15843 15.0099 6.02566 15.0099 5.86189C15.0099 5.84361 14.9631 5.82209 15.0049 5.80742C14.655 4.32251 13.5918 3.40323 12.0021 3.40323Z" fill="currentColor"/>
                </svg>
                {isClient && cartItemCount > 0 && <span className="ml-1 text-sm font-semibold text-gray-800 z-10 relative">{cartItemCount}</span>}
            </button>
          </div>
        </div>
      </header>
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onOpenChange={setIsAuthModalOpen} 
        restaurantId={restaurant.id}
        initialView={authModalProps.initialView}
        verifyToken={authModalProps.verifyToken}
        userEmail={authModalProps.userEmail}
      />
    </>
  );
}