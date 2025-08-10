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
  onSetDefault?: (addressId: string) => void; // New prop for setting default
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

  const getAddressLabel = (type: string, label?: string) => {
    if (label) return label;
    switch (type) {
      case 'home':
        return 'Home';
      case 'work':
        return 'Work';
      default:
        return 'Other';
    }
  };

  const handleRadioChange = () => {
    if (onSetDefault && !address.isDefault) {
      onSetDefault(address.id);
    }
  };

  return (
    <Card className={`${isSelected ? 'border-orange-500 border-2' : 'border-gray-200'} hover:border-gray-300 transition-colors`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          {/* Radio Button */}
          {showSelection && (
            <div className="mt-1">
              <RadioGroupItem 
                value={address.id} 
                id={address.id}
                checked={isSelected}
                onClick={handleRadioChange}
                className="cursor-pointer"
              />
            </div>
          )}

          {/* Address Icon */}
          <div className="flex-shrink-0 mt-1">
            {getAddressIcon(address.type)}
          </div>

          {/* Address Content */}
          <div className="flex-1 min-w-0">
            {/* Address Type/Label */}
            <div className="font-semibold text-gray-900 mb-1">
              {getAddressLabel(address.type, address.label)}
            </div>
            
            {/* Full Address */}
            <div className="text-gray-700 mb-1">
              {address.address}
            </div>
            
            {/* Additional Details */}
            <div className="space-y-1">
              {address.unit && (
                <div className="text-sm text-gray-600">
                  {address.unit}
                </div>
              )}
              {address.roomNumber && (
                <div className="text-sm text-gray-600">
                  Floor: {address.roomNumber}
                </div>
              )}
              <div className="text-sm text-gray-600">
                Note to rider: {address.label || 'none'}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(address)}
              className="h-9 w-9 p-0 hover:bg-gray-100"
            >
              <Edit className="h-4 w-4 text-gray-600" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(address.id)}
              className="h-9 w-9 p-0 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4 text-gray-600" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}