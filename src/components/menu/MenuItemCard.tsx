'use client';

import Image from 'next/image';
import type { MenuItem } from '@/lib/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { useState, useTransition } from 'react';
import { updateItemAction, deleteItemAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { EditableField } from './EditableField';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface MenuItemCardProps {
  item: MenuItem;
}

export function MenuItemCard({ item }: MenuItemCardProps) {
  const { toast } = useToast();
  const [isDeleting, startDeleteTransition] = useTransition();

  const handleUpdate = async (field: string, value: string | number) => {
    const result = await updateItemAction(item.id, field, value);
    if (result?.error) {
      toast({
        variant: 'destructive',
        title: 'Update failed',
        description: result.error,
      });
    }
  };

  const handleDelete = () => {
    startDeleteTransition(async () => {
      const result = await deleteItemAction(item.id);
      if (result?.error) {
        toast({
          variant: 'destructive',
          title: 'Delete failed',
          description: result.error,
        });
      } else {
        toast({
          title: 'Item deleted',
          description: `"${item.name}" has been removed.`,
        });
      }
    });
  };

  return (
    <Card className="flex flex-col overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300">
      <CardHeader className="p-0 relative">
        <Image
          src={item.imageUrl || 'https://placehold.co/600x400.png'}
          alt={item.name}
          width={600}
          height={400}
          className="w-full h-48 object-cover"
          data-ai-hint="food meal"
        />
        <div className="absolute top-2 right-2">
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="icon" className="h-9 w-9 opacity-80 hover:opacity-100">
                      {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the item
                        <span className="font-semibold"> {item.name}</span>.
                    </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className={buttonVariants({ variant: "destructive" })}>
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Continue
                    </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
      </CardHeader>
      <CardContent className="p-4 flex-grow">
        <CardTitle className="mb-2">
            <EditableField
                initialValue={item.name}
                onSave={(value) => handleUpdate('name', value as string)}
                label="Item name"
                textClassName="text-xl font-bold font-headline"
            />
        </CardTitle>
        <CardDescription>
            <EditableField
                initialValue={item.description}
                onSave={(value) => handleUpdate('description', value as string)}
                label="Item description"
                as="textarea"
                textClassName="text-base text-muted-foreground"
            />
        </CardDescription>
      </CardContent>
      <CardFooter className="p-4 pt-0 flex justify-between items-center">
         <div className="flex items-baseline">
            <span className="text-muted-foreground mr-1 mt-1">$</span>
             <EditableField
                initialValue={item.price}
                onSave={(value) => handleUpdate('price', Number(value))}
                label="Item price"
                inputType="number"
                textClassName="text-2xl font-price font-bold text-primary"
            />
         </div>
        <div className="text-sm font-medium bg-accent/20 text-accent-foreground py-1 px-3 rounded-full">
          {item.category}
        </div>
      </CardFooter>
    </Card>
  );
}

// Helper is needed because AlertDialogAction is not getting correct styles otherwise
const buttonVariants = (props: { variant: "destructive" | "default" | "outline" | "secondary" | "ghost" | "link" | null | undefined; }) =>
  `inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${props.variant === 'destructive' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}`
