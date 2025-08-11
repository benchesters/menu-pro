'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { TopBar } from '@/components/storefront/TopBar';
import type { SessionData } from '@/lib/session';
import type { Restaurant, UserAddress } from '@/lib/types';
import { useLocalStorage } from '@/hooks/use-local-storage';
import type { CartItem } from '@/lib/types';
import { Loader2 } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { updateUserDetailsAction, updateUserAddressAction } from '@/lib/actions/auth.actions';
import { placeOrderAction } from '@/lib/actions/order.actions';
import { getRestaurantHeaderDataAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Skeleton } from '../ui/skeleton';

// Import the new AddressManagement component
import { AddressManagementComponent } from './AddressManagement';

const UserDetailsSchema = z.object({
  firstName: z.string().min(1, 'First name is required.'),
  lastName: z.string().min(1, 'Last name is required.'),
  phoneNumber: z.string().min(1, 'Mobile number is required.'),
});
type UserDetailsValues = z.infer<typeof UserDetailsSchema>;

// Keep old schema for backward compatibility
const LegacyAddressSchema = z.object({
    address: z.string().min(1, 'Address is required.'),
    unit: z.string().optional(),
    roomNumber: z.string().optional(),
    postcode: z.string().min(1, 'Postcode is required.'),
});

interface CheckoutPageProps {
    session: SessionData;
    placeholderRestaurant: Restaurant;
    address?: UserAddress | null;
}

export function CheckoutPage({ session, placeholderRestaurant, address }: CheckoutPageProps) {
    const [cartItems, setCartItems] = useLocalStorage<CartItem[]>('menuaid-cart', []);
    const [cartRestaurantId] = useLocalStorage<number | null>('menuaid-restaurant-id', null);
    const { toast } = useToast();
    const router = useRouter();

    const [restaurant, setRestaurant] = useState<Restaurant>(placeholderRestaurant);
    const [isFetchingRestaurant, setIsFetchingRestaurant] = useState(true);

    // Convert legacy address prop to UserAddress format if needed
    const convertLegacyAddress = (addr: any): UserAddress | undefined => {
        if (!addr) return undefined;
        
        // If it's already in the new format, return as is
        if (addr.id && addr.type) return addr;
        
        // Convert legacy format to new format
        return {
            id: 'legacy-prop',
            address: addr.address,
            unit: addr.unit,
            roomNumber: addr.roomNumber, 
            postcode: addr.postcode,
            type: 'home',
            isDefault: true
        };
    };

    // OLD ADDRESS SYSTEM (keep for backward compatibility)
    const [isEditingAddress, setIsEditingAddress] = useState(!address);
    const [savedAddress, setSavedAddress] = useState<UserAddress | undefined>(convertLegacyAddress(address));
    
    // NEW MULTIPLE ADDRESS STATE VARIABLES (simplified)
    const [selectedAddressId, setSelectedAddressId] = useState<string>('');
    const [noteToRider, setNoteToRider] = useState('');
    
    // User details state
    const initialUserDetails = {
        firstName: session.firstName || (session.displayName?.split(' ')[0] || ''),
        lastName: session.lastName || (session.displayName?.split(' ')[1] || ''),
        phoneNumber: session.phoneNumber || ''
    };
    const [savedUserDetails, setSavedUserDetails] = useState<UserDetailsValues>(initialUserDetails);
    const [isEditingDetails, setIsEditingDetails] = useState(!initialUserDetails.firstName || !initialUserDetails.lastName || !initialUserDetails.phoneNumber);
    
    const [isClient, setIsClient] = useState(false);
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);

    // Initialize default selected address
    useEffect(() => {
        if (session.addresses && session.addresses.length > 0) {
            const defaultAddress = session.addresses.find(addr => addr.isDefault);
            setSelectedAddressId(defaultAddress?.id || session.addresses[0].id);
        }
    }, [session.addresses]);

    useEffect(() => {
      setIsClient(true);
      const fetchRestaurant = async () => {
        if (cartRestaurantId) {
          setIsFetchingRestaurant(true);
          const fetchedRestaurant = await getRestaurantHeaderDataAction(cartRestaurantId);
          if (fetchedRestaurant) {
            setRestaurant(fetchedRestaurant);
          }
          setIsFetchingRestaurant(false);
        } else {
          setIsFetchingRestaurant(false);
        }
      };
      fetchRestaurant();
    }, [cartRestaurantId]);

    const userDetailsForm = useForm<UserDetailsValues>({
        resolver: zodResolver(UserDetailsSchema),
        defaultValues: initialUserDetails,
    });

    const addressForm = useForm<z.infer<typeof LegacyAddressSchema>>({
        resolver: zodResolver(LegacyAddressSchema),
        defaultValues: {
            address: savedAddress?.address || '',
            unit: savedAddress?.unit || '',
            roomNumber: savedAddress?.roomNumber || '',
            postcode: savedAddress?.postcode || '',
        },
    });
    
    useEffect(() => {
        addressForm.reset(savedAddress);
    }, [savedAddress, addressForm]);

    const { isSubmitting: isSubmittingDetails } = userDetailsForm.formState;
    const { isSubmitting: isSubmittingAddress } = addressForm.formState;
    
    // UPDATE canPlaceOrder to use multiple addresses or fallback to single address
    const canPlaceOrder = (selectedAddressId || !!savedAddress) && !!savedUserDetails.firstName;

    async function onDetailsSubmit(values: UserDetailsValues) {
        const result = await updateUserDetailsAction(values);
        if (result?.success) {
            toast({ title: 'Success', description: 'Your details have been saved.' });
            setSavedUserDetails(values);
            setIsEditingDetails(false);
        } else {
            toast({ variant: 'destructive', title: 'Error', description: result.error || 'Failed to save details.' });
        }
    }

    async function onAddressSubmit(values: z.infer<typeof LegacyAddressSchema>) {
        const result = await updateUserAddressAction(values);
        if (result.success) {
            toast({ title: 'Address Saved', description: 'Your delivery address has been saved.' });
            
            // Convert old address format to new UserAddress format for state
            const convertedAddress: UserAddress = {
                id: 'legacy-' + Date.now(),
                address: values.address,
                unit: values.unit,
                roomNumber: values.roomNumber,
                postcode: values.postcode,
                type: 'home',
                isDefault: true
            };
            
            setSavedAddress(convertedAddress);
            setIsEditingAddress(false);
            addressForm.reset(values);
        } else {
            toast({ variant: 'destructive', title: 'Error', description: result.error || 'Failed to save address.' });
        }
    }
    
    // UPDATE handlePlaceOrder to use selected address
    async function handlePlaceOrder(e: React.FormEvent) {
        e.preventDefault();
        setIsPlacingOrder(true);
        
        // Find the selected address or use the old single address
        const selectedAddress = session.addresses?.find(addr => addr.id === selectedAddressId);
        const deliveryAddress = selectedAddress || savedAddress;
        
        if (!deliveryAddress || !savedUserDetails.firstName) {
            toast({ variant: 'destructive', title: 'Cannot place order', description: 'Please save your details and select an address first.' });
            setIsPlacingOrder(false);
            return;
        }

        const orderData = {
            restaurantId: restaurant.id,
            cartItems: cartItems.map(item => ({
                foodId: item.id,
                food_name: item.name,
                quantity: item.quantity,
                totalPrice: item.totalPrice,
                variationName: item.variationName,
                selectedChoices: item.selectedChoices,
            })),
            total,
            noteToRider,
            deliveryAddress,
        };

        const result = await placeOrderAction(orderData);
        if (result.success) {
            toast({ title: 'Order Placed!', description: 'Your order has been sent to the restaurant.' });
            setCartItems([]);
            router.push(`/${restaurant.id}`);
        } else {
            toast({ variant: 'destructive', title: 'Order Failed', description: result.error || 'Could not place your order.' });
        }
        setIsPlacingOrder(false);
    }

    const totalCartItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cartItems.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);
    const smallOrderFee = subtotal > 0 && subtotal < 50 ? 15 : 0;
    const platformFee = subtotal > 0 ? 1.3 : 0;
    const total = subtotal + smallOrderFee + platformFee;

    const OrderSummary = () => (
        <>
            <div className="space-y-4">
                {cartItems.map(item => (
                    <div key={item.uniqueId} className="flex justify-between items-start text-sm">
                        <span className="font-semibold pr-2">{item.quantity} x</span>
                        <div className="flex-1">
                            <p className="font-semibold">{item.name}</p>
                            <p className="text-muted-foreground text-xs">{item.variationName}</p>
                            {Object.entries(item.selectedChoices).map(([groupName, options]) => (
                                <p key={groupName} className="text-muted-foreground text-xs">+ {options.join(', ')}</p>
                            ))}
                        </div>
                        <span className="font-semibold">฿{(item.totalPrice * item.quantity).toFixed(2)}</span>
                    </div>
                ))}
            </div>
            <Separator className="my-4"/>
            <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>฿{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span>Small order fee</span>
                    <span>{smallOrderFee > 0 ? `฿${smallOrderFee.toFixed(2)}` : 'Free'}</span>
                </div>
                 <div className="flex justify-between">
                    <span>Platform Fee</span>
                    <span>฿{platformFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span>GST</span>
                    <span>฿0.00</span>
                </div>
            </div>
            <Separator className="my-4"/>
            <div className="flex justify-between font-bold text-xl">
                <span>Total</span>
                <span>฿{total.toFixed(2)}</span>
            </div>
             <p className="text-xs text-muted-foreground">(incl. fees and tax)</p>
        </>
    );

    const OrderSummarySkeleton = () => (
        <div className="space-y-4">
            <div className="flex gap-4">
                <Skeleton className="h-6 w-6" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-4 w-1/4" />
            </div>
            <div className="flex gap-4">
                <Skeleton className="h-6 w-6" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-4 w-1/4" />
            </div>
            <Separator className="my-4" />
             <div className="space-y-2">
                <div className="flex justify-between"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-4 w-1/4" /></div>
                <div className="flex justify-between"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-4 w-1/4" /></div>
             </div>
             <Separator className="my-4" />
             <div className="flex justify-between"><Skeleton className="h-6 w-1/3" /><Skeleton className="h-6 w-1/3" /></div>
        </div>
    );

    return (
        <>
            <div className="bg-gray-100 min-h-screen">
                <TopBar 
                    restaurant={restaurant} 
                    cartItemCount={totalCartItems} 
                    onCartClick={() => {}} 
                    isLoggedIn={session.isLoggedIn} 
                    username={session.displayName}
                />

                <main className="max-w-6xl mx-auto py-8 px-4 grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-6">
                        <h1 className="text-3xl font-bold">Review and place your order</h1>
                        
                        {(() => {
  console.log('🔍 DEBUG - Session data:', {
    isLoggedIn: session.isLoggedIn,
    username: session.username,
    addresses: session.addresses,
    addressCount: session.addresses?.length || 0,
    userAgent: typeof window !== 'undefined' ? navigator.userAgent : 'server'
  });
  return null;
})()}

                        {/* NEW: Use AddressManagement component */}
                        <AddressManagementComponent
                            session={session}
                            selectedAddressId={selectedAddressId}
                            setSelectedAddressId={setSelectedAddressId}
                            noteToRider={noteToRider}
                            setNoteToRider={setNoteToRider}
                        />

                        {/* Keep the old address editing form for backward compatibility */}
                        {isEditingAddress && savedAddress && !session.addresses?.length && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Edit Address</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <Form {...addressForm}>
                                        <form onSubmit={addressForm.handleSubmit(onAddressSubmit)} className="space-y-4">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <FormField control={addressForm.control} name="address" render={({ field }) => (
                                                    <FormItem><FormLabel>Address</FormLabel><FormControl><Input {...field} placeholder="e.g., 5 Great George St" /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                                <FormField control={addressForm.control} name="unit" render={({ field }) => (
                                                    <FormItem><FormLabel>Unit</FormLabel><FormControl><Input {...field} placeholder="e.g., Great George Bldg" /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <FormField control={addressForm.control} name="roomNumber" render={({ field }) => (
                                                    <FormItem><FormLabel>Room Number</FormLabel><FormControl><Input {...field} placeholder="e.g., Floor 12, Apt 1204" /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                                <FormField control={addressForm.control} name="postcode" render={({ field }) => (
                                                    <FormItem><FormLabel>Postcode</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button 
                                                    type="button" 
                                                    variant="outline" 
                                                    onClick={() => setIsEditingAddress(false)}
                                                    className="flex-1"
                                                >
                                                    Cancel
                                                </Button>
                                                <Button type="submit" className="flex-1" disabled={isSubmittingAddress || !addressForm.formState.isDirty}>
                                                    {isSubmittingAddress && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                                    Save Address
                                                </Button>
                                            </div>
                                        </form>
                                    </Form>
                                </CardContent>
                            </Card>
                        )}
                        
                        {/* Delivery Options Card */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Delivery options</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <RadioGroup defaultValue="scheduled">
                                    <div className="flex items-center justify-between p-4 border rounded-md bg-accent">
                                        <div className="flex items-center">
                                            <RadioGroupItem value="scheduled" id="scheduled"/>
                                            <Label htmlFor="scheduled" className="ml-3 font-semibold">Scheduled</Label>
                                        </div>
                                        <div className="text-sm">
                                            <span>Thu 31, 10:45 am - 11:00 am</span>
                                            <Button variant="link" className="ml-2">Edit</Button>
                                        </div>
                                    </div>
                                </RadioGroup>
                            </CardContent>
                        </Card>

                        {/* Personal Details Card */}
                        <Card>
                             <CardHeader className="flex flex-row items-center justify-between">
                                <CardTitle>Personal details</CardTitle>
                                {!isEditingDetails && (
                                    <Button variant="link" onClick={() => setIsEditingDetails(true)}>Change</Button>
                                )}
                            </CardHeader>
                            <CardContent>
                                {isEditingDetails ? (
                                    <Form {...userDetailsForm}>
                                        <form onSubmit={userDetailsForm.handleSubmit(onDetailsSubmit)} className="space-y-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="email">Email</Label>
                                                <Input id="email" type="email" defaultValue={session.username} readOnly className="bg-gray-200"/>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <FormField control={userDetailsForm.control} name="firstName" render={({ field }) => (
                                                    <FormItem><FormLabel>First name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                                <FormField control={userDetailsForm.control} name="lastName" render={({ field }) => (
                                                    <FormItem><FormLabel>Last name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                                )}/>
                                            </div>
                                            <FormField control={userDetailsForm.control} name="phoneNumber" render={({ field }) => (
                                                <FormItem><FormLabel>Mobile Number</FormLabel><FormControl><Input {...field} placeholder="e.g. +66843592250" /></FormControl><FormMessage /></FormItem>
                                            )}/>
                                            <div className="flex justify-end">
                                                <Button type="submit" disabled={isSubmittingDetails || !userDetailsForm.formState.isDirty}>
                                                    {isSubmittingDetails && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                                    Save
                                                </Button>
                                            </div>
                                        </form>
                                    </Form>
                                ) : (
                                     <div className="space-y-2 text-sm">
                                        <p><span className="font-semibold">Email:</span> {session.username}</p>
                                        <p><span className="font-semibold">Name:</span> {savedUserDetails.firstName} {savedUserDetails.lastName}</p>
                                        <p><span className="font-semibold">Phone:</span> {savedUserDetails.phoneNumber}</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <form onSubmit={handlePlaceOrder}>
                         <Button size="lg" className="w-full text-lg h-14" disabled={!canPlaceOrder || isPlacingOrder} type="submit">
                            {isPlacingOrder && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            Place order
                        </Button>
                        </form>
                         <div className="text-xs text-muted-foreground text-center">
                            <p>By making this purchase you agree to our Terms and conditions.</p>
                            <p>I agree that placing the order places me under an obligation to make a payment in accordance with the General Terms and Conditions.</p>
                         </div>
                    </div>

                    {/* Order Summary Card */}
                    <div className="lg:col-span-1">
                        <Card className="sticky top-24">
                            <CardHeader>
                                <CardTitle>Your order from</CardTitle>
                                {isFetchingRestaurant ? <Skeleton className="h-5 w-3/4 mt-1" /> : <p className="text-muted-foreground">{restaurant.restaurant_name}</p>}
                            </CardHeader>
                            <CardContent>
                               {isClient ? <OrderSummary /> : <OrderSummarySkeleton />}
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </>
    );
}