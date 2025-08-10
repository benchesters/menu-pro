"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MapPin, Edit, Trash2, Home, Briefcase, Plus, Loader2 } from 'lucide-react';
import { RadioGroup } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';

// Define types to match your existing structure
interface UserAddress {
  id: string;
  address: string;
  unit?: string;
  roomNumber?: string;
  postcode: string;
  type: 'home' | 'work' | 'other';
  isDefault?: boolean;
  label?: string;
  latitude?: number;
  longitude?: number;
}

interface SessionData {
  isLoggedIn?: boolean;
  username?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  addresses?: UserAddress[];
  address?: UserAddress; // Legacy single address
}

interface CheckoutPageProps {
  session?: SessionData;
  placeholderRestaurant?: any;
  address?: UserAddress; // Legacy single address
}

export function CheckoutPage({ session = {}, placeholderRestaurant, address }: CheckoutPageProps) {
  console.log('🟠 CheckoutPage rendered with:', { session, placeholderRestaurant, address });
  
  // State management
  const [showSavedAddressesList, setShowSavedAddressesList] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | undefined>();
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [selectedAddressType, setSelectedAddressType] = useState<'home' | 'work' | 'other'>('home');
  const [isAddressLoading, setIsAddressLoading] = useState(false);
  const [tempAddressData, setTempAddressData] = useState<any>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [noteToRider, setNoteToRider] = useState('');

  // Initialize selected address on component mount
  useEffect(() => {
    if (session?.addresses && session.addresses.length > 0) {
      const defaultAddr = session.addresses.find(addr => addr.isDefault) || session.addresses[0];
      if (defaultAddr) {
        setSelectedAddressId(defaultAddr.id);
      }
    } else if (address) {
      // Legacy system: single address passed as prop
      console.log('Using legacy single address:', address);
      setSelectedAddressId(address.id || 'legacy');
    }
  }, [session?.addresses, address]);

  // Get currently selected address (handle both systems)
  const selectedAddress = session?.addresses?.find(addr => addr.id === selectedAddressId) || 
                         (selectedAddressId === 'legacy' ? address : undefined);

  // Handle functions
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

  const handleCancelEdit = () => {
    setEditingAddress(undefined);
    setTempAddressData(null);
    setShowSavedAddressesList(true); // Go back to address list
  };

  const handleAddressSubmit = async () => {
    try {
      // Get form values
      const buildingInput = document.querySelector('input[placeholder*="Building"]') as HTMLInputElement;
      const phaseInput = document.querySelector('input[placeholder*="Phase"]') as HTMLInputElement;
      const floorInput = document.querySelector('input[placeholder*="Floor"]') as HTMLInputElement;
      const companyInput = document.querySelector('input[placeholder*="Company"]') as HTMLInputElement;

      const addressData = {
        address: tempAddressData?.address || editingAddress?.address || 'Default Address',
        unit: buildingInput?.value || phaseInput?.value || '',
        roomNumber: floorInput?.value || '',
        postcode: tempAddressData?.postcode || editingAddress?.postcode || '10110',
        type: selectedAddressType,
        label: companyInput?.value || selectedAddressType,
        latitude: tempAddressData?.latitude || editingAddress?.latitude,
        longitude: tempAddressData?.longitude || editingAddress?.longitude
      };

      console.log('Submitting address:', addressData);
      
      // Reset states after successful submission
      setEditingAddress(undefined);
      setShowSavedAddressesList(false);
      setTempAddressData(null);
      
      // You would call your action here:
      // if (editingAddress) {
      //   await updateUserAddressAction_Multiple(editingAddress.id, addressData);
      // } else {
      //   await addUserAddressAction(addressData);
      // }
      
    } catch (error) {
      console.error('Error submitting address:', error);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      if (addressId === 'legacy') {
        console.log('Cannot delete legacy address');
        return;
      }
      console.log('Deleting address:', addressId);
      // await deleteUserAddressAction(addressId);
    } catch (error) {
      console.error('Error deleting address:', error);
    }
  };

  const handleAddNewAddress = () => {
    setEditingAddress(undefined);
    setTempAddressData(null);
    setShowSavedAddressesList(false);
    setSelectedAddressType('home');
  };

  const handleLocationSelectFromMap = async (data: any) => {
    console.log('🟠 Location selected from map:', data);
    setTempAddressData(data);
    setIsEditModalOpen(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Delivery address
          {session?.addresses && session.addresses.length > 0 && !showSavedAddressesList && !editingAddress && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowSavedAddressesList(true)}
            >
              Change
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* MAIN CONDITIONAL LOGIC - Following your working version pattern */}
        {session?.addresses && session.addresses.length > 0 ? (
          <>
            {editingAddress ? (
              // STATE 4: Edit Address Form - Shows when editing
              <>
                {/* Google Map display for editing */}
                <div className="space-y-4">
                  <div className="relative h-64 rounded-lg overflow-hidden border">
                    <div id="default-map" className="w-full h-full bg-gray-200 flex items-center justify-center">
                      <div className="text-gray-500">Google Map Loading...</div>
                    </div>
                    <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                      Map data ©2025 Google
                    </div>
                  </div>
                  
                  {/* Address display and Edit button */}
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

                {/* Address form for editing */}
                <div className="mb-6">
                  <h3 className="font-medium mb-4">Edit your address details</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <Input 
                        placeholder="Building/Tower name" 
                        className="mt-1 border-pink-500 border-2"
                        defaultValue={editingAddress.unit || ''}
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Input 
                          placeholder="Phase (optional)" 
                          className="mt-1"
                          defaultValue={editingAddress.unit || ''}
                        />
                      </div>
                      <div>
                        <Input 
                          placeholder="Floor" 
                          className="mt-1"
                          defaultValue={editingAddress.roomNumber || ''}
                        />
                      </div>
                    </div>

                    <div>
                      <Input 
                        placeholder="Company" 
                        className="mt-1"
                        defaultValue={editingAddress.label || ''}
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

                {/* Update/Cancel buttons */}
                <div className="flex gap-2">
                  <Button 
                    className="flex-1 bg-pink-600 hover:bg-pink-700 text-white"
                    disabled={isAddressLoading}
                    onClick={handleAddressSubmit}
                  >
                    {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    UPDATE ADDRESS
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </Button>
                </div>
              </>
            ) : showSavedAddressesList ? (
              // STATE 3: Saved Addresses List
              <>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium">Saved Addresses</h3>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setShowSavedAddressesList(false)}
                  >
                    Cancel
                  </Button>
                </div>

                {/* Address List */}
                <div className="space-y-3">
                  {session.addresses.map((addressItem) => (
                    <div
                      key={addressItem.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center">
                        <input
                          type="radio"
                          name="selectedAddress"
                          value={addressItem.id}
                          checked={selectedAddressId === addressItem.id}
                          onChange={() => setSelectedAddressId(addressItem.id)}
                          className="mr-3"
                        />
                        <div>
                          <div className="font-medium">
                            {addressItem.label || addressItem.address}
                          </div>
                          <div className="text-sm text-gray-600">
                            {addressItem.address}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditAddress(addressItem)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteAddress(addressItem.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}

                  {/* Add Address Button */}
                  <Button
                    variant="ghost"
                    className="w-full border border-dashed"
                    onClick={handleAddNewAddress}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add address
                  </Button>
                </div>

                {/* Contactless delivery toggle */}
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <span className="text-sm">Contactless delivery</span>
                  <Switch />
                </div>
              </>
            ) : (
              // STATE 2: Clean Address Display
              <>
                {/* Selected Address Display */}
                <div className="flex items-start">
                  <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                  <div>
                    <div className="font-medium text-gray-900">
                      {selectedAddress?.address}
                    </div>
                    <div className="text-sm text-gray-500">
                      {selectedAddress?.postcode}
                    </div>
                    {selectedAddress?.unit && (
                      <div className="text-sm text-gray-500">
                        {selectedAddress.unit}
                      </div>
                    )}
                    {selectedAddress?.roomNumber && (
                      <div className="text-sm text-gray-500">
                        Floor: {selectedAddress.roomNumber}
                      </div>
                    )}
                  </div>
                </div>

                {/* Note to rider */}
                <div className="pt-4 border-t">
                  <Label htmlFor="noteToRider" className="text-sm text-gray-600">
                    Note to rider - e.g. call me when you arrived
                  </Label>
                  <Input 
                    id="noteToRider"
                    placeholder="Note to rider" 
                    value={noteToRider} 
                    onChange={(e) => setNoteToRider(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </>
            )}
          </>
        ) : (
          // STATE 1: No addresses - show add address prompt
          <>
            {/* Google Map */}
            <div className="space-y-4">
              <div className="relative h-64 rounded-lg overflow-hidden border">
                <div id="default-map" className="w-full h-full bg-gray-200 flex items-center justify-center">
                  <div className="text-gray-500">Google Map Loading...</div>
                </div>
                <div className="absolute bottom-2 left-2 text-xs text-gray-600 bg-white px-2 py-1 rounded">
                  Map data ©2025 Google
                </div>
              </div>
              
              {/* Address display and Edit button */}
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

            {/* Address form for new users */}
            <div className="mb-6">
              <h3 className="font-medium mb-4">Please enter your full address (mandatory)</h3>
              
              <div className="space-y-4">
                <div>
                  <Input 
                    placeholder="Building/Tower name" 
                    className={`mt-1 ${tempAddressData ? 'border-pink-500 border-2' : ''}`}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Input 
                      placeholder="Phase (optional)" 
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Input 
                      placeholder="Floor" 
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Input 
                    placeholder="Company" 
                    className="mt-1"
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

            {/* Submit button */}
            <Button 
              className="w-full bg-pink-600 hover:bg-pink-700 text-white"
              disabled={isAddressLoading || !tempAddressData}
              onClick={handleAddressSubmit}
            >
              {isAddressLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              SUBMIT
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}