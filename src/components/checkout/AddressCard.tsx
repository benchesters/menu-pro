'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RadioGroupItem } from '@/components/ui/radio-group';
import { Home, Briefcase, MapPin, Edit, Trash2 } from 'lucide-react';
import type { UserAddress } from '@/lib/types';

interface AddressCardProps {
  address: UserAddress;
  isSelected?: boolean;
  onEdit: (address: UserAddress) => void;
  onDelete: (addressId: string) => void;
  onSetDefault?: (addressId: string) => void;
  showSelection?: boolean;
}

export function AddressCard({ 
  address, 
  isSelected, 
  onEdit, 
  onDelete, 
  onSetDefault,
  showSelection = true 
}: AddressCardProps) {
  const getAddressIcon = (type: string) => {
    switch (type) {
      case 'home':
        return <Home className="h-5 w-5" />;
      case 'work':
        return <Briefcase className="h-5 w-5" />;
      default:
        return <MapPin className="h-5 w-5" />;
    }
  };

  // FIXED: Consistent capitalization and proper label handling
  const getAddressLabel = (type: string, label?: string) => {
    // If there's a custom label that's different from the type, use it
    if (label && label !== type && label.toLowerCase() !== type) {
      return label;
    }
    
    // Otherwise, use the capitalized type name
    switch (type) {
      case 'home':
        return 'Home';
      case 'work':
        return 'Work';
      case 'other':
        return 'Other';
      default:
        return 'Other';
    }
  };

  const handleCardClick = () => {
    if (onSetDefault && !isSelected) {
      onSetDefault(address.id);
    }
  };

  return (
    <Card 
      className={`${
        isSelected 
          ? 'border-black border-2' 
          : 'border-gray-200'
      } hover:border-gray-300 transition-colors cursor-pointer`}
      onClick={handleCardClick}
    >
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          {/* Radio Button */}
          {showSelection && (
            <div className="mt-1">
              <RadioGroupItem 
                value={address.id} 
                id={address.id}
                checked={isSelected}
                className="cursor-pointer"
              />
            </div>
          )}

          {/* Address Icon */}
          <div className="flex-shrink-0 mt-1">
            <div className={`p-2 rounded-full ${
              address.type === 'work' 
                ? 'bg-blue-100' 
                : address.type === 'home'
                ? 'bg-green-100'
                : 'bg-gray-100'
            }`}>
              {getAddressIcon(address.type)}
            </div>
          </div>

          {/* Address Content */}
          <div className="flex-1 min-w-0">
            {/* Address Type/Label with consistent capitalization */}
            <div className="font-semibold text-lg text-gray-900 mb-2">
              {getAddressLabel(address.type, address.label)}
            </div>
            
            {/* Full Address */}
            <div className="text-gray-700 text-base mb-2">
              {address.address}
            </div>
            
            {/* Floor Information */}
            {address.roomNumber && (
              <div className="text-gray-600 text-base mb-2">
                Floor: {address.roomNumber}
              </div>
            )}
            
            {/* Note to rider */}
            <div className="text-gray-600 text-base">
              Note to rider: none
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation(); // Prevent card click
                onEdit(address);
              }}
              className="h-10 w-10 p-0 hover:bg-gray-100 rounded-full"
            >
              <Edit className="h-5 w-5 text-gray-600" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation(); // Prevent card click
                onDelete(address.id);
              }}
              className="h-10 w-10 p-0 hover:bg-red-50 hover:text-red-600 rounded-full"
            >
              <Trash2 className="h-5 w-5 text-gray-600 hover:text-red-600" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}