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
import { Home, Briefcase, Plus, Loader2, Edit, MapPin } from 'lucide-react';
import Image from 'next/image';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { updateUserDetailsAction, updateUserAddressAction } from '@/lib/actions/auth.actions';
import { placeOrderAction } from '@/lib/actions/order.actions';
import { getRestaurantHeaderDataAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Skeleton } from '../ui/skeleton';

// ADD THESE NEW IMPORTS
import { AddressCard } from './AddressCard';
import { AddressModal } from './AddressModal';
import { LocationSearchModal } from './LocationSearchModal';
import { 
  addUserAddressAction, 
  updateUserAddressAction_Multiple, 
  deleteUserAddressAction,
  setDefaultAddressAction 
} from '@/lib/actions/auth.actions';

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

// New schema for multiple addresses
const AddressSchema = z.object({
    address: z.string().min(1, 'Address is required.'),
    unit: z.string().optional(),
    roomNumber: z.string().optional(),
    postcode: z.string().min(1, 'Postcode is required.'),
    type: z.enum(['home', 'work', 'other']).default('home'),
    isDefault: z.boolean().default(true),
});

interface CheckoutPageProps {
    session: SessionData;
    placeholderRestaurant: Restaurant;
    address?: UserAddress | null; // Allow null for backward compatibility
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
    
    // ADD NEW MULTIPLE ADDRESS STATE VARIABLES
    const [selectedAddressId, setSelectedAddressId] = useState<string>('');
    const [isAddressLoading, setIsAddressLoading] = useState(false);
    const [editingAddress, setEditingAddress] = useState<UserAddress | undefined>();
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [showSavedAddressesList, setShowSavedAddressesList] = useState(false);
    const [tempAddressData, setTempAddressData] = useState<any>(null);
    const [selectedAddressType, setSelectedAddressType] = useState<'home' | 'work' | 'other'>('home');
    const [isDefaultAddress, setIsDefaultAddress] = useState(true);
    const [addressJustChanged, setAddressJustChanged] = useState(false);
    
    const initialUserDetails = {
        firstName: session.firstName || (session.displayName?.split(' ')[0] || ''),
        lastName: session.lastName || (session.displayName?.split(' ')[1] || ''),
        phoneNumber: session.phoneNumber || ''
    };
    const [savedUserDetails, setSavedUserDetails] = useState<UserDetailsValues>(initialUserDetails);
    const [isEditingDetails, setIsEditingDetails] = useState(!initialUserDetails.firstName || !initialUserDetails.lastName || !initialUserDetails.phoneNumber);
    
    const [isClient, setIsClient] = useState(false);
    const [noteToRider, setNoteToRider] = useState('');

    // ADD useEffect to set default selected address
    useEffect(() => {
        if (session.addresses && session.addresses.length > 0) {
            const defaultAddress = session.addresses.find(addr => addr.isDefault);
            setSelectedAddressId(defaultAddress?.id || session.addresses[0].id);
        }
    }, [session.addresses]);

    // ADD useEffect to initialize default map for no-address state
    useEffect(() => {
        const initializeDefaultMap = () => {
            const mapElement = document.getElementById('default-map');
            if (mapElement && typeof google !== 'undefined' && google.maps) {
                new google.maps.Map(mapElement, {
                    center: { lat: 13.7563, lng: 100.5018 }, // Bangkok center
                    zoom: 12,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    zoomControl: true,
                    styles: [
                        {
                            featureType: "poi",
                            elementType: "labels",
                            stylers: [{ visibility: "off" }]
                        }
                    ]
                });
            }
        };

        const initializeSavedAddressesMap = () => {
            const mapElement = document.getElementById('saved-addresses-map');
            if (mapElement && typeof google !== 'undefined' && google.maps && session.addresses && session.addresses.length > 0) {
                const selectedAddress = session.addresses.find(addr => addr.id === selectedAddressId) || session.addresses[0];
                
                const map = new google.maps.Map(mapElement, {
                    center: selectedAddress.latitude && selectedAddress.longitude 
                        ? { lat: selectedAddress.latitude, lng: selectedAddress.longitude }
                        : { lat: 13.7563, lng: 100.5018 },
                    zoom: 16,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    zoomControl: true,
                    styles: [
                        {
                            featureType: "poi",
                            elementType: "labels",
                            stylers: [{ visibility: "off" }]
                        }
                    ]
                });

                // Add marker for selected address
                if (selectedAddress.latitude && selectedAddress.longitude) {
                    new google.maps.Marker({
                        position: { lat: selectedAddress.latitude, lng: selectedAddress.longitude },
                        map: map,
                        title: selectedAddress.address,
                    });
                }
            }
        };

        const initializeEditingAddressMap = () => {
            const mapElement = document.getElementById('default-map');
            if (mapElement && typeof google !== 'undefined' && google.maps && editingAddress) {
                const map = new google.maps.Map(mapElement, {
                    center: editingAddress.latitude && editingAddress.longitude 
                        ? { lat: editingAddress.latitude, lng: editingAddress.longitude }
                        : { lat: 13.7563, lng: 100.5018 },
                    zoom: 16,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    zoomControl: true,
                    styles: [
                        {
                            featureType: "poi",
                            elementType: "labels",
                            stylers: [{ visibility: "off" }]
                        }
                    ]
                });

                // Add marker for editing address
                if (editingAddress.latitude && editingAddress.longitude) {
                    new google.maps.Marker({
                        position: { lat: editingAddress.latitude, lng: editingAddress.longitude },
                        map: map,
                        title: editingAddress.address,
                    });
                }
            }
        };

        // Initialize appropriate map based on state
        if (!session.addresses || session.addresses.length === 0) {
            // No addresses - initialize default map
            if (typeof google !== 'undefined') {
                setTimeout(initializeDefaultMap, 100);
            } else {
                const checkGoogleMaps = setInterval(() => {
                    if (typeof google !== 'undefined') {
                        clearInterval(checkGoogleMaps);
                        initializeDefaultMap();
                    }
                }, 100);
                setTimeout(() => clearInterval(checkGoogleMaps), 10000);
            }
        } else if (showSavedAddressesList) {
            // Saved addresses view - initialize map with selected address
            if (typeof google !== 'undefined') {
                setTimeout(initializeSavedAddressesMap, 100);
            } else {
                const checkGoogleMaps = setInterval(() => {
                    if (typeof google !== 'undefined') {
                        clearInterval(checkGoogleMaps);
                        initializeSavedAddressesMap();
                    }
                }, 100);
                setTimeout(() => clearInterval(checkGoogleMaps), 10000);
            }
        } else if (editingAddress) {
            // Editing address view - initialize map with editing address location
            if (typeof google !== 'undefined') {
                setTimeout(initializeEditingAddressMap, 100);
            } else {
                const checkGoogleMaps = setInterval(() => {
                    if (typeof google !== 'undefined') {
                        clearInterval(checkGoogleMaps);
                        initializeEditingAddressMap();
                    }
                }, 100);
                setTimeout(() => clearInterval(checkGoogleMaps), 10000);
            }
        }
    }, [session.addresses, showSavedAddressesList, selectedAddressId, editingAddress]);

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
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    
    // UPDATE canPlaceOrder to use multiple addresses or fallback to single address
    const canPlaceOrder = (selectedAddressId || !!savedAddress) && !!savedUserDetails.firstName;

    // ADD NEW HANDLER FUNCTIONS FOR MULTIPLE ADDRESSES
    const handleLocationSelectFromMap = async (data: any) => {
        console.log('🟠 Location selected from map:', data);
        setTempAddressData(data);
        // Don't open modal, just store the data for the form
    };

    // FIXED handleDirectAddressSubmit function
    const handleDirectAddressSubmit = async () => {
        console.log('🟠 Submit clicked');
        console.log('🟠 tempAddressData:', tempAddressData);
        
        if (!tempAddressData) {
            console.log('🔴 No tempAddressData');
            return;
        }
        
        // More robust form field selection
        const allInputs = document.querySelectorAll('input[type="text"], input[placeholder*="Building"], input[placeholder*="Phase"], input[placeholder*="Floor"], input[placeholder*="Company"]');
        console.log('🟠 All inputs found:', allInputs.length);
        
        // Get values by position/index instead of placeholder text
        const inputs = Array.from(allInputs) as HTMLInputElement[];
        const buildingValue = inputs.find(input => input.placeholder.includes('Building') || input.placeholder.includes('Tower'))?.value || '';
        const phaseValue = inputs.find(input => input.placeholder.includes('Phase'))?.value || '';
        const floorValue = inputs.find(input => input.placeholder.includes('Floor'))?.value || '';
        const companyValue = inputs.find(input => input.placeholder.includes('Company'))?.value || '';
        
        console.log('🟠 Form values:', { buildingValue, phaseValue, floorValue, companyValue });
        
        const addressData = {
            address: tempAddressData.address,
            unit: buildingValue || phaseValue || '',
            roomNumber: floorValue || '',
            postcode: tempAddressData.postcode,
            type: selectedAddressType,
            label: companyValue || selectedAddressType,
            isDefault: isDefaultAddress,
            latitude: tempAddressData.latitude,
            longitude: tempAddressData.longitude,
        };
        
        console.log('🟠 Submitting:', addressData);
        
        setIsAddressLoading(true);
        try {
            const result = await addUserAddressAction(addressData);
            console.log('🟠 Result:', result);
            
            if (result?.success) {
                toast({ title: 'Address added successfully!' });
                window.location.reload();
            } else {
                toast({ title: 'Error', description: result?.error || 'Failed to save' });
            }
        } catch (error) {
            console.error('🔴 Error:', error);
            toast({ title: 'Error', description: 'Failed to save address' });
        } finally {
            setIsAddressLoading(false);
        }
    };

    const handleAddAddress = async (data: any) => {
        console.log('🟠 CheckoutPage handleAddAddress called');
        console.log('🟠 Address data:', data);
        
        setIsAddressLoading(true);
        try {
          const result = await addUserAddressAction(data);
          console.log('🟠 addUserAddressAction result:', result);
          
          if (result.success) {
            toast({ title: 'Address added successfully!' });
            console.log('🟠 About to reload page');
            window.location.reload();
          } else {
            console.log('🔴 Failed to add address:', result.error);
            toast({
              title: 'Error',
              description: result.error,
              variant: 'destructive',
            });
          }
        } finally {
          setIsAddressLoading(false);
        }
    };

    const handleEditAddress = (address: UserAddress) => {
        setEditingAddress(address);
        // Go back to the form view instead of opening a modal
        setShowSavedAddressesList(false);
        setTempAddressData({
            address: address.address,
            postcode: address.postcode,
            latitude: address.latitude,
            longitude: address.longitude
        });
        setSelectedAddressType(address.type);
        
        // Pre-fill form fields
        setTimeout(() => {
            const buildingInput = document.querySelector('input[placeholder="Building/Tower name"]') as HTMLInputElement;
            const phaseInput = document.querySelector('input[placeholder="Phase (optional)"]') as HTMLInputElement;
            const floorInput = document.querySelector('input[placeholder="Floor"]') as HTMLInputElement;
            const companyInput = document.querySelector('input[placeholder="Company"]') as HTMLInputElement;
            
            if (buildingInput) buildingInput.value = address.address;
            if (phaseInput) phaseInput.value = address.unit || '';
            if (floorInput) floorInput.value = address.roomNumber || '';
            if (companyInput) companyInput.value = address.label || '';
        }, 100);
    };

    const handleUpdateAddress = async (data: any, addressId?: string) => {
        if (!addressId) {
            // This is a new address
            return handleAddAddress(data);
        }
        
        setIsAddressLoading(true);
        try {
            const result = await updateUserAddressAction_Multiple(addressId, data);
            if (result.success) {
                toast({ title: 'Address updated successfully!' });
                setEditingAddress(undefined);
                setIsEditModalOpen(false);
                window.location.reload();
            } else {
                toast({
                    title: 'Error',
                    description: result.error,
                    variant: 'destructive',
                });
            }
        } finally {
            setIsAddressLoading(false);
        }
    };

    const handleDeleteAddress = async (addressId: string) => {
        if (confirm('Are you sure you want to delete this address?')) {
            try {
                const result = await deleteUserAddressAction(addressId);
                if (result.success) {
                    toast({ title: 'Address deleted successfully!' });
                    window.location.reload();
                } else {
                    toast({
                        title: 'Error',
                        description: result.error,
                        variant: 'destructive',
                    });
                }
            } catch (error) {
                toast({
                    title: 'Error',
                    description: 'Failed to delete address',
                    variant: 'destructive',
                });
            }
        }
    };

    // UPDATED handleSetDefaultAddress function
    const handleSetDefaultAddress = async (addressId: string) => {
        // Update local state immediately for better UX
        setSelectedAddressId(addressId);
        setAddressJustChanged(true);
        
        // Show visual feedback that address was changed
        toast({ 
            title: 'Address updated!', 
            description: 'Selected address has been changed.',
            duration: 2000 
        });
        
        // Reset the "just changed" state after a moment
        setTimeout(() => {
            setAddressJustChanged(false);
        }, 1500);
        
        try {
            const result = await setDefaultAddressAction(addressId);
            if (!result.success) {
                // If backend fails, revert the local state
                const defaultAddress = session.addresses?.find(addr => addr.isDefault);
                setSelectedAddressId(defaultAddress?.id || session.addresses?.[0]?.id || '');
                
                toast({
                    title: 'Error',
                    description: result.error || 'Failed to set default address',
                    variant: 'destructive',
                });
            }
        } catch (error) {
            // If backend fails, revert the local state
            const defaultAddress = session.addresses?.find(addr => addr.isDefault);
            setSelectedAddressId(defaultAddress?.id || session.addresses?.[0]?.id || '');
            
            toast({
                title: 'Error',
                description: 'Failed to set default address',
                variant: 'destructive',
            });
        }
    };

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
                id: 'legacy-' + Date.now(), // Generate unique ID for legacy addresses
                address: values.address,
                unit: values.unit,
                roomNumber: values.roomNumber,
                postcode: values.postcode,
                type: 'home', // Default to home for legacy addresses
                isDefault: true // Legacy single addresses are always default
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
            deliveryAddress, // Use selected address or fallback to saved address
        };

        const result = await placeOrderAction(orderData);
        if (result.success) {
            toast({ title: 'Order Placed!', description: 'Your order has been sent to the restaurant.' });
            setCartItems([]); // Clear the cart
            router.push(`/${restaurant.id}`); // Redirect to storefront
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
                        
                        {/* Delivery Address Card - Proper Flow Implementation */}
                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center justify-between">
                              Delivery address
                              {session.addresses && session.addresses.length > 0 && !showSavedAddressesList && !editingAddress && (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => setShowSavedAddressesList(true)}
                                >
                                  Change
                                </Button>
                              )}
                              {editingAddress && (
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={() => {
                                    setEditingAddress(undefined);
                                    setTempAddressData(null);
                                    setShowSavedAddressesList(true);
                                  }}
                                >
                                  Cancel
                                </Button>
                              )}
                            </CardTitle>
                          </CardHeader>

                          <CardContent className="space-y-4">
                            {session.addresses && session.addresses.length > 0 && !tempAddressData ? (
                              <>
                                {editingAddress ? (
                                  // STATE 4: Edit Address Form - Shows when editing
                                  <>
                                    {/* Google Map showing Bangkok with Edit button */}
                                    <div className="space-y-4">
                                      <div className="relative h-64 rounded-lg overflow-hidden border">
                                        <div id="default-map" className="w-full h-full bg-gray-200"></div>
                                        <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                                          Map data ©2025 Google
                                        </div>
                                      </div>
                                      
                                      {/* Address display and Edit button on same row */}
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-start">
                                          <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                                          <div>
                                            <div className="font-medium text-gray-900">
                                              {editingAddress.address}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                              {editingAddress.postcode}
                                            </div>
                                          </div>
                                        </div>
                                        <Button 
                                          variant="outline" 
                                          size="sm"
                                          onClick={() => setIsEditModalOpen(true)}
                                        >
                                          Edit
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Location Search Modal for editing */}
                                    <LocationSearchModal
                                      isOpen={isEditModalOpen}
                                      onClose={() => setIsEditModalOpen(false)}
                                      onLocationSelect={(data) => {
                                        handleLocationSelectFromMap(data);
                                        setIsEditModalOpen(false);
                                      }}
                                    />

                                    {/* Please enter your full address section */}
                                    <div className="mb-6">
                                      <h3 className="font-medium mb-4">Edit your address details</h3>
                                      
                                      <div className="space-y-4">
                                        <div>
                                          <Input 
                                            placeholder="Building/Tower name" 
                                            className={`mt-1 ${tempAddressData ? 'border-pink-500 border-2' : ''}`}
                                            defaultValue={editingAddress?.unit || ''}
                                          />
                                        </div>
                                        
                                        <div className="grid grid-cols-2 gap-4">
                                          <div>
                                            <Input 
                                              placeholder="Phase (optional)" 
                                              className="mt-1"
                                              defaultValue={editingAddress?.unit || ''}
                                            />
                                          </div>
                                          <div>
                                            <Input 
                                              placeholder="Floor" 
                                              className="mt-1"
                                              defaultValue={editingAddress?.roomNumber || ''}
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <Input 
                                            placeholder="Company" 
                                            className="mt-1"
                                            defaultValue={editingAddress?.label || ''}
                                          />
                                        </div>
                                        
                                        {/* Note to rider section */}
                                        <div>
                                          <Input 
                                            placeholder="Note to rider - e.g. call me when you arrived"
                                            value={noteToRider} 
                                            onChange={(e) => setNoteToRider(e.target.value)}
                                            className="mt-1"
                                          />
                                        </div>
                                      </div>
                                    </div>

                                    {/* Add a Label section */}
                                    <div className="mb-6">
                                      <h3 className="font-medium mb-3">Add a Label</h3>
                                      <div className="flex gap-2 flex-wrap">
                                        <Button 
                                          variant={selectedAddressType === 'home' ? 'default' : 'outline'} 
                                          size="sm" 
                                          className="flex items-center gap-1"
                                          onClick={() => setSelectedAddressType('home')}
                                        >
                                          <Home className="h-4 w-4" />
                                          Home
                                        </Button>
                                        <Button 
                                          variant={selectedAddressType === 'work' ? 'default' : 'outline'} 
                                          size="sm" 
                                          className="flex items-center gap-1"
                                          onClick={() => setSelectedAddressType('work')}
                                        >
                                          <Briefcase className="h-4 w-4" />
                                          Work
                                        </Button>
                                        <Button 
                                          variant={selectedAddressType === 'other' ? 'default' : 'outline'} 
                                          size="sm" 
                                          className="flex items-center gap-1"
                                          onClick={() => setSelectedAddressType('other')}
                                        >
                                          <MapPin className="h-4 w-4" />
                                          Other
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Submit/Update button */}
                                    <Button 
                                      className="w-full bg-pink-600 hover:bg-pink-700 text-white"
                                      disabled={isAddressLoading}
                                      onClick={() => {
                                        console.log('🟠 STATE 4 Submit button clicked');
                                        handleDirectAddressSubmit();
                                      }}
                                    >
                                      {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                      UPDATE ADDRESS
                                    </Button>

                                    {/* Cancel button when editing */}
                                    <Button 
                                      variant="outline"
                                      className="w-full mt-2"
                                      onClick={() => {
                                        setEditingAddress(undefined);
                                        setTempAddressData(null);
                                        setShowSavedAddressesList(true);
                                      }}
                                    >
                                      Cancel
                                    </Button>
                                  </>
                                ) : !showSavedAddressesList ? (
                                  // STATE 2: Clean Address Display (Image 3)
                                  <>
                                    {/* Selected Address Display */}
                                    <div className="flex items-start">
                                      <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                                      <div>
                                        <div className="font-medium text-gray-900">
                                          {session.addresses.find(addr => addr.id === selectedAddressId)?.address || session.addresses[0]?.address}
                                        </div>
                                        <div className="text-sm text-gray-500">
                                          {session.addresses.find(addr => addr.id === selectedAddressId)?.postcode || session.addresses[0]?.postcode}
                                        </div>
                                        {(session.addresses.find(addr => addr.id === selectedAddressId)?.roomNumber || session.addresses[0]?.roomNumber) && (
                                          <div className="text-sm text-gray-500">
                                            Floor: {session.addresses.find(addr => addr.id === selectedAddressId)?.roomNumber || session.addresses[0]?.roomNumber}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Note to rider section */}
                                    <div>
                                      <Label htmlFor="noteToRider" className="text-sm text-gray-600">Note to rider - e.g. call me when you arrived</Label>
                                      <Input 
                                        id="noteToRider"
                                        placeholder="Note to rider" 
                                        value={noteToRider} 
                                        onChange={(e) => setNoteToRider(e.target.value)}
                                        className="mt-1"
                                      />
                                    </div>
                                  </>
                                ) : (
                                  // STATE 3: Saved Addresses List (Image 4) - Simple list only
                                  <>
                                    <div className="flex items-center justify-between mb-4">
                                      <h3 className="font-medium">Saved Addresses</h3>
                                    </div>

                                    {/* Address Selection with Radio Buttons - Simple Cards Only */}
                                    <div className="space-y-3 mb-4">
                                      <RadioGroup
                                        value={selectedAddressId}
                                        onValueChange={(value) => {
                                          setSelectedAddressId(value);
                                          setAddressJustChanged(true);
                                          
                                          // Show immediate feedback
                                          toast({ 
                                            title: 'Address selected!', 
                                            description: 'Your delivery address has been updated.',
                                            duration: 2000 
                                          });
                                          
                                          // Don't go back to clean view immediately
                                          // Let user see the selection for a moment
                                          setTimeout(() => {
                                            setAddressJustChanged(false);
                                          }, 1500);
                                        }}
                                        className="space-y-3"
                                      >
                                        {session.addresses.map((addr) => (
                                          <AddressCard
                                            key={addr.id}
                                            address={addr}
                                            isSelected={selectedAddressId === addr.id}
                                            onEdit={handleEditAddress}
                                            onDelete={handleDeleteAddress}
                                            onSetDefault={handleSetDefaultAddress}
                                            showSelection={true}
                                          />
                                        ))}
                                      </RadioGroup>
                                    </div>

                                    {/* Add Address Button */}
                                    <div className="border-t pt-4">
                                      <Button 
                                        variant="ghost" 
                                        className="w-full justify-start text-left h-auto p-4 border border-dashed border-gray-300 hover:border-gray-400"
                                        onClick={() => {
                                          // Don't change the view, just open the modal directly
                                          setEditingAddress(undefined);
                                          setTempAddressData(null);
                                          // Keep showSavedAddressesList as true so we stay on this screen
                                          setIsEditModalOpen(true); // Open Google Maps modal for new address
                                        }}
                                      >
                                        <Plus className="h-4 w-4 mr-2" />
                                        Add address
                                      </Button>
                                    </div>

                                    {/* Confirm Selection Button */}
                                    <div className="flex gap-3 mt-6 pt-4 border-t">
                                      <Button 
                                        variant="outline"
                                        onClick={() => setShowSavedAddressesList(false)}
                                        className="flex-1"
                                      >
                                        Cancel
                                      </Button>
                                      <Button 
                                        onClick={() => {
                                          setShowSavedAddressesList(false);
                                          toast({ 
                                            title: 'Address confirmed!', 
                                            description: 'Your delivery address is ready.',
                                            duration: 2000 
                                          });
                                        }}
                                        className="flex-1 bg-black text-white hover:bg-gray-800"
                                        disabled={!selectedAddressId}
                                      >
                                        Confirm Address
                                      </Button>
                                    </div>

                                    {/* Contactless delivery toggle */}
                                    <div className="flex items-center justify-between mt-6 pt-4 border-t">
                                      <span className="text-sm">Contactless delivery</span>
                                      <Switch />
                                    </div>

                                    {/* Location Search Modal for adding new address */}
                                    <LocationSearchModal
                                      isOpen={isEditModalOpen}
                                      onClose={() => setIsEditModalOpen(false)}
                                      onLocationSelect={(data) => {
                                        console.log('🟠 New address location selected:', data);
                                        
                                        // For new addresses, create a minimal address object and save directly
                                        const newAddressData = {
                                          address: data.address,
                                          unit: '', // Empty for now, user can edit later
                                          roomNumber: '',
                                          postcode: data.postcode,
                                          type: 'home', // Default to home
                                          label: 'Home',
                                          isDefault: false, // Don't make it default automatically
                                          latitude: data.latitude,
                                          longitude: data.longitude,
                                        };
                                        
                                        setIsEditModalOpen(false);
                                        
                                        // Save the new address directly
                                        handleAddAddress(newAddressData);
                                      }}
                                    />
                                  </>
                                )}
                              </>
                            ) : (
                              // STATE 1: No addresses - show add address prompt
                              <>
                                {/* Google Map showing Bangkok with Edit button */}
                                <div className="space-y-4">
                                  <div className="relative h-64 rounded-lg overflow-hidden border">
                                    <div id="default-map" className="w-full h-full bg-gray-200"></div>
                                    <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                                      Map data ©2025 Google
                                    </div>
                                  </div>
                                  
                                  {/* Address display and Edit button on same row */}
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-start">
                                      <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                                      <div>
                                        <div className="font-medium text-gray-900">
                                          {tempAddressData?.address || 'Bangkok'}
                                        </div>
                                        <div className="text-sm text-gray-500">
                                          {tempAddressData?.postcode || 'Thailand'}
                                        </div>
                                      </div>
                                    </div>
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => setIsEditModalOpen(true)}
                                    >
                                      Edit
                                    </Button>
                                  </div>
                                </div>

                                {/* Location Search Modal for editing */}
                                <LocationSearchModal
                                  isOpen={isEditModalOpen}
                                  onClose={() => setIsEditModalOpen(false)}
                                  onLocationSelect={(data) => {
                                    handleLocationSelectFromMap(data);
                                    setIsEditModalOpen(false);
                                  }}
                                />

                                {/* Please enter your full address section */}
                                <div className="mb-6">
                                  <h3 className="font-medium mb-4">
                                    {editingAddress ? 'Edit your address details' : 'Please enter your full address (mandatory)'}
                                  </h3>
                                  
                                  <div className="space-y-4">
                                    <div>
                                      <Input 
                                        placeholder="Building/Tower name" 
                                        className={`mt-1 ${tempAddressData ? 'border-pink-500 border-2' : ''}`}
                                        defaultValue={editingAddress?.address || ''}
                                      />
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Input 
                                          placeholder="Phase (optional)" 
                                          className="mt-1"
                                          defaultValue={editingAddress?.unit || ''}
                                        />
                                      </div>
                                      <div>
                                        <Input 
                                          placeholder="Floor" 
                                          className="mt-1"
                                          defaultValue={editingAddress?.roomNumber || ''}
                                        />
                                      </div>
                                    </div>

                                    <div>
                                      <Input 
                                        placeholder="Company" 
                                        className="mt-1"
                                        defaultValue={editingAddress?.label || ''}
                                      />
                                    </div>
                                    
                                    {/* Note to rider section */}
                                    <div>
                                      <Input 
                                        placeholder="Note to rider - e.g. call me when you arrived"
                                        value={noteToRider} 
                                        onChange={(e) => setNoteToRider(e.target.value)}
                                        className="mt-1"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Add a Label section */}
                                <div className="mb-6">
                                  <h3 className="font-medium mb-3">Add a Label</h3>
                                  <div className="flex gap-2 flex-wrap">
                                    <Button 
                                      variant={selectedAddressType === 'home' ? 'default' : 'outline'} 
                                      size="sm" 
                                      className="flex items-center gap-1"
                                      onClick={() => setSelectedAddressType('home')}
                                    >
                                      <Home className="h-4 w-4" />
                                      Home
                                    </Button>
                                    <Button 
                                      variant={selectedAddressType === 'work' ? 'default' : 'outline'} 
                                      size="sm" 
                                      className="flex items-center gap-1"
                                      onClick={() => setSelectedAddressType('work')}
                                    >
                                      <Briefcase className="h-4 w-4" />
                                      Work
                                    </Button>
                                    <Button 
                                      variant={selectedAddressType === 'other' ? 'default' : 'outline'} 
                                      size="sm" 
                                      className="flex items-center gap-1"
                                      onClick={() => setSelectedAddressType('other')}
                                    >
                                      <MapPin className="h-4 w-4" />
                                      Other
                                    </Button>
                                  </div>
                                </div>

                                {/* Submit/Update button */}
                                <Button 
                                  className="w-full bg-pink-600 hover:bg-pink-700 text-white"
                                  disabled={isAddressLoading || !tempAddressData}
                                  onClick={() => {
                                    console.log('🟠 STATE 1 Submit button clicked');
                                    handleDirectAddressSubmit();
                                  }}
                                >
                                  {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                  {editingAddress ? 'UPDATE ADDRESS' : 'SUBMIT'}
                                </Button>

                                {/* Cancel button when editing */}
                                {editingAddress && (
                                  <Button 
                                    variant="outline"
                                    className="w-full mt-2"
                                    onClick={() => {
                                      setEditingAddress(undefined);
                                      setTempAddressData(null);
                                      setShowSavedAddressesList(true);
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                )}
                              </>
                            )}
                          </CardContent>
                        </Card>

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