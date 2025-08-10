"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MapPin, Edit, Trash2 } from 'lucide-react';
import { UserAddress } from '@/lib/types';

interface CheckoutPageProps {
  session: {
    addresses?: UserAddress[];
    // ... other session properties
  };
}

export default function CheckoutPage({ session }: CheckoutPageProps) {
  // State management
  const [showSavedAddressesList, setShowSavedAddressesList] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [tempAddressData, setTempAddressData] = useState<any>(null);
  const [selectedAddressType, setSelectedAddressType] = useState<'home' | 'work' | 'other'>('home');

  // Initialize selected address
  useEffect(() => {
    if (session.addresses && session.addresses.length > 0) {
      const defaultAddr = session.addresses.find(addr => addr.isDefault) || session.addresses[0];
      setSelectedAddressId(defaultAddr.id);
    }
  }, [session.addresses]);

  // Get currently selected address
  const selectedAddress = session.addresses?.find(addr => addr.id === selectedAddressId);

  // Handle functions
  const handleEditAddress = (address: UserAddress) => {
    setEditingAddress(address);
    setTempAddressData({
      address: address.address,
      unit: address.unit || '',
      roomNumber: address.roomNumber || '',
      postcode: address.postcode,
      type: address.type,
      label: address.label || '',
      latitude: address.latitude,
      longitude: address.longitude
    });
  };

  const handleCancelEdit = () => {
    setEditingAddress(null);
    setTempAddressData(null);
    setShowSavedAddressesList(false);
  };

  const handleAddressSubmit = async () => {
    // Handle form submission logic here
    console.log('Submitting address:', tempAddressData);
    // Reset states after successful submission
    setEditingAddress(null);
    setTempAddressData(null);
    setShowSavedAddressesList(false);
  };

  const handleDeleteAddress = async (addressId: string) => {
    // Handle delete logic here
    console.log('Deleting address:', addressId);
  };

  const handleAddNewAddress = () => {
    setEditingAddress(null);
    setTempAddressData(null);
    setShowSavedAddressesList(false);
    // Initialize form for new address
    setSelectedAddressType('home');
  };

  // Render functions for different states
  const renderNoAddressesState = () => (
    <div className="space-y-4">
      {/* Google Map */}
      <div className="relative h-64 rounded-lg overflow-hidden border">
        <div id="default-map" className="w-full h-full"></div>
        <Button 
          className="absolute top-4 right-4 bg-white text-gray-700 hover:bg-gray-50"
          variant="outline"
          size="sm"
        >
          <Edit className="h-4 w-4 mr-1" />
          Edit
        </Button>
      </div>

      {/* Address Form */}
      <div className="space-y-4">
        <h3 className="font-medium">Please enter your full address</h3>
        
        <div className="flex items-start">
          <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
          <div className="flex-1">
            <div className="text-sm text-gray-600 mb-2">
              Building/Tower name
            </div>
            <Input 
              placeholder="Building/Tower name" 
              className="border-pink-500 border-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Input placeholder="Phase (optional)" />
          </div>
          <div>
            <Input placeholder="Floor (optional)" />
          </div>
        </div>

        <Input placeholder="Company" />

        {/* Address Type Badges */}
        <div className="space-y-2">
          <div className="text-sm text-gray-600">Add Label</div>
          <div className="flex gap-2">
            {(['home', 'work', 'other'] as const).map((type) => (
              <Badge
                key={type}
                variant={selectedAddressType === type ? "default" : "outline"}
                className="cursor-pointer capitalize"
                onClick={() => setSelectedAddressType(type)}
              >
                {type}
              </Badge>
            ))}
          </div>
        </div>

        <Button className="w-full" onClick={handleAddressSubmit}>
          SUBMIT
        </Button>
      </div>
    </div>
  );

  const renderCleanAddressView = () => (
    <div className="space-y-4">
      {/* Selected Address Display */}
      <div className="flex items-start justify-between">
        <div className="flex items-start">
          <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
          <div>
            <div className="font-medium">{selectedAddress?.label || selectedAddress?.address}</div>
            <div className="text-sm text-gray-600">{selectedAddress?.address}</div>
            {selectedAddress?.unit && (
              <div className="text-sm text-gray-600">{selectedAddress.unit}</div>
            )}
            {selectedAddress?.roomNumber && (
              <div className="text-sm text-gray-600">{selectedAddress.roomNumber}</div>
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
  );

  const renderSavedAddressesList = () => (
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
        {session.addresses?.map((address) => (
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
                <div className="font-medium">{address.label || address.address}</div>
                <div className="text-sm text-gray-600">{address.address}</div>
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
  );

  const renderEditAddressForm = () => (
    <div className="space-y-4">
      <h3 className="font-medium">Edit your address details</h3>
      
      <div className="flex items-start">
        <MapPin className="h-5 w-5 text-gray-600 mr-3 mt-1" />
        <div className="flex-1">
          <div className="text-sm text-gray-600 mb-2">
            {editingAddress?.address}
          </div>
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
              variant={editingAddress?.type === type ? "default" : "outline"}
              className="cursor-pointer capitalize"
            >
              {type}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Button className="flex-1" onClick={handleAddressSubmit}>
          UPDATE ADDRESS
        </Button>
        <Button variant="outline" onClick={handleCancelEdit}>
          Cancel
        </Button>
      </div>
    </div>
  );

  // Main render logic
  const renderMainContent = () => {
    // If editing an address, show edit form
    if (editingAddress) {
      return renderEditAddressForm();
    }

    // If no addresses exist, show add address form
    if (!session.addresses || session.addresses.length === 0) {
      return renderNoAddressesState();
    }

    // If showing saved addresses list, show that
    if (showSavedAddressesList) {
      return renderSavedAddressesList();
    }

    // Otherwise show clean address view
    return renderCleanAddressView();
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardContent className="space-y-4">
        {renderMainContent()}
      </CardContent>
    </Card>
  );
}