'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { RadioGroup } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Home, Briefcase, Plus, Loader2, MapPin } from 'lucide-react';
import type { UserAddress } from '@/lib/types';
import type { SessionData } from '@/lib/session';
import { AddressCard } from './AddressCard';
import { LocationSearchModal } from './LocationSearchModal';
import { 
  addUserAddressAction, 
  updateUserAddressAction_Multiple, 
  deleteUserAddressAction,
  setDefaultAddressAction 
} from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';

interface AddressManagementProps {
  session: SessionData;
  selectedAddressId: string;
  setSelectedAddressId: (id: string) => void;
  noteToRider: string;
  setNoteToRider: (note: string) => void;
}

export function AddressManagementComponent({ 
  session, 
  selectedAddressId, 
  setSelectedAddressId, 
  noteToRider, 
  setNoteToRider 
}: AddressManagementProps) {
  const { toast } = useToast();
  
  // State for address management
  const [isAddressLoading, setIsAddressLoading] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | undefined>();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showSavedAddressesList, setShowSavedAddressesList] = useState(false);
  const [tempAddressData, setTempAddressData] = useState<any>(null);
  const [selectedAddressType, setSelectedAddressType] = useState<'home' | 'work' | 'other'>('home');
  const [isDefaultAddress, setIsDefaultAddress] = useState(true);
  const [addressJustChanged, setAddressJustChanged] = useState(false);

  // Initialize Google Maps
  useEffect(() => {
    const initializeDefaultMap = () => {
      const mapElement = document.getElementById('default-map');
      if (mapElement && typeof google !== 'undefined' && google.maps) {
        // Clear any existing map
        mapElement.innerHTML = '';
        
        const map = new google.maps.Map(mapElement, {
          center: tempAddressData?.latitude && tempAddressData?.longitude 
            ? { lat: tempAddressData.latitude, lng: tempAddressData.longitude }
            : { lat: 13.7563, lng: 100.5018 },
          zoom: tempAddressData?.latitude && tempAddressData?.longitude ? 16 : 12,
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

        // Add marker if we have coordinates
        if (tempAddressData?.latitude && tempAddressData?.longitude) {
          new google.maps.Marker({
            position: { lat: tempAddressData.latitude, lng: tempAddressData.longitude },
            map: map,
            title: tempAddressData.address,
          });
        }
      }
    };

    const initializeSavedAddressesMap = () => {
      const mapElement = document.getElementById('saved-addresses-map');
      if (mapElement && typeof google !== 'undefined' && google.maps && session.addresses && session.addresses.length > 0) {
        const selectedAddress = session.addresses.find((addr: UserAddress) => addr.id === selectedAddressId) || session.addresses[0];
        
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
    if ((!session.addresses || session.addresses.length === 0) || (tempAddressData && !showSavedAddressesList && !editingAddress)) {
      // No addresses OR new address form with location data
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
  }, [session.addresses, showSavedAddressesList, selectedAddressId, editingAddress, tempAddressData]);

  // Handler functions
  const handleLocationSelectFromMap = async (data: any) => {
    console.log('🟠 Location selected from map:', data);
    setTempAddressData(data);
  };

  const handleDirectAddressSubmit = async () => {
    console.log('🟠 Submit clicked');
    console.log('🟠 tempAddressData:', tempAddressData);
    
    if (!tempAddressData) {
      console.log('🔴 No tempAddressData');
      return;
    }
    
    const allInputs = document.querySelectorAll('input[type="text"], input[placeholder*="Building"], input[placeholder*="Phase"], input[placeholder*="Floor"], input[placeholder*="Company"]');
    console.log('🟠 All inputs found:', allInputs.length);
    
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
      label: companyValue || selectedAddressType, // Use company name as label, fallback to type
      isDefault: isDefaultAddress,
      latitude: tempAddressData.latitude,
      longitude: tempAddressData.longitude,
    };
    
    console.log('🟠 Submitting:', addressData);
    
    setIsAddressLoading(true);
    try {
      const result = editingAddress 
        ? await updateUserAddressAction_Multiple(editingAddress.id, addressData)
        : await addUserAddressAction(addressData);
      
      console.log('🟠 Result:', result);
      
      if (result?.success) {
        toast({ title: editingAddress ? 'Address updated successfully!' : 'Address added successfully!' });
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

  const handleEditAddress = (address: UserAddress) => {
    setEditingAddress(address);
    setShowSavedAddressesList(false);
    setTempAddressData({
      address: address.address,
      postcode: address.postcode,
      latitude: address.latitude,
      longitude: address.longitude
    });
    setSelectedAddressType(address.type);
    
    // Pre-fill form fields with better logic
    setTimeout(() => {
      const buildingInput = document.querySelector('input[placeholder="Building/Tower name"]') as HTMLInputElement;
      const phaseInput = document.querySelector('input[placeholder="Phase (optional)"]') as HTMLInputElement;
      const floorInput = document.querySelector('input[placeholder="Floor"]') as HTMLInputElement;
      const companyInput = document.querySelector('input[placeholder="Company"]') as HTMLInputElement;
      
      if (buildingInput) buildingInput.value = address.unit || '';
      if (phaseInput) phaseInput.value = ''; // Phase is usually empty, stored in unit
      if (floorInput) floorInput.value = address.roomNumber || '';
      
      // Handle company/label field - show custom label if it's different from type
      if (companyInput) {
        const customLabel = address.label && address.label !== address.type && address.label.toLowerCase() !== address.type 
          ? address.label 
          : '';
        companyInput.value = customLabel;
      }
    }, 100);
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

  const handleSetDefaultAddress = async (addressId: string) => {
    setSelectedAddressId(addressId);
    setAddressJustChanged(true);
    
    toast({ 
      title: 'Address updated!', 
      description: 'Selected address has been changed.',
      duration: 2000 
    });
    
    setTimeout(() => {
      setAddressJustChanged(false);
    }, 1500);
    
    try {
      const result = await setDefaultAddressAction(addressId);
      if (!result.success) {
                    const defaultAddress = session.addresses?.find((addr: UserAddress) => addr.isDefault);
        setSelectedAddressId(defaultAddress?.id || session.addresses?.[0]?.id || '');
        
        toast({
          title: 'Error',
          description: result.error || 'Failed to set default address',
          variant: 'destructive',
        });
      }
    } catch (error) {
                  const defaultAddress = session.addresses?.find((addr: UserAddress) => addr.isDefault);
      setSelectedAddressId(defaultAddress?.id || session.addresses?.[0]?.id || '');
      
      toast({
        title: 'Error',
        description: 'Failed to set default address',
        variant: 'destructive',
      });
    }
  };

  return (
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
              // STATE 4: Edit Address Form
              <>
                <div className="space-y-4">
                  <div className="relative h-64 rounded-lg overflow-hidden border">
                    <div id="default-map" className="w-full h-full bg-gray-200"></div>
                    <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                      Map data ©2025 Google
                    </div>
                  </div>
                  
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

                <LocationSearchModal
                  isOpen={isEditModalOpen}
                  onClose={() => setIsEditModalOpen(false)}
                  onLocationSelect={(data) => {
                    handleLocationSelectFromMap(data);
                    setIsEditModalOpen(false);
                  }}
                  isMobile={true}
                />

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

                <Button 
                  className="w-full bg-pink-600 hover:bg-pink-700 text-white"
                  disabled={isAddressLoading}
                  onClick={handleDirectAddressSubmit}
                >
                  {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  UPDATE ADDRESS
                </Button>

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
              // STATE 2: Clean Address Display
              <>
                <div className="flex items-start">
                  <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                  <div>
                    <div className="font-medium text-gray-900">
                      {session.addresses.find((addr: UserAddress) => addr.id === selectedAddressId)?.address || session.addresses[0]?.address}
                    </div>
                    <div className="text-sm text-gray-500">
                      {session.addresses.find((addr: UserAddress) => addr.id === selectedAddressId)?.postcode || session.addresses[0]?.postcode}
                    </div>
                    {(session.addresses.find((addr: UserAddress) => addr.id === selectedAddressId)?.roomNumber || session.addresses[0]?.roomNumber) && (
                      <div className="text-sm text-gray-500">
                        Floor: {session.addresses.find((addr: UserAddress) => addr.id === selectedAddressId)?.roomNumber || session.addresses[0]?.roomNumber}
                      </div>
                    )}
                  </div>
                </div>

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
              // STATE 3: Saved Addresses List
              <>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium">Saved Addresses</h3>
                </div>

                <div className="space-y-3 mb-4">
                  <RadioGroup
                    value={selectedAddressId}
                    onValueChange={(value) => {
                      setSelectedAddressId(value);
                      setAddressJustChanged(true);
                      
                      toast({ 
                        title: 'Address selected!', 
                        description: 'Your delivery address has been updated.',
                        duration: 2000 
                      });
                      
                      setTimeout(() => {
                        setAddressJustChanged(false);
                      }, 1500);
                    }}
                    className="space-y-3"
                  >
                    {session.addresses.map((addr: UserAddress) => (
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

                <div className="border-t pt-4">
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start text-left h-auto p-4 border border-dashed border-gray-300 hover:border-gray-400"
                    onClick={() => {
                      setEditingAddress(undefined);
                      setTempAddressData(null);
                      setIsEditModalOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add address
                  </Button>
                </div>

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

                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <span className="text-sm">Contactless delivery</span>
                  <Switch />
                </div>

                <LocationSearchModal
                  isOpen={isEditModalOpen}
                  onClose={() => setIsEditModalOpen(false)}
                  onLocationSelect={(data) => {
                    handleLocationSelectFromMap(data);
                    setIsEditModalOpen(false);
                    setShowSavedAddressesList(false);
                  }}
                  isMobile={true}
                />
              </>
            )}
          </>
        ) : (
          // STATE 1: No addresses - show add address prompt
          <>
            {/* Only show map if we have location data selected */}
            {tempAddressData && (
              <div className="space-y-4">
                <div className="relative h-64 rounded-lg overflow-hidden border">
                  <div id="default-map" className="w-full h-full bg-gray-200"></div>
                  <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                    Map data ©2025 Google
                  </div>
                </div>
                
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
            )}

            {/* If no location selected, show simple button to select location */}
            {!tempAddressData && (
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Select your location</h3>
                <p className="text-gray-500 mb-4">Choose your delivery address to get started</p>
                <Button 
                  onClick={() => setIsEditModalOpen(true)}
                  className="bg-pink-600 hover:bg-pink-700 text-white"
                >
                  <MapPin className="h-4 w-4 mr-2" />
                  Choose Location
                </Button>
              </div>
            )}

            <LocationSearchModal
              isOpen={isEditModalOpen}
              onClose={() => setIsEditModalOpen(false)}
              onLocationSelect={(data) => {
                handleLocationSelectFromMap(data);
                setIsEditModalOpen(false);
              }}
              isMobile={true}
            />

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

            <Button 
              className="w-full bg-pink-600 hover:bg-pink-700 text-white"
              disabled={isAddressLoading || !tempAddressData}
              onClick={handleDirectAddressSubmit}
            >
              {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingAddress ? 'UPDATE ADDRESS' : 'SUBMIT'}
            </Button>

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
  );
}