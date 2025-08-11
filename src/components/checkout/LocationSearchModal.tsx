'use client';

import { useState, useEffect, useRef } from 'react';
import { Loader } from '@googlemaps/js-api-loader';
import { X, MapPin, ArrowLeft } from 'lucide-react';

interface LocationSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationSelect: (location: {
    address: string;
    unit?: string;
    postcode: string;
    latitude?: number;
    longitude?: number;
  }) => void;
  isMobile?: boolean;
}

export function LocationSearchModal({ isOpen, onClose, onLocationSelect, isMobile = false }: LocationSearchModalProps) {
  const [searchValue, setSearchValue] = useState('');
  const [searchResults, setSearchResults] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<any>(null);
  
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markerInstance = useRef<google.maps.Marker | null>(null);
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);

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

  // Initialize map when modal opens
  useEffect(() => {
    if (isOpen && isGoogleMapsLoaded && mapRef.current) {
      initializeMap();
    }
  }, [isOpen, isGoogleMapsLoaded]);

  const initializeMap = () => {
    if (!mapRef.current) return;

    // Initialize map centered on Bangkok
    const map = new google.maps.Map(mapRef.current, {
      center: { lat: 13.7563, lng: 100.5018 },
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

    mapInstance.current = map;
    
    // Initialize services
    autocompleteService.current = new google.maps.places.AutocompleteService();
    placesService.current = new google.maps.places.PlacesService(map);
  };

  // Handle search input
  const handleSearchInput = (value: string) => {
    setSearchValue(value);
    
    if (value.length > 2 && autocompleteService.current) {
      autocompleteService.current.getPlacePredictions(
        {
          input: value,
          componentRestrictions: { country: 'th' },
          locationBias: {
            radius: 50000, // 50km radius
            center: { lat: 13.7563, lng: 100.5018 } // Bangkok center
          },
          sessionToken: new google.maps.places.AutocompleteSessionToken()
        },
        (predictions, status) => {
          if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
            setSearchResults(predictions.slice(0, 6));
          } else {
            setSearchResults([]);
          }
        }
      );
    } else {
      setSearchResults([]);
    }
  };

  // Handle place selection
  const handlePlaceSelect = (prediction: google.maps.places.AutocompletePrediction) => {
    if (!placesService.current || !mapInstance.current) return;

    placesService.current.getDetails(
      {
        placeId: prediction.place_id,
        fields: ['formatted_address', 'address_components', 'geometry', 'name']
      },
      (place, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && place && place.geometry?.location) {
          const location = place.geometry.location;
          const lat = location.lat();
          const lng = location.lng();

          // Update map
          mapInstance.current!.setCenter({ lat, lng });
          mapInstance.current!.setZoom(16);

          // Remove existing marker
          if (markerInstance.current) {
            markerInstance.current.setMap(null);
          }

          // Add new marker
          const marker = new google.maps.Marker({
            position: { lat, lng },
            map: mapInstance.current!,
            title: place.name || place.formatted_address,
          });
          markerInstance.current = marker;

          // Extract postal code
          const addressComponents = place.address_components || [];
          const getComponent = (type: string) => {
            const component = addressComponents.find(comp => comp.types.includes(type));
            return component?.long_name || '';
          };

          const postalCode = getComponent('postal_code') || '10110';

          // Use place name if available
          let displayAddress = place.name || place.formatted_address || '';
          
          if (place.name && place.formatted_address && 
              place.name !== place.formatted_address &&
              !place.formatted_address.includes(place.name)) {
            displayAddress = `${place.name}, ${place.formatted_address}`;
          }

          setSearchValue(displayAddress);
          setSearchResults([]);
          
          // Store selected place for submission
          setSelectedPlace({
            address: displayAddress,
            postcode: postalCode,
            placeId: prediction.place_id,
            coordinates: { lat, lng }
          });
        }
      }
    );
  };

  const handleSubmit = () => {
    if (selectedPlace) {
      onLocationSelect({
        address: selectedPlace.address,
        postcode: selectedPlace.postcode,
        latitude: selectedPlace.coordinates.lat,
        longitude: selectedPlace.coordinates.lng
      });
      onClose();
    } else if (searchValue) {
      onLocationSelect({
        address: searchValue,
        postcode: '10110'
      });
      onClose();
    }
  };

  if (!isOpen) return null;

  // Mobile full-screen layout
  if (isMobile) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Mobile Header */}
        <div className="flex items-center justify-between p-4 border-b bg-white">
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-lg font-semibold">Select Location</h2>
          <div className="w-9" /> {/* Spacer for centering */}
        </div>

        {/* Mobile Search Section */}
        <div className="p-4 border-b bg-white relative z-10">
          <div className="relative">
            <input
              type="text"
              value={searchValue}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Search for an address..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none pr-10"
              autoFocus
            />
            <MapPin className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          </div>

          {/* Mobile Search Results - Full width overlay */}
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full bg-white border-b border-gray-200 z-20 max-h-64 overflow-y-auto">
              <div className="p-2">
                <p className="text-sm font-medium text-gray-700 mb-2 px-2">Suggestions:</p>
                {searchResults.map((prediction) => (
                  <div
                    key={prediction.place_id}
                    onClick={() => handlePlaceSelect(prediction)}
                    className="flex items-center p-3 hover:bg-gray-50 cursor-pointer rounded-lg"
                  >
                    <MapPin className="h-5 w-5 text-gray-400 mr-3 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-900 truncate">
                        {prediction.structured_formatting.main_text}
                      </div>
                      <div className="text-sm text-gray-500 truncate">
                        {prediction.structured_formatting.secondary_text}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Map Section - Takes all remaining space */}
        <div className="flex-1 relative">
          <div 
            ref={mapRef} 
            className="w-full h-full"
          />
        </div>

        {/* Mobile Footer - Fixed at bottom */}
        <div className="p-4 bg-white border-t">
          <button
            onClick={handleSubmit}
            disabled={!searchValue}
            className="w-full py-3 bg-pink-600 hover:bg-pink-700 disabled:bg-gray-300 text-white font-medium rounded-lg transition-colors"
          >
            CONFIRM LOCATION
          </button>
        </div>
      </div>
    );
  }

  // Desktop modal layout (unchanged)
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-lg font-semibold flex items-center">
              <MapPin className="h-5 w-5 mr-2" />
              What's your exact location?
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Providing your location enables more accurate search and delivery ETA, seamless order tracking and personalised recommendations.
            </p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content - Single Column Layout */}
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* Search Section at Top */}
          <div className="p-6 border-b flex-shrink-0 relative z-10">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Enter your address
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchValue}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Search for an address..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none pr-10"
              />
              <MapPin className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            </div>

            {/* Search Results - Overlay positioned */}
            {searchResults.length > 0 && (
              <div className="absolute left-6 right-6 mt-4 z-20">
                <p className="text-sm font-medium text-gray-700 mb-2">Did you mean:</p>
                <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg bg-white shadow-lg">
                  <div className="space-y-1 p-2">
                    {searchResults.map((prediction) => (
                      <div
                        key={prediction.place_id}
                        onClick={() => handlePlaceSelect(prediction)}
                        className="flex items-center p-3 hover:bg-gray-50 cursor-pointer rounded-lg"
                      >
                        <MapPin className="h-5 w-5 text-gray-400 mr-3 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-gray-900 truncate">
                            {prediction.structured_formatting.main_text}
                          </div>
                          <div className="text-sm text-gray-500 truncate">
                            {prediction.structured_formatting.secondary_text}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Map Section - Takes remaining space */}
          <div className="flex-1 p-6 min-h-0">
            <div 
              ref={mapRef} 
              className="w-full h-full min-h-[300px] rounded-lg border border-gray-200"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50 rounded-b-lg">
          <div className="flex gap-3 justify-end">
            <button
              onClick={onClose}
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!searchValue}
              className="px-8 py-2 bg-pink-600 hover:bg-pink-700 disabled:bg-gray-300 text-white font-medium rounded-lg transition-colors"
            >
              SUBMIT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}