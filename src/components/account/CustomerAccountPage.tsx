
'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { TopBar } from '@/components/storefront/TopBar';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { StorefrontCart } from '../storefront/StorefrontCart';
import type { SessionData } from '@/lib/session';
import type { Restaurant } from '@/lib/types';
import { useLocalStorage } from '@/hooks/use-local-storage';
import type { CartItem } from '@/lib/types';

interface CustomerAccountPageProps {
    session: SessionData;
    restaurant: Restaurant;
}

export function CustomerAccountPage({ session, restaurant }: CustomerAccountPageProps) {
    const [isCartSheetOpen, setIsCartSheetOpen] = useState(false);
    const [cartItems] = useLocalStorage<CartItem[]>('menuaid-cart', []);

    // These functions are placeholders for cart functionality if it were added to this page.
    const adjustQuantity = (uniqueId: string, change: number) => {};
    const handleOpenModalForEdit = (cartItem: CartItem) => {};

    const totalCartItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

    return (
        <>
            <Sheet open={isCartSheetOpen} onOpenChange={setIsCartSheetOpen}>
                <SheetContent side="bottom" className="h-screen flex flex-col p-0 lg:hidden">
                    <StorefrontCart cartItems={cartItems} adjustQuantity={adjustQuantity} onEditItem={handleOpenModalForEdit} toppingGroups={[]}/>
                </SheetContent>
            </Sheet>

            <div className="bg-gray-100 min-h-screen">
                <TopBar 
                    restaurant={restaurant} 
                    cartItemCount={totalCartItems} 
                    onCartClick={() => setIsCartSheetOpen(true)} 
                    isLoggedIn={session.isLoggedIn} 
                    username={session.username}
                />

                <main className="max-w-4xl mx-auto py-8 px-4 space-y-8">
                    <h1 className="text-3xl font-bold">My Profile</h1>
                    {/* Profile Section */}
                    <Card>
                    <CardHeader>
                        <CardTitle>My profile</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Label htmlFor="first-name">First name</Label>
                            <Input id="first-name" defaultValue="Ben" />
                        </div>
                        <div>
                            <Label htmlFor="last-name">Last name</Label>
                            <Input id="last-name" defaultValue="Chesters" />
                        </div>
                        </div>
                        <div>
                        <Label htmlFor="mobile">Mobile number</Label>
                        <Input id="mobile" defaultValue="+66843592250" />
                        </div>
                        <div className="flex justify-end">
                        <Button>Save</Button>
                        </div>
                    </CardContent>
                    </Card>

                    {/* Email Section */}
                    <Card>
                    <CardHeader>
                        <CardTitle>Email</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" type="email" defaultValue={session.username} />
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-green-600 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                                Verified
                            </span>
                            <Button disabled>Save</Button>
                        </div>
                    </CardContent>
                    </Card>
                    
                    {/* Password Section */}
                    <Card>
                    <CardHeader>
                        <CardTitle>Password</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                        <Label htmlFor="current-password">Current password</Label>
                        <Input id="current-password" type="password" />
                        </div>
                        <div>
                        <Label htmlFor="new-password">New password</Label>
                        <Input id="new-password" type="password" />
                        </div>
                        <div className="flex justify-end">
                            <Button disabled>Save</Button>
                        </div>
                    </CardContent>
                    </Card>

                    {/* My Payments Section */}
                    <Card>
                    <CardHeader>
                        <CardTitle>My payments</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                            <div className="flex items-center gap-4">
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="24" viewBox="0 0 32 24" fill="none" className="h-6 w-auto"><rect width="32" height="24" rx="3" fill="#FF5F00"></rect><path d="M11.3379 12C11.3379 14.2372 13.1007 16.0353 15.3379 16.0353C17.5751 16.0353 19.3379 14.2372 19.3379 12C19.3379 9.76281 17.5751 7.96472 15.3379 7.96472C13.1007 7.96472 11.3379 9.76281 11.3379 12Z" fill="#EB001B"></path><path d="M20.6758 12C20.6758 15.025 18.2988 17.4353 15.3379 17.4353C12.377 17.4353 10 15.025 10 12C10 8.975 12.377 6.56472 15.3379 6.56472C18.2988 6.56472 20.6758 8.975 20.6758 12Z" fill="#F79E1B"></path></svg>
                                <span>•••• •••• •••• 8456</span>
                            </div>
                            <Button variant="link" className="text-destructive">Delete</Button>
                        </div>
                        <Separator/>
                        <div className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                            <div className="flex items-center gap-4">
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="24" viewBox="0 0 32 24" fill="none" className="h-6 w-auto"><rect width="32" height="24" rx="3" fill="#142688"></rect><path d="M25.6667 6H29.3333L26.3333 18H22.6667L25.6667 6Z" fill="#E8E8E8"></path><path d="M19.1667 6L16.5 13.9231L13.8333 6H9.33333L14.3333 18H18.6667L23.6667 6H19.1667Z" fill="#E8E8E8"></path><path d="M8.13963 6.30128L5.33333 15.1154L2.52704 6.30128C2.41738 5.96581 2.60256 5.58974 2.93803 5.58974H5.33333L6.16667 6H8.33333C8.65385 6 8.87778 6.30128 8.78846 6.58974L8.13963 6.30128Z" fill="#E8E8E8"></path></svg>
                                <span>•••• •••• •••• 1205</span>
                            </div>
                            <Button variant="link" className="text-destructive">Delete</Button>
                        </div>
                    </CardContent>
                    </Card>

                    {/* Account Management */}
                    <Card>
                    <CardHeader>
                        <CardTitle>Account Management</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground mb-4">You can delete your account and personal data associated with it</p>
                        <Button variant="outline">Delete my account</Button>
                    </CardContent>
                    </Card>
                </main>
            </div>
        </>
    );
}
