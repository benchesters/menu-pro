
'use client';
import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';

interface PublicMenuItemProps {
  item: MenuItem;
  onOpenModal: () => void;
}

export function PublicMenuItem({ item, onOpenModal }: PublicMenuItemProps) {
  const displayPrice = item.variations.length > 1 
    ? `From ฿${Math.min(...item.variations.map(v => v.price)).toFixed(2)}`
    : `฿${item.variations[0].price.toFixed(2)}`;

  return (
    <Card 
      className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow duration-300 flex"
      onClick={onOpenModal}
    >
      <div className="flex-1 p-4">
        <h3 className="text-lg font-bold font-headline">{item.name}</h3>
        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
        <p className="font-price font-semibold text-primary mt-4">{displayPrice}</p>
      </div>
      {item.imageUrl && (
        <div className="relative w-32 h-full flex-shrink-0">
          <Image
            src={item.imageUrl}
            alt={item.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            data-ai-hint="food meal"
          />
        </div>
      )}
    </Card>
  );
}
