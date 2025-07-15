
'use client';

import { useState, useTransition, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import _debounce from 'lodash/debounce';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { PlusCircle, Loader2, ChevronsUpDown, Building, ArrowLeft } from 'lucide-react';

import { searchRestaurants } from '@/lib/data';
import { onboardClientAction, createRestaurantAction } from '@/lib/actions/restaurant.actions';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '../ui/separator';

type RestaurantSearchResult = {
    id: number;
    restaurant_name: string;
    street_address?: string;
    city?: string;
};

const OnboardingFormSchema = z.object({
    contactName: z.string().min(1, 'Contact name is required.'),
    contactEmail: z.string().email('Please enter a valid email.'),
    isLive: z.boolean().default(false),
    subscription: z.object({
        amount: z.string().transform(val => Number(val)).refine(val => val >= 0, { message: 'Amount must be positive.' }),
        frequency: z.enum(['monthly', 'annual']),
        lengthInMonths: z.string().transform(val => Number(val)).refine(val => Number.isInteger(val) && val >= 1, { message: 'Subscription must be at least 1 month.' }),
    })
});
type OnboardingFormValues = z.infer<typeof OnboardingFormSchema>;

const AddRestaurantSchema = z.object({
    name: z.string().min(2, "Restaurant name must be at least 2 characters."),
    address: z.string().optional(),
    city: z.string().optional(),
});
type AddRestaurantValues = z.infer<typeof AddRestaurantSchema>;


export function AddClientDialog() {
    const [isOpen, setIsOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();
    const router = useRouter();

    const [step, setStep] = useState<'search' | 'add' | 'onboard'>('search');

    // Search state
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<RestaurantSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantSearchResult | null>(null);

    const onboardingForm = useForm<OnboardingFormValues>({
        resolver: zodResolver(OnboardingFormSchema),
        defaultValues: {
            contactName: '', contactEmail: '', isLive: false,
            subscription: { amount: '0', frequency: 'monthly', lengthInMonths: '12' }
        },
    });

    const addRestaurantForm = useForm<AddRestaurantValues>({
        resolver: zodResolver(AddRestaurantSchema),
        defaultValues: { name: '', address: '', city: '' }
    });

    const debouncedSearch = useCallback(
        _debounce(async (query: string) => {
            if (query.trim().length < 2) {
                setSearchResults([]);
                setIsSearching(false);
                return;
            }
            const results = await searchRestaurants(query);
            setSearchResults(results);
            setIsSearching(false);
        }, 300),
        []
    );

    useEffect(() => {
        if (step === 'search') {
            setIsSearching(true);
            debouncedSearch(searchQuery);
            return () => debouncedSearch.cancel();
        }
    }, [searchQuery, debouncedSearch, step]);

    const handleRestaurantSelect = (restaurant: RestaurantSearchResult) => {
        onboardingForm.reset();
        setSelectedRestaurant(restaurant);
        setStep('onboard');
        setIsSearchOpen(false);
        setSearchQuery('');
    };

    const resetFlow = () => {
        setSelectedRestaurant(null);
        setSearchQuery('');
        setSearchResults([]);
        onboardingForm.reset();
        addRestaurantForm.reset();
        setStep('search');
    }

    const handleOpenChange = (open: boolean) => {
        if (!open) resetFlow();
        setIsOpen(open);
    }
    
    const goToAddStep = () => {
        addRestaurantForm.reset();
        setStep('add');
    }

    const goToSearchStep = () => {
        addRestaurantForm.reset();
        setStep('search');
    }

    const onOnboardSubmit = (data: OnboardingFormValues) => {
        if (!selectedRestaurant) return;

        startTransition(async () => {
            // @ts-ignore
            const result = await onboardClientAction(selectedRestaurant.id, data);
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Client Onboarded', description: `Successfully onboarded ${selectedRestaurant.restaurant_name}.` });
                handleOpenChange(false);
            }
        });
    };
    
    const onAddRestaurantSubmit = (data: AddRestaurantValues) => {
        startTransition(async () => {
            const result = await createRestaurantAction(data);
            if (result.error) {
                 addRestaurantForm.setError('name', { type: 'manual', message: result.error });
            } else if (result.newRestaurant) {
                handleRestaurantSelect(result.newRestaurant);
            }
        });
    }

    const renderContent = () => {
        switch(step) {
            case 'search':
                return (
                    <div className="pt-4 space-y-4">
                        <Label htmlFor="restaurant-search">Search for Restaurant</Label>
                         <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    role="combobox"
                                    aria-expanded={isSearchOpen}
                                    className="w-full justify-between mt-2"
                                >
                                    <span className="truncate">Select restaurant...</span>
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command filter={() => 1}>
                                    <CommandInput 
                                        placeholder="Search restaurants..."
                                        value={searchQuery}
                                        onValueChange={setSearchQuery}
                                    />
                                    <CommandList
                                        className="max-h-[300px]"
                                        onWheel={(e) => {
                                            e.currentTarget.scrollTop += e.deltaY;
                                        }}
                                    >
                                        <CommandEmpty>
                                            {isSearching && searchQuery.length >= 2 ? (
                                                <div className="p-2 flex justify-center items-center">
                                                    <Loader2 className="h-4 w-4 animate-spin"/>
                                                </div>
                                            ) : (searchQuery.length >= 2 && !isSearching && searchResults.length === 0) ? (
                                                <div className="py-4 text-center text-sm">
                                                    <p className="mb-2">No restaurant found.</p>
                                                    <Button variant="link" className="p-0 h-auto" onClick={goToAddStep}>
                                                        Add a new restaurant instead?
                                                    </Button>
                                                </div>
                                            ) : null}
                                        </CommandEmpty>
                                        <CommandGroup>
                                            {searchResults.map((restaurant) => (
                                                <CommandItem
                                                    key={restaurant.id}
                                                    value={restaurant.restaurant_name}
                                                    onSelect={() => handleRestaurantSelect(restaurant)}
                                                    className="flex flex-col items-start px-2 py-1.5 cursor-pointer"
                                                >
                                                    <div className="font-medium">{restaurant.restaurant_name}</div>
                                                    {(restaurant.street_address && restaurant.street_address !== 'No address provided') && (
                                                        <div className="text-xs text-muted-foreground mt-1">
                                                            {restaurant.street_address}{restaurant.city && restaurant.city !== 'No city provided' ? `, ${restaurant.city}` : ''}
                                                        </div>
                                                    )}
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                    </div>
                );
            case 'add':
                return (
                     <Form {...addRestaurantForm}>
                        <form onSubmit={addRestaurantForm.handleSubmit(onAddRestaurantSubmit)} className="space-y-4" autoComplete="off">
                            <Button variant="ghost" size="sm" className="mb-2 -ml-3" onClick={goToSearchStep}>
                                <ArrowLeft className="mr-2 h-4 w-4" /> Back to Search
                            </Button>
                            <FormField control={addRestaurantForm.control} name="name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Restaurant Name</FormLabel>
                                    <FormControl><Input {...field} placeholder="e.g. The Golden Spoon" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                             <FormField control={addRestaurantForm.control} name="address" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Street Address</FormLabel>
                                    <FormControl><Input {...field} placeholder="e.g. 123 Main Street" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                             <FormField control={addRestaurantForm.control} name="city" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>City</FormLabel>
                                    <FormControl><Input {...field} placeholder="e.g. Bangkok" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <DialogFooter>
                                <Button type="submit" disabled={isPending}>
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Create and Continue
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                );
            case 'onboard':
                 return (
                    <Form {...onboardingForm} key={selectedRestaurant?.id}>
                        <form onSubmit={onboardingForm.handleSubmit(onOnboardSubmit)} className="space-y-4" autoComplete="off">
                            <div>
                                <Label>Restaurant</Label>
                                <div className="font-semibold text-lg">{selectedRestaurant?.restaurant_name}</div>
                                <Button variant="link" size="sm" className="p-0 h-auto" onClick={resetFlow}>Change restaurant</Button>
                            </div>
                            <Separator />

                            <FormField control={onboardingForm.control} name="contactName" render={({ field }) => (
                                <FormItem><FormLabel>Contact Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={onboardingForm.control} name="contactEmail" render={({ field }) => (
                                <FormItem><FormLabel>Contact Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />

                            <fieldset className="border p-4 rounded-md space-y-4">
                                <legend className="text-sm font-medium px-1 -mx-1">Subscription</legend>
                                <FormField control={onboardingForm.control} name="subscription.amount" render={({ field }) => (
                                    <FormItem><FormLabel>Amount</FormLabel>
                                        <FormControl><div className="relative"><span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span><Input type="number" className="pl-7" {...field} /></div></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}/>
                                <FormField control={onboardingForm.control} name="subscription.frequency" render={({ field }) => (
                                    <FormItem className="space-y-3"><FormLabel>Frequency</FormLabel>
                                        <FormControl>
                                            <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex gap-4">
                                                <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="monthly" id="monthly" /></FormControl><Label htmlFor="monthly" className="font-normal">Monthly</Label></FormItem>
                                                <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="annual" id="annual" /></FormControl><Label htmlFor="annual" className="font-normal">Annual</Label></FormItem>
                                            </RadioGroup>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}/>
                                <FormField control={onboardingForm.control} name="subscription.lengthInMonths" render={({ field }) => (
                                    <FormItem><FormLabel>Length (months)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                            </fieldset>
                            
                            <FormField control={onboardingForm.control} name="isLive" render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                    <div className="space-y-0.5"><FormLabel>Set Live</FormLabel><p className="text-xs text-muted-foreground">Make the restaurant's page public.</p></div>
                                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                </FormItem>
                            )}/>
                            
                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>Cancel</Button>
                                <Button type="submit" disabled={isPending}>
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Onboard Client
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                );
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add New Client
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Onboard a New Client</DialogTitle>
                    <DialogDescription>
                        {step === 'search' && "Search for an existing restaurant in the database."}
                        {step === 'add' && "Add a new restaurant that is not yet in the database."}
                        {step === 'onboard' && "Enter the client's details to complete onboarding."}
                    </DialogDescription>
                </DialogHeader>
                {renderContent()}
            </DialogContent>
        </Dialog>
    );
}
