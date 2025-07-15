
'use client';

import { useTransition, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from '@/hooks/use-translations';
import type { Restaurant } from '@/lib/types';
import { updateRestaurantSettingsAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Loader2, Languages } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { translateText } from '@/ai/flows/translate-text-flow';

const SettingsFormSchema = z.object({
  restaurant_name: z.string().min(1, 'Restaurant name is required.'),
  restaurant_name_th: z.string().optional(),
  contactName: z.string().optional(),
  contact_email: z.string().email('Invalid email address.').or(z.literal('')),
  phone_number: z.string().optional(),
  street_address: z.string().optional(),
  street_address_th: z.string().optional(),
  city: z.string().optional(),
  city_th: z.string().optional(),
  postal_code: z.string().optional(),
  cuisine: z.string().optional(),
  cuisine_th: z.string().optional(),
  menuImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
  choiceGroupImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
  translationsImportUrl: z.string().url('Invalid URL.').or(z.literal('')).optional(),
});

type SettingsFormValues = z.infer<typeof SettingsFormSchema>;

interface SettingsDashboardProps {
  restaurantData: Restaurant;
}

export function SettingsDashboard({ restaurantData }: SettingsDashboardProps) {
  const { t, language } = useTranslations();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isAiTranslating, startAiTranslation] = useTransition();

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(SettingsFormSchema),
  });
  
  useEffect(() => {
    if (restaurantData) {
        form.reset({
            restaurant_name: restaurantData.restaurant_name || '',
            restaurant_name_th: restaurantData.restaurant_name_th || '',
            contactName: restaurantData.clientDetails?.contactName || '',
            contact_email: restaurantData.clientDetails?.contactEmail || '',
            phone_number: restaurantData.phone_number || '',
            street_address: restaurantData.street_address || '',
            street_address_th: restaurantData.street_address_th || '',
            city: restaurantData.city || '',
            city_th: restaurantData.city_th || '',
            postal_code: restaurantData.postal_code || '',
            cuisine: restaurantData.cuisine || '',
            cuisine_th: restaurantData.cuisine_th || '',
            menuImportUrl: restaurantData.menuImportUrl || '',
            choiceGroupImportUrl: restaurantData.choiceGroupImportUrl || '',
            translationsImportUrl: restaurantData.translationsImportUrl || '',
        });
    }
  }, [restaurantData, form]);


  const onSubmit = (data: SettingsFormValues) => {
    startTransition(async () => {
        const result = await updateRestaurantSettingsAction(restaurantData.id, data);
        if (result.error) {
            toast({
                variant: 'destructive',
                title: 'Error Saving Settings',
                description: result.error,
            });
        } else {
            toast({
                title: t('SETTINGS_SAVED'),
                description: 'Restaurant settings have been updated.',
            });
        }
    });
  };

  const handleAiTranslate = () => {
      startAiTranslation(async () => {
          const { restaurant_name, restaurant_name_th, cuisine, cuisine_th, street_address, street_address_th, city, city_th } = form.getValues();
          const textsToTranslate: { key: 'restaurant_name_th' | 'cuisine_th' | 'street_address_th' | 'city_th'; text: string }[] = [];

          if (restaurant_name && !restaurant_name_th) textsToTranslate.push({ key: 'restaurant_name_th', text: restaurant_name });
          if (cuisine && !cuisine_th) textsToTranslate.push({ key: 'cuisine_th', text: cuisine });
          if (street_address && !street_address_th) textsToTranslate.push({ key: 'street_address_th', text: street_address });
          if (city && !city_th) textsToTranslate.push({ key: 'city_th', text: city });
          
          if (textsToTranslate.length === 0) {
              toast({ title: 'Nothing to Translate', description: 'All relevant fields already have Thai translations.' });
              return;
          }
          
          try {
              const result = await translateText({
                  texts: textsToTranslate.map(t => t.text),
                  targetLanguage: 'Thai',
              });

              if (result.translations && result.translations.length > 0) {
                  result.translations.forEach((translatedText, index) => {
                      const original = textsToTranslate[index];
                      form.setValue(original.key, translatedText, { shouldDirty: true });
                  });
                  toast({ title: 'AI Translation Complete', description: `Translated ${result.translations.length} fields.` });
              } else {
                  toast({ variant: 'destructive', title: 'AI Translation Failed', description: 'The AI model could not provide a translation. Please try again.' });
              }
          } catch (error) {
              console.error("AI translation failed:", error);
              toast({ variant: 'destructive', title: 'AI Translation Failed', description: 'Could not translate the missing fields.' });
          }
      });
  };
  
  const enNameField = (
    <FormField key="en-name" control={form.control} name="restaurant_name" render={({ field }) => (
        <FormItem><FormLabel>{t('NAME_EN')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const thNameField = (
     <FormField key="th-name" control={form.control} name="restaurant_name_th" render={({ field }) => (
        <FormItem><FormLabel>{t('NAME_TH')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const enCuisineField = (
     <FormField key="en-cuisine" control={form.control} name="cuisine" render={({ field }) => (
        <FormItem><FormLabel>{t('CUISINE')}</FormLabel><FormControl><Input placeholder="e.g. Thai, Italian, Fusion" {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const thCuisineField = (
    <FormField key="th-cuisine" control={form.control} name="cuisine_th" render={({ field }) => (
        <FormItem><FormLabel>{t('CUISINE_TH')}</FormLabel><FormControl><Input placeholder="เช่น ไทย, อิตาเลียน, ฟิวชั่น" {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const enAddressField = (
    <FormField key="en-address" control={form.control} name="street_address" render={({ field }) => (
        <FormItem><FormLabel>{t('STREET_ADDRESS')}</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const thAddressField = (
    <FormField key="th-address" control={form.control} name="street_address_th" render={({ field }) => (
        <FormItem><FormLabel>{t('STREET_ADDRESS_TH')}</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const enCityField = (
    <FormField key="en-city" control={form.control} name="city" render={({ field }) => (
        <FormItem><FormLabel>{t('CITY')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );
  const thCityField = (
    <FormField key="th-city" control={form.control} name="city_th" render={({ field }) => (
        <FormItem><FormLabel>{t('CITY_TH')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
    )} />
  );


  return (
    <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="flex flex-col wide:flex-row wide:items-center wide:justify-between gap-4 mb-4">
                <div className="flex-1">
                    <h1 className="text-2xl font-bold">{t('SETTINGS')}</h1>
                    <p className="text-muted-foreground">{t('SETTINGS_DESC')}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                    <Button type="button" variant="outline" onClick={handleAiTranslate} disabled={isPending || isAiTranslating}>
                        {isAiTranslating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Languages className="mr-2 h-4 w-4" />}
                        AI Translate Missing
                    </Button>
                    <Button type="submit" disabled={isPending || isAiTranslating}>
                        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {t('SAVE_SETTINGS')}
                    </Button>
                </div>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle>{t('RESTAURANT_DETAILS')}</CardTitle>
                    <CardDescription>{t('RESTAURANT_DETAILS_DESC')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        {language === 'th' ? <>{thNameField}{enNameField}</> : <>{enNameField}{thNameField}</>}
                    </div>
                    <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        {language === 'th' ? <>{thCuisineField}{enCuisineField}</> : <>{enCuisineField}{thCuisineField}</>}
                    </div>
                </CardContent>
                <Separator />
                <CardHeader>
                    <CardTitle>{t('CONTACT_INFORMATION')}</CardTitle>
                    <CardDescription>{t('CONTACT_INFORMATION_DESC')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="contactName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Contact Name</FormLabel>
                                    <FormControl><Input {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                            <FormField
                            control={form.control}
                            name="contact_email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('EMAIL')}</FormLabel>
                                    <FormControl><Input type="email" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="phone_number"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('PHONE_NUMBER')}</FormLabel>
                                    <FormControl><Input {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </CardContent>
                <Separator />
                <CardHeader>
                    <CardTitle>{t('ADDRESS_INFORMATION')}</CardTitle>
                    <CardDescription>{t('ADDRESS_INFORMATION_DESC')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        {language === 'th' ? <>{thAddressField}{enAddressField}</> : <>{enAddressField}{thAddressField}</>}
                    </div>
                     <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        {language === 'th' ? <>{thCityField}{enCityField}</> : <>{enCityField}{thCityField}</>}
                    </div>
                    <div className="grid grid-cols-1 wide:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="postal_code"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('POSTAL_CODE')}</FormLabel>
                                    <FormControl><Input {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </CardContent>
                    <Separator />
                <CardHeader>
                    <CardTitle>{t('IMPORT_URLS')}</CardTitle>
                    <CardDescription>{t('IMPORT_URLS_DESC')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                        <FormField
                        control={form.control}
                        name="menuImportUrl"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('MENU_CSV_URL')}</FormLabel>
                                <FormControl><Input type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                        <FormField
                        control={form.control}
                        name="choiceGroupImportUrl"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('CHOICE_GROUPS_CSV_URL')}</FormLabel>
                                <FormControl><Input type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                        <FormField
                        control={form.control}
                        name="translationsImportUrl"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t('TRANSLATIONS_CSV_URL')}</FormLabel>
                                <FormControl><Input type="url" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </CardContent>
            </Card>
        </form>
    </Form>
  );
}
