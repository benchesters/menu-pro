
'use client';

import { useState, useTransition, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Image from 'next/image';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateItemAction, deleteItemAction } from '@/lib/actions';
import type { MenuItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from '@/hooks/use-toast';
import { Loader2, Trash2 } from 'lucide-react';

const UpdateItemSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  name_th: z.string().optional(),
  description: z.string().min(3, 'Description must be at least 3 characters.'),
  description_th: z.string().optional(),
  price: z.coerce.number().positive('Price must be a positive number.'),
  categoryId: z.string().min(1, 'Category is required.'),
  imageUrl: z.string().url('Must be a valid image URL.').optional().or(z.literal('')),
});

type ItemFormValues = z.infer<typeof UpdateItemSchema>;

interface EditItemDrawerProps {
  item: MenuItem;
  restaurantId: number;
  categories: { id: string; name: string }[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditItemDrawer({ item, restaurantId, categories, isOpen, onOpenChange }: EditItemDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(UpdateItemSchema),
    defaultValues: {
      name: item.name,
      name_th: item.name_th,
      description: item.description,
      description_th: item.description_th,
      price: item.price,
      categoryId: item.categoryId,
      imageUrl: item.imageUrl === 'https://placehold.co/100x100.png' ? '' : item.imageUrl,
    },
  });

  const imageUrl = form.watch('imageUrl');

  useEffect(() => {
    form.reset({
      name: item.name,
      name_th: item.name_th,
      description: item.description,
      description_th: item.description_th,
      price: item.price,
      categoryId: item.categoryId,
      imageUrl: item.imageUrl === 'https://placehold.co/100x100.png' ? '' : item.imageUrl,
    });
  }, [item, form]);

  const onSubmit = (data: ItemFormValues) => {
    startTransition(async () => {
      const result = await updateItemAction(item.id, restaurantId, data);
      if (result?.error) {
        toast({
          variant: 'destructive',
          title: 'An error occurred',
          description: result.error,
        });
      } else {
        toast({
          title: 'Success!',
          description: `"${data.name}" has been updated.`,
        });
        onOpenChange(false);
      }
    });
  };

  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete "${item.name}"?`)) {
        startTransition(async () => {
            const result = await deleteItemAction(item.restaurantId, item.categoryId, item.id);
             if (result?.error) {
                toast({
                    variant: 'destructive',
                    title: 'Error deleting item',
                    description: result.error,
                });
            } else {
                toast({
                    title: 'Item deleted',
                    description: `"${item.name}" has been removed from the menu.`,
                });
                onOpenChange(false);
            }
        });
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="p-4 border-b">
          <SheetTitle>Edit Dish</SheetTitle>
        </SheetHeader>
        
        <div className="overflow-y-auto flex-1">
            <Form {...form}>
            <form id="edit-item-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 p-4">
                <p className="text-sm font-medium">Dish Details</p>
                <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                        <Input {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                control={form.control}
                name="name_th"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Name - Thai (optional)</FormLabel>
                    <FormControl>
                        <Input {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                 <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                        <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                 <FormField
                control={form.control}
                name="description_th"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Description - Thai (optional)</FormLabel>
                    <FormControl>
                        <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />

                <p className="text-sm font-medium pt-2">Category</p>
                 <FormField
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Section *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a category" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            {categories.map(cat => (
                                <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                
                <p className="text-sm font-medium pt-2">Pricing</p>
                <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Price *</FormLabel>
                        <FormControl>
                             <div className="relative">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                                <Input type="number" step="0.01" className="pl-8" {...field} />
                            </div>
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <p className="text-sm font-medium pt-2">Image</p>
                <div className="w-full aspect-video rounded-md bg-muted flex items-center justify-center overflow-hidden">
                    <Image
                        src={imageUrl || 'https://placehold.co/600x400.png'}
                        alt="Item image preview"
                        width={600}
                        height={338}
                        className="object-cover w-full h-full"
                        data-ai-hint="food meal"
                        onError={(e) => { e.currentTarget.src = 'https://placehold.co/600x400.png'; }}
                    />
                </div>
                <FormField
                    control={form.control}
                    name="imageUrl"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Image URL</FormLabel>
                        <FormControl>
                            <Input placeholder="https://example.com/image.png" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            </form>
            </Form>
        </div>
        
        <SheetFooter className="p-4 border-t mt-auto">
            <div className="flex justify-between w-full">
                <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                </Button>
                <Button type="submit" form="edit-item-form" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Update
                </Button>
            </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
