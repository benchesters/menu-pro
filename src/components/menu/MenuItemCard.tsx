
'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import type { MenuItem, MenuCategory, ToppingGroup } from '@/lib/types';
import { GripVertical, Edit, Trash2, Loader2 } from 'lucide-react';
import { useState, useTransition, useMemo, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { ItemEditorDrawer } from './ItemEditorDrawer';
import { EditableField } from './EditableField';
import { updateItemAction, deleteItemAction, createItemAction } from '@/lib/actions/item.actions';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { Button, buttonVariants } from '../ui/button';
import { Badge } from '../ui/badge';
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
import type { Language } from '@/hooks/use-language';
import { ImageLightbox } from './ImageLightbox';
import { Checkbox } from '../ui/checkbox';

interface MenuItemCardProps {
  item: MenuItem;
  restaurantId: number;
  sections: MenuCategory[];
  language: Language;
  allChoiceGroups: ToppingGroup[];
  isSelected: boolean;
  onSelectionChange: (itemId: string, options: { shiftKey: boolean }) => void;
  showSectionTag?: boolean;
  showChoiceGroupTags?: boolean;
  showImages?: boolean;
}

export function MenuItemCard({ item, restaurantId, sections, language, allChoiceGroups, isSelected, onSelectionChange, showSectionTag = false, showChoiceGroupTags = true, showImages = true }: MenuItemCardProps) {
    const router = useRouter();
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [isDeleting, startDeleteTransition] = useTransition();
    const [isUpdatingImage, startImageUpdateTransition] = useTransition();
    const { toast } = useToast();
    const { setUndoAction } = useUndo();
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: item.id, disabled: !isMounted });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };
    
    const handlePriceSave = async (value: string | number) => {
        if (item.variations.length !== 1) return;

        const newPrice = Number(value);
        const oldPrice = item.variations[0].price;

        if (newPrice === oldPrice) return;

        const originalVariations = item.variations.map(v => ({ ...v }));
        const updatedVariations = [{ ...item.variations[0], price: newPrice }];
        
        const result = await updateItemAction(item.id, restaurantId, { variations: updatedVariations });
        
        if (result?.error) {
            toast({ variant: 'destructive', title: 'Error updating price', description: result.error });
        } else {
            setUndoAction({
                description: `Updated price for "${item.name}"`,
                execute: async () => {
                    await updateItemAction(item.id, restaurantId, { variations: originalVariations });
                    router.refresh();
                }
            });
            router.refresh();
        }
    };

    const handleFieldSave = async (field: keyof Omit<MenuItem, 'price' | 'variations' | 'topping_ids'>, value: string | number) => {
        const oldValue = item[field as keyof typeof item];
        if (value === oldValue) return;

        const result = await updateItemAction(item.id, restaurantId, { [field]: value });
        if (result?.error) {
            toast({ variant: 'destructive', title: 'Error', description: result.error });
        } else {
            setUndoAction({
                description: `Updated ${String(field)} for "${item.name}"`,
                execute: async () => {
                    await updateItemAction(item.id, restaurantId, { [field]: oldValue });
                    router.refresh();
                }
            });
            router.refresh();
        }
    };

    const handleDelete = () => {
        startDeleteTransition(async () => {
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

    const handleImageReplace = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUri = e.target?.result as string;
            startImageUpdateTransition(async () => {
                const result = await updateItemAction(item.id, restaurantId, { imageUrl: dataUri });
                if (result?.error) {
                    toast({ variant: 'destructive', title: 'Error replacing image', description: result.error });
                } else {
                    toast({ title: 'Image replaced successfully' });
                    router.refresh();
                }
            });
        };
        reader.readAsDataURL(file);
    };

    const handleImageDelete = () => {
        startImageUpdateTransition(async () => {
            const result = await updateItemAction(item.id, restaurantId, { imageUrl: '' });
             if (result?.error) {
                toast({ variant: 'destructive', title: 'Error deleting image', description: result.error });
            } else {
                toast({ title: 'Image deleted' });
                router.refresh();
            }
        });
    };

    const assignedGroups = useMemo(() => {
        return allChoiceGroups.filter(group => item.topping_ids.includes(group.id));
    }, [allChoiceGroups, item.topping_ids]);

    const section = useMemo(() => {
        if (!showSectionTag) return null;
        return sections.find(s => s.id === item.sectionId);
    }, [showSectionTag, sections, item.sectionId]);

    const showEn = language === 'en' || language === 'both';
    const showTh = language === 'th' || language === 'both';

    const prices = item.variations.map(v => v.price);
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    const displayPrice = prices.length === 0 
        ? '' 
        : minPrice === maxPrice 
        ? `฿${minPrice.toFixed(2)}` 
        : `฿${minPrice.toFixed(2)} - ฿${maxPrice.toFixed(2)}`;

  return (
    <>
        <div 
            ref={setNodeRef}
            style={style}
            data-state={isSelected ? 'selected' : 'unselected'}
            className={cn(
                "flex flex-col wide:flex-row items-start wide:items-center gap-y-2 gap-x-4 p-4 group data-[state=selected]:bg-blue-50 dark:data-[state=selected]:bg-blue-900/20",
                isDragging && "opacity-50 z-50 shadow-lg bg-white"
            )}
        >
            <div className="flex items-center gap-4 self-start wide:self-center">
                 <button 
                    {...(isMounted ? attributes : {})} 
                    {...(isMounted ? listeners : {})} 
                    disabled={!isMounted}
                    className="cursor-grab p-2 -m-2 touch-none disabled:cursor-not-allowed"
                >
                    <GripVertical className="h-5 w-5 text-muted-foreground" />
                </button>
                <Checkbox
                    checked={isSelected}
                    onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                        onSelectionChange(item.id, { shiftKey: e.shiftKey });
                    }}
                    onCheckedChange={() => {}}
                    aria-label={`Select ${item.name}`}
                />
            </div>
            <div className="flex items-start gap-4 flex-1 w-full">
                {showImages && (
                    <button type="button" onClick={() => setIsLightboxOpen(true)} className="flex-shrink-0 rounded-md overflow-hidden focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 relative">
                        <Image
                            src={item.imageUrl || 'https://placehold.co/80x80.png'}
                            alt={item.name}
                            width={80}
                            height={80}
                            className="rounded-md object-cover w-[64px] h-[64px] sm:w-[80px] sm:h-[80px] flex-shrink-0"
                            data-ai-hint="food meal"
                        />
                        {isUpdatingImage && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                <Loader2 className="h-6 w-6 text-white animate-spin" />
                            </div>
                        )}
                    </button>
                )}
                <div className="flex-1 space-y-1">
                    {section && (
                        <Badge variant="outline" className="font-medium text-blue-600 bg-blue-50 border-blue-200">
                          {section.name}
                        </Badge>
                     )}
                    {showEn && (
                        <EditableField
                            initialValue={item.name}
                            onSave={(value) => handleFieldSave('name', value as string)}
                            label={language === 'both' ? 'Item Name (EN)' : 'Item Name'}
                            textClassName="font-semibold text-base"
                        />
                    )}
                    {showTh && (
                         <EditableField
                            initialValue={item.name_th}
                            onSave={(value) => handleFieldSave('name_th', value as string)}
                            label={language === 'both' ? 'Item Name (TH)' : 'Item Name'}
                            textClassName="font-semibold text-base"
                        />
                    )}
                    {showEn && (
                        <EditableField
                            initialValue={item.description}
                            onSave={(value) => handleFieldSave('description', value as string)}
                            label={language === 'both' ? 'Item Description (EN)' : 'Item Description'}
                            as="textarea"
                            textClassName="text-sm text-muted-foreground line-clamp-2"
                        />
                    )}
                    {showTh && (
                        <EditableField
                            initialValue={item.description_th}
                            onSave={(value) => handleFieldSave('description_th', value as string)}
                            label={language === 'both' ? 'Item Description (TH)' : 'Item Description'}
                            as="textarea"
                            textClassName="text-sm text-muted-foreground line-clamp-2"
                        />
                    )}
                    {showChoiceGroupTags && assignedGroups.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                            {assignedGroups.map(group => (
                                <Badge key={group.id} variant="outline" className="bg-green-100 border-green-200 text-green-800 font-normal">
                                    {group.name}
                                </Badge>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <div className="flex items-center justify-between w-full wide:w-auto wide:justify-end gap-2 pl-[calc(1rem+16px+1rem)] wide:pl-0">
                <div className="font-price font-semibold text-lg whitespace-nowrap text-right w-40">
                    {item.variations.length === 1 ? (
                        <EditableField
                            initialValue={item.variations[0].price}
                            onSave={handlePriceSave}
                            label="Item Price"
                            inputType="number"
                            isCurrency={true}
                            textClassName="font-price font-semibold text-lg text-right"
                        />
                    ) : (
                         <span className="p-1 inline-block">{displayPrice}</span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsDrawerOpen(true)}>
                        <Edit className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will move "{item.name}" to the trash. You can restore it later.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} disabled={isDeleting} className={buttonVariants({ variant: 'destructive' })}>
                                {isDeleting ? 'Deleting...' : 'Delete'}
                            </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
        </div>
        <ItemEditorDrawer
            item={item}
            restaurantId={restaurantId}
            sections={sections.map(s => ({id: s.id, name: s.name}))}
            allChoiceGroups={allChoiceGroups}
            isOpen={isDrawerOpen}
            onOpenChange={setIsDrawerOpen}
        />
        <ImageLightbox
            isOpen={isLightboxOpen}
            onOpenChange={setIsLightboxOpen}
            imageUrl={item.imageUrl}
            imageAlt={item.name}
            onReplace={handleImageReplace}
            onDelete={handleImageDelete}
        />
    </>
  );
}
