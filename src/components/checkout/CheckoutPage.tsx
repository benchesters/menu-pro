"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MapPin, Edit, Trash2 } from 'lucide-react';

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
  
  // Early return if component is not ready
  if (!session) {
    return (
      <div className="w-full max-w-2xl mx-auto">
        <Card>
          <CardContent className="p-6">
            <div>Loading...</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // State management
  const [showSavedAddressesList, setShowSavedAddressesList] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [selectedAddressType, setSelectedAddressType] = useState<'home' | 'work' | 'other'>('home');

  // Initialize selected address on component mount
  useEffect(() => {
    // Handle both new multiple addresses system and legacy single address
    if (session?.addresses && session.addresses.length > 0) {
      // New system: multiple addresses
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

  // Handle edit address
  const handleEditAddress = (address: UserAddress) => {
    setEditingAddress(address);
    // Don't change showSavedAddressesList - let the conditional rendering handle it
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    setEditingAddress(null);
    setShowSavedAddressesList(true); // Go back to address list
  };

  // Handle form submission (you'll need to implement the actual actions)
  const handleAddressSubmit = async () => {
    try {
      // Get form values
      const buildingInput = document.querySelector('input[placeholder*="Building"]') as HTMLInputElement;
      const phaseInput = document.querySelector('input[placeholder*="Phase"]') as HTMLInputElement;
      const floorInput = document.querySelector('input[placeholder*="Floor"]') as HTMLInputElement;
      const companyInput = document.querySelector('input[placeholder*="Company"]') as HTMLInputElement;

      const addressData = {
        address: editingAddress?.address || 'Default Address',
        unit: buildingInput?.value || phaseInput?.value || '',
        roomNumber: floorInput?.value || '',
        postcode: editingAddress?.postcode || '10110',
        type: selectedAddressType,
        label: companyInput?.value || selectedAddressType,
        latitude: editingAddress?.latitude,
        longitude: editingAddress?.longitude
      };

      console.log('Submitting address:', addressData);
      
      // Reset states after successful submission
      setEditingAddress(null);
      setShowSavedAddressesList(false);
      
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

  // Handle delete address (you'll need to implement the actual action)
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

  // Handle add new address
  const handleAddNewAddress = () => {
    setEditingAddress(null);
    setShowSavedAddressesList(false);
    setSelectedAddressType('home');
  };

  // Render the address form (for both new and edit)
  const renderAddressForm = () => {
    const isEditing = editingAddress !== null;
    
    return (
      <div className="space-y-4">
        <h3 className="font-medium">
          {isEditing ? 'Edit your address details' : 'Please enter your full address'}
        </h3>
        
        <div className="flex items-start">
          <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
          <div className="flex-1">
            {isEditing && (
              <div className="text-sm text-gray-600 mb-2">
                {editingAddress.address}
              </div>
            )}
            <Input 
              placeholder="Building/Tower name" 
              className="border-pink-500 border-2"
              defaultValue={editingAddress?.unit || ''}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input 
            placeholder="Phase (optional)" 
            defaultValue={editingAddress?.unit || ''}
          />
          <Input 
            placeholder="Floor (optional)" 
            defaultValue={editingAddress?.roomNumber || ''}
          />
        </div>

        <Input 
          placeholder="Company" 
          defaultValue={editingAddress?.label || ''}
        />

        {/* Address Type Badges */}
        <div className="space-y-2">
          <div className="text-sm text-gray-600">Add Label</div>
          <div className="flex gap-2">
            {(['home', 'work', 'other'] as const).map((type) => (
              <Badge
                key={type}
                variant={
                  (editingAddress?.type === type || selectedAddressType === type) 
                    ? "default" 
                    : "outline"
                }
                className="cursor-pointer capitalize"
                onClick={() => setSelectedAddressType(type)}
              >
                {type}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Button className="flex-1" onClick={handleAddressSubmit}>
            {isEditing ? 'UPDATE ADDRESS' : 'SUBMIT'}
          </Button>
          {isEditing && (
            <Button variant="outline" onClick={handleCancelEdit}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    );
  };

  // Main component render
  return (
    <div className="w-full max-w-2xl mx-auto">
      <Card>
        <CardContent className="space-y-4 p-6">
          {/* Conditional rendering based on state */}
          {(session?.addresses && session.addresses.length > 0) || address ? (
            <>
              {editingAddress ? (
                // STATE 4: Edit Address Form
                renderAddressForm()
              ) : showSavedAddressesList ? (
                // STATE 3: Saved Addresses List
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium">Saved Addresses</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowSavedAddressesList(false)}
                    >
                      Cancel
                    </Button>
                  </div>

                  {/* Address List */}
                  <div className="space-y-3">
                    {[
                      ...(session?.addresses || []),
                      ...(address ? [address] : [])
                    ].map((addressItem) => (
                      <div
                        key={address.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="flex items-center">
                          <input
                            type="radio"
                            name="selectedAddress"
                            value={address.id}
                            checked={selectedAddressId === address.id}
                            onChange={() => setSelectedAddressId(address.id)}
                            className="mr-3"
                          />
                          <div>
                            <div className="font-medium">
                              {address.label || address.address}
                            </div>
                            <div className="text-sm text-gray-600">
                              {address.address}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditAddress(address)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAddress(address.id)}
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
                      Add address
                    </Button>
                  </div>

                  {/* Contactless delivery toggle */}
                  <div className="flex items-center justify-between mt-6 pt-4 border-t">
                    <span className="text-sm">Contactless delivery</span>
                    <div className="w-12 h-6 bg-gray-300 rounded-full"></div>
                  </div>
                </div>
              ) : (
                // STATE 2: Clean Address Display
                <div className="space-y-4">
                  {/* Selected Address Display */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-start">
                      <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
                      <div>
                        <div className="font-medium">
                          {selectedAddress?.label || selectedAddress?.address}
                        </div>
                        <div className="text-sm text-gray-600">
                          {selectedAddress?.address}
                        </div>
                        {selectedAddress?.unit && (
                          <div className="text-sm text-gray-600">
                            {selectedAddress.unit}
                          </div>
                        )}
                        {selectedAddress?.roomNumber && (
                          <div className="text-sm text-gray-600">
                            {selectedAddress.roomNumber}
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSavedAddressesList(true)}
                    >
                      Change
                    </Button>
                  </div>

                  {/* Note to rider */}
                  <div className="pt-4 border-t">
                    <Input placeholder="Note to rider (optional)" />
                  </div>
                </div>
              )}
            </>
          ) : (
            // STATE 1: No addresses - show add address prompt
            <div className="space-y-4">
              {/* Google Map */}
              <div className="relative h-64 rounded-lg overflow-hidden border">
                <div id="default-map" className="w-full h-full bg-gray-100 flex items-center justify-center">
                  <div className="text-gray-500">Google Map Loading...</div>
                </div>
                <Button 
                  className="absolute top-4 right-4 bg-white text-gray-700 hover:bg-gray-50"
                  variant="outline"
                  size="sm"
                >
                  <Edit className="h-4 w-4 mr-1" />
                  Edit
                </Button>
              </div>

              {/* Address Form for new users */}
              {renderAddressForm()}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}