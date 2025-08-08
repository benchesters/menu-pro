'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RadioGroupItem } from '@/components/ui/radio-group';
import { Home, Briefcase, MapPin, Edit, Trash2 } from 'lucide-react';
import type { UserAddress } from '@/lib/types';

interface AddressCardProps {
  address: UserAddress;
  isSelected?: boolean;
  onEdit: (address: UserAddress) => void;
  onDelete: (addressId: string) => void;
  showSelection?: boolean;
}

export function AddressCard({ 
  address, 
  isSelected, 
  onEdit, 
  onDelete, 
  showSelection = true 
}: AddressCardProps) {
  const getAddressIcon = (type: string) => {
    switch (type) {
      case 'home':
        return <Home className="h-4 w-4" />;
      case 'work':
        return <Briefcase className="h-4 w-4" />;
      default:
        return <MapPin className="h-4 w-4" />;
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

  return (
    <Card className={`relative ${isSelected ? 'ring-2 ring-orange-500' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 flex-1">
            {showSelection && (
              <RadioGroupItem 
                value={address.id} 
                id={address.id}
                className="mt-1"
              />
            )}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                {getAddressIcon(address.type)}
                <span className="font-medium text-sm">
                  {getAddressLabel(address.type, address.label)}
                </span>
                {address.isDefault && (
                  <Badge variant="secondary" className="text-xs">
                    Default
                  </Badge>
                )}
              </div>
              <div className="text-sm text-gray-600 space-y-1">
                <p>{address.address}</p>
                {address.unit && (
                  <p>Unit: {address.unit}</p>
                )}
                {address.roomNumber && (
                  <p>Room: {address.roomNumber}</p>
                )}
                <p>Postcode: {address.postcode}</p>
              </div>
            </div>
          </div>
          <div className="flex gap-1 ml-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(address)}
              className="h-8 w-8 p-0"
            >
              <Edit className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(address.id)}
              className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}