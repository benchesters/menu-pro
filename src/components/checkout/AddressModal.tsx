'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { LocationSearchModal } from './LocationSearchModal';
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
import { Home, Briefcase, MapPin, Loader2 } from 'lucide-react';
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
  const [showLocationSearch, setShowLocationSearch] = useState(false);

  // Use external control if provided, otherwise use internal state
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = externalOnOpenChange || setInternalOpen;

  // AUTOMATICALLY open location search when modal opens (if adding new address)
  useEffect(() => {
    if (open && !address) {
      setShowLocationSearch(true);
    }
  }, [open, address]);
  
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

  const handleLocationSelect = (location: { address: string; unit?: string; postcode: string }) => {
    form.setValue('address', location.address);
    if (location.unit) {
      form.setValue('unit', location.unit);
    }
    form.setValue('postcode', location.postcode);
    setShowLocationSearch(false);
  };

  const onSubmit = async (data: AddressFormValues) => {
    await onSave(data, address?.id);
    setOpen(false);
    form.reset();
  };

  const addressTypes = [
    { value: 'home', label: 'Home', icon: Home },
    { value: 'work', label: 'Work', icon: Briefcase },
    { value: 'other', label: 'Other', icon: MapPin },
  ];

  return (
    <>
      {/* Only show the address form modal when editing existing address */}
      {address && (
        <Dialog open={open} onOpenChange={(newOpen) => {
          setOpen(newOpen);
          if (!newOpen) {
            setShowLocationSearch(false);
          }
        }}>
          <DialogTrigger asChild>
            {trigger}
          </DialogTrigger>
          <DialogContent 
            className="sm:max-w-md"
            aria-describedby="address-modal-description"
          >
            <DialogHeader>
              <DialogTitle>Edit Address</DialogTitle>
              <p id="address-modal-description" className="text-sm text-muted-foreground">
                Update your delivery address details
              </p>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                    Update Address
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}

      {/* For new addresses, trigger the component but immediately show location search */}
      {!address && (
        <div onClick={() => setShowLocationSearch(true)}>
          {trigger}
        </div>
      )}

      {/* Location Search Modal */}
      <LocationSearchModal
        isOpen={showLocationSearch}
        onClose={() => {
          setShowLocationSearch(false);
          setOpen(false);
        }}
        onLocationSelect={handleLocationSelect}
      />
    </>
  );
}