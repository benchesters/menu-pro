'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader } from '@googlemaps/js-api-loader';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Home, Briefcase, MapPin, Loader2, Search } from 'lucide-react';
import type { UserAddress } from '@/lib/types';

const AddressFormSchema = z.object({
  address: z.string().min(1, 'Address is required.'),
  unit: z.string().optional(),
  roomNumber: z.string().optional(),
  postcode: z.string().min(1, 'Postcode is required.'),
  type: z.enum(['home', 'work', 'other']).default('home'),
  label: z.string().optional(),
  isDefault: z.boolean().default(false),
});

type AddressFormValues = z.infer<typeof AddressFormSchema>;

interface AddressModalProps {
  trigger: React.ReactNode;
  address?: UserAddress;
  onSave: (data: AddressFormValues, addressId?: string) => Promise<void>;
  isLoading?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddressModal({ 
  trigger, 
  address, 
  onSave, 
  isLoading, 
  open: externalOpen, 
  onOpenChange: externalOnOpenChange 
}: AddressModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);
  const [showMapSearch, setShowMapSearch] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  
  const autocompleteRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const autocompleteInstance = useRef<google.maps.places.Autocomplete | null>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markerInstance = useRef<google.maps.Marker | null>(null);

  // Use external control if provided, otherwise use internal state
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = externalOnOpenChange || setInternalOpen;
  
  const form = useForm<AddressFormValues>({
    resolver: zodResolver(AddressFormSchema),
    defaultValues: {
      address: address?.address || '',
      unit: address?.unit || '',
      roomNumber: address?.roomNumber || '',
      postcode: address?.postcode || '',
      type: address?.type || 'home',
      label: address?.label || '',
      isDefault: address?.isDefault || false,
    },
  });

  // Load Google Maps API
  useEffect(() => {
    const loadGoogleMaps = async () => {
      if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
        console.warn('Google Maps API key not found');
        return;
      }

      try {
        const loader = new Loader({
          apiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
          version: 'weekly',
          libraries: ['places', 'maps'],
        });

        await loader.load();
        setIsGoogleMapsLoaded(true);
      } catch (error) {
        console.error('Error loading Google Maps:', error);
      }
    };

    loadGoogleMaps();
  }, []);

  // Initialize Google Maps components when modal opens
  useEffect(() => {
    if (open && isGoogleMapsLoaded && showMapSearch) {
      initializeGoogleMaps();
    }

    return () => {
      // Cleanup
      if (autocompleteInstance.current) {
        google.maps.event.clearInstanceListeners(autocompleteInstance.current);
      }
    };
  }, [open, isGoogleMapsLoaded, showMapSearch]);

  const initializeGoogleMaps = () => {
    if (!autocompleteRef.current || !mapRef.current) return;

    // Initialize map
    const map = new google.maps.Map(mapRef.current, {
      center: { lat: 13.7563, lng: 100.5018 }, // Bangkok, Thailand default
      zoom: 15,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
    });
    mapInstance.current = map;

    // Use the new PlaceAutocompleteElement (recommended by Google)
    try {
      // Try new API first
      const autocompleteElement = new google.maps.places.PlaceAutocompleteElement({
        componentRestrictions: { country: 'th' },
      });
      
      if (autocompleteRef.current.parentNode) {
        autocompleteRef.current.style.display = 'none';
        autocompleteRef.current.parentNode.insertBefore(autocompleteElement, autocompleteRef.current);
      }

      autocompleteElement.addEventListener('gmp-placeselect', (event: any) => {
        const place = event.place;
        if (place.geometry && place.geometry.location) {
          handlePlaceSelect(place);
        }
      });

      autocompleteInstance.current = autocompleteElement;
    } catch (error) {
      // Fallback to old API if new one isn't available
      console.warn('New PlaceAutocompleteElement not available, using legacy Autocomplete');
      const autocomplete = new google.maps.places.Autocomplete(autocompleteRef.current, {
        fields: ['place_id', 'formatted_address', 'address_components', 'geometry'],
        componentRestrictions: { country: 'th' },
      });
      
      autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (place.geometry && place.geometry.location) {
          handlePlaceSelect(place);
        }
      });

      autocompleteInstance.current = autocomplete;
    }
  };

  const handlePlaceSelect = (place: google.maps.places.PlaceResult) => {
    if (!place.geometry?.location) return;
    
    const location = place.geometry.location;
    const lat = location.lat();
    const lng = location.lng();

    // Update map
    if (mapInstance.current) {
      mapInstance.current.setCenter({ lat, lng });
      mapInstance.current.setZoom(17);

      // Remove existing marker
      if (markerInstance.current) {
        markerInstance.current.setMap(null);
      }

      // Add new marker
      const marker = new google.maps.Marker({
        position: { lat, lng },
        map: mapInstance.current,
        title: place.formatted_address,
      });
      markerInstance.current = marker;
    }

    // Extract address components
    const addressComponents = place.address_components || [];
    const getComponent = (type: string) => {
      const component = addressComponents.find(comp => comp.types.includes(type));
      return component?.long_name || '';
    };

    const streetNumber = getComponent('street_number');
    const route = getComponent('route');
    const subpremise = getComponent('subpremise');
    const postalCode = getComponent('postal_code');

    // Format the address
    const formattedAddress = [streetNumber, route].filter(Boolean).join(' ') || place.formatted_address || '';

    // Auto-fill form
    form.setValue('address', formattedAddress);
    form.setValue('unit', subpremise);
    form.setValue('postcode', postalCode);
    
    setSearchValue(place.formatted_address || '');
  };

  // Reset form when address changes or modal opens
  useEffect(() => {
    if (open && address) {
      form.reset({
        address: address.address || '',
        unit: address.unit || '',
        roomNumber: address.roomNumber || '',
        postcode: address.postcode || '',
        type: address.type || 'home',
        label: address.label || '',
        isDefault: address.isDefault || false,
      });
    } else if (open && !address) {
      form.reset({
        address: '',
        unit: '',
        roomNumber: '',
        postcode: '',
        type: 'home',
        label: '',
        isDefault: false,
      });
    }
  }, [open, address, form]);

  const onSubmit = async (data: AddressFormValues) => {
    await onSave(data, address?.id);
    setOpen(false);
    setShowMapSearch(false);
    form.reset();
  };

  const addressTypes = [
    { value: 'home', label: 'Home', icon: Home },
    { value: 'work', label: 'Work', icon: Briefcase },
    { value: 'other', label: 'Other', icon: MapPin },
  ];

  return (
    <Dialog open={open} onOpenChange={(newOpen) => {
      setOpen(newOpen);
      if (!newOpen) {
        setShowMapSearch(false);
        setSearchValue('');
      }
    }}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent 
        className={`${showMapSearch ? 'sm:max-w-4xl' : 'sm:max-w-md'}`}
        aria-describedby="address-modal-description"
      >
        <DialogHeader>
          <DialogTitle>
            {address ? 'Edit Address' : 'Add New Address'}
          </DialogTitle>
          <p id="address-modal-description" className="text-sm text-muted-foreground">
            {address ? 'Update your delivery address details' : 'Add a new delivery address to your account'}
          </p>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Address Search Toggle */}
            <div className="flex gap-2">
              <Button
                type="button"
                variant={showMapSearch ? "secondary" : "outline"}
                onClick={() => setShowMapSearch(!showMapSearch)}
                className="flex-1"
                disabled={!isGoogleMapsLoaded}
              >
                <Search className="h-4 w-4 mr-2" />
                {showMapSearch ? 'Hide Map' : 'Search on Map'}
              </Button>
            </div>

            {/* Google Maps Search */}
            {showMapSearch && isGoogleMapsLoaded && (
              <div className="space-y-4">
                <div>
                  <Label>Search Address</Label>
                  <Input
                    ref={autocompleteRef}
                    placeholder="Search for an address..."
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                  />
                </div>
                <div 
                  ref={mapRef} 
                  className="w-full h-64 rounded-lg border"
                />
              </div>
            )}

            {/* Manual Address Input */}
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter your address" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Unit" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="roomNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Room (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Room" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <FormField
              control={form.control}
              name="postcode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Postcode</FormLabel>
                  <FormControl>
                    <Input placeholder="Postcode" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address Type</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex gap-4"
                    >
                      {addressTypes.map((type) => (
                        <div key={type.value} className="flex items-center space-x-2">
                          <RadioGroupItem value={type.value} id={type.value} />
                          <Label htmlFor={type.value} className="flex items-center gap-1">
                            <type.icon className="h-4 w-4" />
                            {type.label}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Custom Label (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Mom's House, Office" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="isDefault"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Set as Default Address</FormLabel>
                    <div className="text-sm text-muted-foreground">
                      Use this address for future orders
                    </div>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            
            <div className="flex gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading} className="flex-1">
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {address ? 'Update' : 'Add'} Address
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}