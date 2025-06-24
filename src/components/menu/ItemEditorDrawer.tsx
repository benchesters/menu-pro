
'use client';

import { useState, useTransition, useEffect, useRef, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import Image from 'next/image';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { createItemAction, updateItemAction, deleteItemAction } from '@/lib/actions';
import type { MenuItem, ToppingGroup } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { useUndo } from '@/hooks/use-undo';
import { Loader2, Trash2, UploadCloud, Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

const VariationSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'Variation name cannot be empty.'),
  price: z.coerce.number().min(0, 'Price must be a positive number.'),
});

const ItemEditorSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters.'),
  name_th: z.string().optional(),
  description: z.string().min(3, 'Description must be at least 3 characters.'),
  description_th: z.string().optional(),
  variations: z.array(VariationSchema).min(1, 'At least one variation is required.'),
  sectionId: z.string().min(1, 'Section is required.'),
  imageUrl: z.string().optional().or(z.literal('')),
  topping_ids: z.array(z.number()).optional(),
});

type ItemFormValues = z.infer<typeof ItemEditorSchema>;

interface ItemEditorDrawerProps {
  item?: MenuItem;
  restaurantId: number;
  sections: { id: string; name: string }[];
  allChoiceGroups: ToppingGroup[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ItemEditorDrawer({ item, restaurantId, sections, allChoiceGroups, isOpen, onOpenChange }: ItemEditorDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const [choiceGroupSearch, setChoiceGroupSearch] = useState('');
  
  const isEditMode = !!item;

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(ItemEditorSchema),
    defaultValues: isEditMode ? {
      name: item.name,
      name_th: item.name_th,
      description: item.description,
      description_th: item.description_th,
      variations: item.variations.map(v => ({ id: v.id, name: v.name, price: v.price })),
      sectionId: item.sectionId,
      imageUrl: item.imageUrl === 'https://placehold.co/100x100.png' ? '' : item.imageUrl,
      topping_ids: item.topping_ids || [],
    } : {
      name: '',
      name_th: '',
      description: '',
      description_th: '',
      variations: [{ name: 'Regular', price: 0 }],
      sectionId: sections[0]?.id || '',
      imageUrl: '',
      topping_ids: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "variations"
  });

  const imageUrl = form.watch('imageUrl');
  const toppingIds = form.watch('topping_ids') || [];

  useEffect(() => {
    if (isOpen) {
        form.reset(isEditMode ? {
            name: item.name,
            name_th: item.name_th,
            description: item.description,
            description_th: item.description_th,
            variations: item.variations.map(v => ({ id: v.id, name: v.name, price: v.price })),
            sectionId: item.sectionId,
            imageUrl: item.imageUrl === 'https://placehold.co/100x100.png' ? '' : item.imageUrl,
            topping_ids: item.topping_ids || [],
        } : {
            name: '',
            name_th: '',
            description: '',
            description_th: '',
            variations: [{ name: 'Regular', price: 0 }],
            sectionId: sections[0]?.id || '',
            imageUrl: '',
            topping_ids: [],
        });
        setChoiceGroupSearch('');
    }
  }, [item, isEditMode, form, isOpen, sections]);

  const filteredAndSortedGroups = useMemo(() => {
    return allChoiceGroups
        .filter(group => 
            group.name.toLowerCase().includes(choiceGroupSearch.toLowerCase()) ||
            group.name_th.toLowerCase().includes(choiceGroupSearch.toLowerCase())
        )
        .sort((a, b) => {
            const aIsSelected = toppingIds.includes(a.id);
            const bIsSelected = toppingIds.includes(b.id);
            if (aIsSelected && !bIsSelected) return -1;
            if (!aIsSelected && bIsSelected) return 1;
            return a.name.localeCompare(b.name);
        });
  }, [allChoiceGroups, choiceGroupSearch, toppingIds]);

  const onSubmit = (data: ItemFormValues) => {
    startTransition(async () => {
      if (isEditMode) {
        const oldItemData = {
            name: item.name,
            name_th: item.name_th,
            description: item.description,
            description_th: item.description_th,
            variations: item.variations.map(v => ({id: v.id, name: v.name, price: v.price})),
            sectionId: item.sectionId,
            imageUrl: item.imageUrl,
            topping_ids: item.topping_ids,
        };
        const result = await updateItemAction(item.id, restaurantId, data);
        if (result?.error) {
            toast({
                variant: 'destructive',
                title: 'An error occurred',
                description: result.error,
            });
        } else {
            setUndoAction({
                description: `Updated item "${data.name}"`,
                execute: async () => {
                    await updateItemAction(item.id, restaurantId, oldItemData);
                }
            });
            onOpenChange(false);
        }
      } else {
        const result = await createItemAction(restaurantId, data);
        if (result?.error) {
            toast({
                variant: 'destructive',
                title: 'An error occurred',
                description: result.error,
            });
        } else if (result.success && result.newId) {
            setUndoAction({
                description: `Created item "${data.name}"`,
                execute: async () => {
                    await deleteItemAction(restaurantId, data.sectionId, String(result.newId!));
                }
            });
            onOpenChange(false);
        }
      }
    });
  };

  const handleDelete = () => {
    if (!item) return;
    if (confirm(`Are you sure you want to delete "${item.name}"?`)) {
        startTransition(async () => {
            const result = await deleteItemAction(item.restaurantId, item.sectionId, item.id);
             if (result?.error) {
                toast({
                    variant: 'destructive',
                    title: 'Error deleting item',
                    description: result.error,
                });
            } else {
                const itemToRecreate = {
                    name: item.name,
                    name_th: item.name_th,
                    description: item.description,
                    description_th: item.description_th,
                    variations: item.variations.map(v => ({name: v.name, price: v.price})),
                    sectionId: item.sectionId,
                    imageUrl: item.imageUrl,
                    topping_ids: item.topping_ids,
                };
                setUndoAction({
                    description: `Deleted item "${item.name}"`,
                    execute: async () => {
                        // @ts-ignore
                        await createItemAction(item.restaurantId, itemToRecreate, parseInt(item.id));
                    }
                });
                onOpenChange(false);
            }
        });
    }
  }
  
  const handleFileSelect = (file: File | null | undefined) => {
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        form.setValue('imageUrl', e.target?.result as string, { shouldDirty: true });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
  };
  
  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelect(file);
  };

  const getDisplayUrl = (url: string | null | undefined, width: number = 600): string => {
    const height = Math.round(width * (2/3));
    if (!url) return `https://placehold.co/${width}x${height}.png`;
    if (url.startsWith('data:')) return url;
    return url.replace(/width=[0-9]+|width=%s/, `width=${width}`);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="p-4 border-b">
          <SheetTitle>{isEditMode ? 'Edit Dish' : 'Add a New Dish'}</SheetTitle>
        </SheetHeader>
        
        <div className="overflow-y-auto flex-1">
            <Form {...form}>
            <form id="item-editor-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 p-4">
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

                <p className="text-sm font-medium pt-2">Section</p>
                 <FormField
                    control={form.control}
                    name="sectionId"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Section *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a section" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            {sections.map(sec => (
                                <SelectItem key={sec.id} value={sec.id}>{sec.name}</SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                
                <p className="text-sm font-medium pt-2">Variations *</p>
                 <div className="space-y-4">
                    {fields.map((field, index) => (
                        <div key={field.id} className="flex items-end gap-2 p-3 border rounded-md relative bg-muted/50">
                            <div className="grid gap-2 flex-1">
                                <FormField
                                    control={form.control}
                                    name={`variations.${index}.name`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-xs">Variation Name</FormLabel>
                                            <FormControl><Input {...field} placeholder="e.g. Regular, Large" /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`variations.${index}.price`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-xs">Price</FormLabel>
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
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={() => remove(index)}
                                disabled={fields.length <= 1}
                            >
                                <Trash2 className="h-4 w-4" />
                                <span className="sr-only">Remove Variation</span>
                            </Button>
                        </div>
                    ))}
                    <FormMessage>{form.formState.errors.variations?.root?.message}</FormMessage>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => append({ name: '', price: 0 })}
                >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Variation
                </Button>

                <p className="text-sm font-medium pt-2">Choice Groups</p>
                <FormField
                  control={form.control}
                  name="topping_ids"
                  render={() => (
                    <FormItem className="space-y-2">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search choice groups..."
                                value={choiceGroupSearch}
                                onChange={(e) => setChoiceGroupSearch(e.target.value)}
                                className="pl-8"
                            />
                        </div>
                      <ScrollArea className="h-40 rounded-md border p-2">
                        <div className="space-y-1">
                            {filteredAndSortedGroups.map((group) => (
                            <FormField
                                key={group.id}
                                control={form.control}
                                name="topping_ids"
                                render={({ field }) => {
                                const fieldValues = field.value || [];
                                return (
                                    <FormItem key={group.id} className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2 hover:bg-muted">
                                    <FormControl>
                                        <Checkbox
                                        checked={fieldValues.includes(group.id)}
                                        onCheckedChange={(checked) => {
                                            return checked
                                            ? field.onChange([...fieldValues, group.id])
                                            : field.onChange(fieldValues.filter((id) => id !== group.id));
                                        }}
                                        />
                                    </FormControl>
                                    <div className="space-y-1 leading-none">
                                        <FormLabel className="font-normal">{group.name}</FormLabel>
                                        <p className="text-xs text-muted-foreground">{group.name_th}</p>
                                    </div>
                                    </FormItem>
                                );
                                }}
                            />
                            ))}
                             {filteredAndSortedGroups.length === 0 && (
                                <p className="text-sm text-muted-foreground text-center py-4">No groups found.</p>
                            )}
                        </div>
                      </ScrollArea>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <p className="text-sm font-medium pt-2">Image</p>
                <FormItem>
                    <FormControl>
                        <label
                            className={cn(
                                'w-full aspect-video rounded-md bg-muted flex items-center justify-center overflow-hidden relative cursor-pointer border-2 border-dashed border-transparent transition-colors',
                                isDraggingOver && 'border-primary bg-primary/10',
                                !imageUrl && 'border-muted-foreground/50'
                            )}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            htmlFor="image-upload"
                            onClick={(e) => {
                                if (imageUrl) {
                                    e.preventDefault();
                                    setIsLightboxOpen(true);
                                }
                            }}
                        >
                            {imageUrl ? (
                                <Image
                                    src={getDisplayUrl(imageUrl)}
                                    alt="Item image preview"
                                    width={600}
                                    height={400}
                                    className="object-cover w-full h-full"
                                    data-ai-hint="food meal"
                                    onError={(e) => { e.currentTarget.src = 'https://placehold.co/600x400.png'; }}
                                />
                            ) : (
                                <div className="text-center text-muted-foreground flex flex-col items-center gap-2">
                                    <UploadCloud className="h-8 w-8" />
                                    <p className="font-semibold">Click or drag & drop to upload</p>
                                    <p className="text-xs">PNG, JPG, GIF</p>
                                </div>
                            )}
                            <input
                                ref={fileInputRef}
                                id="image-upload"
                                type="file"
                                accept="image/png, image/jpeg, image/gif"
                                className="sr-only"
                                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                            />
                        </label>
                    </FormControl>
                </FormItem>
                
                {imageUrl && (
                    <Button 
                        type="button" 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => form.setValue('imageUrl', '', { shouldDirty: true })}
                    >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Remove Image
                    </Button>
                )}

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
            <div className={cn("flex w-full", isEditMode ? "justify-between" : "justify-end")}>
                {isEditMode && (
                    <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                    </Button>
                )}
                <Button type="submit" form="item-editor-form" disabled={isPending}>
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isEditMode ? 'Update' : 'Add Item'}
                </Button>
            </div>
        </SheetFooter>

        <Dialog open={isLightboxOpen} onOpenChange={setIsLightboxOpen}>
            <DialogContent className="max-w-4xl p-0">
                <div className="relative">
                    <Image
                        src={getDisplayUrl(imageUrl, 1200)}
                        alt="Item image lightbox"
                        width={1200}
                        height={800}
                        className="object-contain w-full h-auto max-h-[80vh] rounded-t-lg"
                        onError={(e) => { e.currentTarget.src = 'https://placehold.co/1200x800.png'; }}
                    />
                </div>
                <DialogFooter className="p-4 border-t bg-background rounded-b-lg sm:justify-between">
                     <Button
                        variant="outline"
                        onClick={() => {
                            setIsLightboxOpen(false);
                            // Defer click to ensure dialog closes before file picker opens
                            setTimeout(() => fileInputRef.current?.click(), 100);
                        }}
                    >
                        <UploadCloud className="mr-2 h-4 w-4" />
                        Replace Image
                    </Button>
                    <Button
                        variant="destructive"
                        onClick={() => {
                            form.setValue('imageUrl', '', { shouldDirty: true });
                            setIsLightboxOpen(false);
                        }}
                    >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Image
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

      </SheetContent>
    </Sheet>
  );
}
