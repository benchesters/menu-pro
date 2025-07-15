
'use client';

import { useEffect, useTransition } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { deleteChoiceGroupAction, saveChoiceGroupAction } from '@/lib/actions/choice-group.actions';
import type { ToppingGroup, ToppingOption } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useUndo } from '@/hooks/use-undo';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslations } from '@/hooks/use-translations';
import { Switch } from '../ui/switch';
import { Separator } from '../ui/separator';

const ChoiceOptionInputSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'Option name cannot be empty.'),
  name_th: z.string().optional().default(''),
  price: z.string().transform(val => Number(val)).refine(val => val >= 0, { message: 'Price must be a positive number.' }),
});

const ChoiceGroupFormSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1, 'Name is required.'),
  name_th: z.string().optional().default(''),
  description: z.string().optional().default(''),
  description_th: z.string().optional().default(''),
  isRequired: z.boolean().default(false),
  quantity_minimum: z.string().transform(val => Number(val)).refine(val => val >= 0, { message: 'Must be 0 or more.' }),
  quantity_maximum: z.string().transform(val => Number(val)).refine(val => val >= 0, { message: 'Must be 0 or more.' }),
  options: z.array(ChoiceOptionInputSchema).min(1, 'At least one option is required.'),
}).refine(data => data.quantity_maximum === 0 || data.quantity_maximum >= data.quantity_minimum, {
  message: "Max choices must be greater than or equal to min choices (or 0 for unlimited).",
  path: ["quantity_maximum"],
});

type ChoiceGroupFormValues = z.infer<typeof ChoiceGroupFormSchema>;

interface ChoiceGroupEditorDrawerProps {
  group?: ToppingGroup | null;
  restaurantId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChoiceGroupEditorDrawer({ group, restaurantId, isOpen, onOpenChange }: ChoiceGroupEditorDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { setUndoAction } = useUndo();
  const isEditMode = !!group;
  const { t } = useTranslations();

  const form = useForm<ChoiceGroupFormValues>({
    resolver: zodResolver(ChoiceGroupFormSchema),
    defaultValues: {
      name: '',
      name_th: '',
      description: '',
      description_th: '',
      isRequired: false,
      quantity_minimum: '0',
      quantity_maximum: '1',
      options: [{ name: '', name_th: '', price: '0' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "options"
  });
  
  const isRequired = form.watch('isRequired');

  useEffect(() => {
    if (isRequired) {
        form.setValue('quantity_minimum', '1');
        form.setValue('quantity_maximum', '1');
    } else {
        // You can set default non-required values here if needed
    }
  }, [isRequired, form]);

  useEffect(() => {
    if (isOpen) {
        const isGroupRequired = isEditMode && group ? group.quantity_minimum === 1 && group.quantity_maximum === 1 : false;
        form.reset(isEditMode && group ? {
            id: group.id,
            name: group.name,
            name_th: group.name_th,
            description: group.description,
            description_th: group.description_th,
            isRequired: isGroupRequired,
            quantity_minimum: String(group.quantity_minimum),
            quantity_maximum: String(group.quantity_maximum),
            options: group.options.map(opt => ({ id: opt.id, name: opt.name, name_th: opt.name_th, price: String(opt.price) })),
        } : {
            name: '',
            name_th: '',
            description: '',
            description_th: '',
            isRequired: false,
            quantity_minimum: '0',
            quantity_maximum: '1',
            options: [{ name: '', name_th: '', price: '0' }],
        });
    }
  }, [group, isEditMode, form, isOpen]);

  const onSubmit = (data: ChoiceGroupFormValues) => {
    startTransition(async () => {
      // @ts-ignore
      const result = await saveChoiceGroupAction(restaurantId, data);
      if (result?.error) {
        toast({ variant: 'destructive', title: 'Error', description: result.error });
      } else {
        toast({ title: `Group ${isEditMode ? 'updated' : 'created'}`, description: `Successfully saved "${data.name}".` });
        onOpenChange(false);
      }
    });
  };

  const handleDelete = () => {
    if (!group) return;
    if (confirm(`Are you sure you want to delete the group "${group.name}"? This cannot be undone.`)) {
        startTransition(async () => {
            const result = await deleteChoiceGroupAction(restaurantId, group.id);
            if (result?.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Group deleted', description: `Successfully deleted "${group.name}".` });
                onOpenChange(false);
            }
        });
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 border-b">
          <SheetTitle>{isEditMode ? t('EDIT_GROUP') : t('ADD_GROUP')}</SheetTitle>
          <SheetDescription>{isEditMode ? 'Modify the details of this choice group and its options.' : 'Create a new group of choices for your menu items.'}</SheetDescription>
        </SheetHeader>

        <div className="overflow-y-auto flex-1">
          <Form {...form}>
            <form id="choice-group-editor-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 p-6">
              <div className="grid wide:grid-cols-2 gap-6">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('NAME_EN')}</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="name_th" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('NAME_TH')}</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid wide:grid-cols-2 gap-6">
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('DESCRIPTION_EN')}</FormLabel>
                    <FormControl><Textarea {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description_th" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('DESCRIPTION_TH')}</FormLabel>
                    <FormControl><Textarea {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <Separator />

              <FormField
                control={form.control}
                name="isRequired"
                render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                            <FormLabel className="text-base">
                                Required Choice
                            </FormLabel>
                            <p className="text-sm text-muted-foreground">
                                Customer must select exactly one option.
                            </p>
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

              <div className={cn("grid wide:grid-cols-2 gap-6", isRequired && "hidden")}>
                <FormField control={form.control} name="quantity_minimum" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('MIN_CHOICES')}</FormLabel>
                    <FormControl><Input type="number" {...field} disabled={isRequired} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="quantity_maximum" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('MAX_CHOICES')}</FormLabel>
                    <FormControl><Input type="number" {...field} disabled={isRequired} /></FormControl>
                     <p className="text-xs text-muted-foreground">Set to 0 for unlimited choices.</p>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div>
                <h4 className="text-lg font-semibold mb-4 border-t pt-6">{t('OPTIONS')}</h4>
                <div className="space-y-4">
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex items-start gap-4 p-4 border rounded-lg bg-muted/50">
                      <div className="grid gap-4 flex-1">
                        <div className="grid wide:grid-cols-2 gap-4">
                            <FormField control={form.control} name={`options.${index}.name`} render={({ field }) => (
                                <FormItem><FormLabel>{t('OPTION_NAME_EN')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name={`options.${index}.name_th`} render={({ field }) => (
                                <FormItem><FormLabel>{t('OPTION_NAME_TH')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                        <FormField control={form.control} name={`options.${index}.price`} render={({ field }) => (
                            <FormItem><FormLabel>{t('PRICE')}</FormLabel>
                                <FormControl>
                                    <div className="relative"><span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span><Input type="number" step="0.01" className="pl-8" {...field} /></div>
                                </FormControl><FormMessage />
                            </FormItem>
                        )} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive shrink-0 mt-6" onClick={() => remove(index)} disabled={fields.length <= 1}>
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Remove Option</span>
                      </Button>
                    </div>
                  ))}
                   <FormMessage>{form.formState.errors.options?.root?.message}</FormMessage>
                </div>
                 <Button type="button" variant="outline" className="w-full mt-4" onClick={() => append({ name: '', name_th: '', price: '0' })}>
                    <Plus className="mr-2 h-4 w-4" /> {t('ADD_OPTION')}
                </Button>
              </div>
            </form>
          </Form>
        </div>
        
        <SheetFooter className="p-4 border-t mt-auto bg-background">
          <div className={cn("flex w-full", isEditMode ? "justify-between" : "justify-end")}>
            {isEditMode && (
              <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
                <Trash2 className="mr-2 h-4 w-4" /> {t('DELETE_GROUP')}
              </Button>
            )}
            <Button type="submit" form="choice-group-editor-form" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? t('SAVE_CHANGES') : t('CREATE_GROUP')}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
