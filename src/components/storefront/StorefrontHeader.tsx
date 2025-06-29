
'use client';

import { Restaurant } from '@/lib/types';
import { Phone, Clock } from 'lucide-react';

interface StorefrontHeaderProps {
  restaurant: Restaurant;
}

export function StorefrontHeader({ restaurant }: StorefrontHeaderProps) {
    const firstSchedule = restaurant.schedules?.[0];
    const deliveryTime = firstSchedule ? `${firstSchedule.opening_time} - ${firstSchedule.closing_time}` : 'Not available';
    
    return (
        <header className="mb-6">
            <h1 className="text-4xl font-bold font-headline mb-2">{restaurant.restaurant_name}</h1>
            {restaurant.cuisine && <p className="text-lg text-muted-foreground">{restaurant.cuisine}</p>}
            <div className="flex items-center space-x-4 text-muted-foreground mt-4">
                <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <span>Delivery: {deliveryTime}</span>
                </div>
                 {restaurant.phone_number && (
                    <div className="flex items-center gap-2">
                        <Phone className="h-5 w-5 text-primary" />
                        <span>{restaurant.phone_number}</span>
                    </div>
                )}
            </div>
        </header>
    );
}
