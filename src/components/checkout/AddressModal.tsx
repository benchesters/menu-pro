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
  const autocompleteInstance = useRef<any>(null); // Use any to handle both types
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
        // Handle different cleanup methods for different types
        if (typeof autocompleteInstance.current.remove === 'function') {
          // PlaceAutocompleteElement cleanup
          autocompleteInstance.current.remove();
        } else if (google.maps?.event?.clearInstanceListeners) {
          // Legacy Autocomplete cleanup
          google.maps.event.clearInstanceListeners(autocompleteInstance.current);
        }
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
      styles: [
        {
          featureType: "poi",
          elementType: "labels",
          stylers: [{ visibility: "off" }]
        }
      ]
    });
    mapInstance.current = map;

    // Initialize autocomplete with custom results display
    const autocomplete = new google.maps.places.Autocomplete(autocompleteRef.current, {
      fields: ['place_id', 'formatted_address', 'address_components', 'geometry', 'name'],
      componentRestrictions: { country: 'th' },
      types: ['address']
    });
    
    // Customize the autocomplete dropdown to match the design
    setTimeout(() => {
      const pacContainer = document.querySelector('.pac-container') as HTMLElement;
      if (pacContainer) {
        pacContainer.style.display = 'none'; // Hide default dropdown
      }
    }, 100);

    autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace();
      if (place.geometry && place.geometry.location) {
        handlePlaceSelect(place);
      }
    });

    // Add custom search results handling
    autocompleteRef.current.addEventListener('input', (e: Event) => {
      const target = e.target as HTMLInputElement;
      const query = target.value;
      if (query.length > 2) {
        // Create custom search results that match the design
        createCustomSearchResults(query);
      } else {
        // Clear results if query is too short
        const resultsContainer = document.getElementById('places-results');
        if (resultsContainer) {
          resultsContainer.innerHTML = '';
        }
      }
    });

    autocompleteInstance.current = autocomplete;
  };

  const createCustomSearchResults = (query: string) => {
    const resultsContainer = document.getElementById('places-results');
    if (!resultsContainer) return;

    // Use Places API to get predictions
    const service = new google.maps.places.AutocompleteService();
    service.getPlacePredictions(
      {
        input: query,
        componentRestrictions: { country: 'th' },
        types: ['address']
      },
      (predictions, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
          renderCustomResults(predictions.slice(0, 4)); // Show top 4 results
        }
      }
    );
  };

  const renderCustomResults = (predictions: google.maps.places.AutocompletePrediction[]) => {
    const resultsContainer = document.getElementById('places-results');
    if (!resultsContainer) return;

    resultsContainer.innerHTML = '';
    
    if (predictions.length > 0) {
      const didYouMean = document.createElement('div');
      didYouMean.className = 'text-sm font-medium text-gray-700 mb-2';
      didYouMean.textContent = 'Did you mean:';
      resultsContainer.appendChild(didYouMean);
    }

    predictions.forEach((prediction) => {
      const resultItem = document.createElement('div');
      resultItem.className = 'flex items-center p-3 hover:bg-gray-50 cursor-pointer rounded-lg border border-gray-100';
      
      resultItem.innerHTML = `
        <div class="flex items-center flex-1">
          <svg class="w-5 h-5 text-gray-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
          </svg>
          <div>
            <div class="font-medium text-gray-900">${prediction.structured_formatting.main_text}</div>
            <div class="text-sm text-gray-500">${prediction.structured_formatting.secondary_text || ''}</div>
          </div>
        </div>
      `;
      
      resultItem.addEventListener('click', () => {
        selectPrediction(prediction);
      });
      
      resultsContainer.appendChild(resultItem);
    });
  };

  const selectPrediction = (prediction: google.maps.places.AutocompletePrediction) => {
    const service = new google.maps.places.PlacesService(mapInstance.current!);
    
    service.getDetails(
      {
        placeId: prediction.place_id,
        fields: ['formatted_address', 'address_components', 'geometry', 'name']
      },
      (place, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && place) {
          handlePlaceSelect(place);
          // Clear search results
          const resultsContainer = document.getElementById('places-results');
          if (resultsContainer) {
            resultsContainer.innerHTML = '';
          }
        }
      }
    );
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
                variant={showMapSearch ? "default" : "outline"}
                onClick={() => setShowMapSearch(!showMapSearch)}
                className="flex-1"
                disabled={!isGoogleMapsLoaded}
              >
                <MapPin className="h-4 w-4 mr-2" />
                {showMapSearch ? 'Hide Location Search' : "What's your exact location?"}
              </Button>
            </div>

            {/* Google Maps Search */}
            {showMapSearch && isGoogleMapsLoaded && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Enter your address</Label>
                  <div className="relative">
                    <Input
                      ref={autocompleteRef}
                      placeholder="Search for an address..."
                      value={searchValue}
                      onChange={(e) => setSearchValue(e.target.value)}
                      className="pr-10"
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  </div>
                  
                  {/* Search Results */}
                  <div id="places-results" className="space-y-2 max-h-48 overflow-y-auto">
                    {/* Results will be populated by Google Places */}
                  </div>
                  
                  <div className="text-sm text-gray-600">
                    <p>Providing your location enables more accurate search and delivery ETA, seamless order tracking and personalised recommendations.</p>
                  </div>
                </div>
                
                <div 
                  ref={mapRef} 
                  className="w-full h-64 rounded-lg border border-gray-200"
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