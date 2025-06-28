
'use client';

import { useState, useTransition, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import _debounce from 'lodash/debounce';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Loader2, ChevronsUpDown, ArrowLeft, PartyPopper } from 'lucide-react';

import { searchRestaurantsAction, createProspectAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';

// Schemas
const ProspectDetailsSchema = z.object({
    name: z.string().min(1, 'Your name is required.'),
    email: z.string().email('Please enter a valid email.'),
    phone: z.string().optional(),
});
type ProspectDetailsValues = z.infer<typeof ProspectDetailsSchema>;

const AddRestaurantSchema = z.object({
    name: z.string().min(2, "Restaurant name must be at least 2 characters."),
    address: z.string().optional(),
    city: z.string().optional(),
});
type AddRestaurantValues = z.infer<typeof AddRestaurantSchema>;

type RestaurantSearchResult = {
    id: number;
    restaurant_name: string;
    street_address?: string;
    city?: string;
};

// Component
export function SignUpForm() {
    const [step, setStep] = useState<'details' | 'restaurant' | 'add_restaurant' | 'success'>('details');
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();
    
    // Form for user details
    const prospectForm = useForm<ProspectDetailsValues>({
        resolver: zodResolver(ProspectDetailsSchema),
        defaultValues: { name: '', email: '', phone: '' },
    });

    // State for restaurant selection
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<RestaurantSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    
    // Form for adding a new restaurant
    const addRestaurantForm = useForm<AddRestaurantValues>({
        resolver: zodResolver(AddRestaurantSchema),
        defaultValues: { name: '', address: '', city: '' }
    });

    // Debounced search function
    const debouncedSearch = useCallback(
        _debounce(async (query: string) => {
            if (query.trim().length < 2) {
                setSearchResults([]);
                setIsSearching(false);
                return;
            }
            const results = await searchRestaurantsAction(query);
            setSearchResults(results);
            setIsSearching(false);
        }, 300),
        []
    );

    useEffect(() => {
        if (step === 'restaurant') {
            setIsSearching(true);
            debouncedSearch(searchQuery);
            return () => debouncedSearch.cancel();
        }
    }, [searchQuery, debouncedSearch, step]);


    // Handlers
    const onProspectDetailsSubmit = (data: ProspectDetailsValues) => {
        setStep('restaurant');
    };

    const handleRestaurantSelect = (restaurant: RestaurantSearchResult) => {
        setIsSearchOpen(false);
        setSearchQuery('');
        
        startTransition(async () => {
            const prospectData = prospectForm.getValues();
            const result = await createProspectAction({ ...prospectData, restaurantId: restaurant.id });
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                setStep('success');
            }
        });
    };

    const onAddRestaurantSubmit = (data: AddRestaurantValues) => {
        startTransition(async () => {
            const prospectData = prospectForm.getValues();
            const result = await createProspectAction({ ...prospectData, newRestaurantData: data });
            if (result.error) {
                addRestaurantForm.setError('name', { type: 'manual', message: result.error });
            } else {
                setStep('success');
            }
        });
    }

    // Render logic
    const renderContent = () => {
        switch(step) {
            case 'details':
                return (
                    <Form {...prospectForm}>
                        <form onSubmit={prospectForm.handleSubmit(onProspectDetailsSubmit)} className="space-y-4" autoComplete="off">
                            <FormField control={prospectForm.control} name="name" render={({ field }) => (
                                <FormItem><FormLabel>Full Name</FormLabel><FormControl><Input {...field} placeholder="e.g. John Doe" /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={prospectForm.control} name="email" render={({ field }) => (
                                <FormItem><FormLabel>Email Address</FormLabel><FormControl><Input type="email" {...field} placeholder="e.g. you@example.com" /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={prospectForm.control} name="phone" render={({ field }) => (
                                <FormItem><FormLabel>Phone Number (Optional)</FormLabel><FormControl><Input type="tel" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <Button type="submit" className="w-full">
                                Next: Find Your Restaurant
                            </Button>
                        </form>
                    </Form>
                );
            case 'restaurant':
                return (
                     <div className="space-y-4">
                        <Button variant="ghost" size="sm" className="-ml-3" onClick={() => setStep('details')}>
                            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Details
                        </Button>
                        <div className="space-y-2">
                            <Label htmlFor="restaurant-search">Search for your Restaurant</Label>
                            <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" role="combobox" className="w-full justify-between">
                                        <span className="truncate">Select restaurant...</span>
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                    <Command filter={() => 1}>
                                        <CommandInput placeholder="Search restaurants..." value={searchQuery} onValueChange={setSearchQuery} />
                                        <CommandList>
                                            <CommandEmpty>
                                                {isSearching && searchQuery.length >= 2 ? (
                                                    <div className="p-2 flex justify-center items-center"><Loader2 className="h-4 w-4 animate-spin"/></div>
                                                ) : (searchQuery.length >= 2 && !isSearching && searchResults.length === 0) ? (
                                                    <div className="py-4 text-center text-sm">
                                                        <p className="mb-2">No restaurant found.</p>
                                                        <Button variant="link" className="p-0 h-auto" onClick={() => setStep('add_restaurant')}>
                                                            Add your restaurant manually?
                                                        </Button>
                                                    </div>
                                                ) : null}
                                            </CommandEmpty>
                                            <CommandGroup>
                                                {searchResults.map((r) => (
                                                    <CommandItem key={r.id} value={r.restaurant_name} onSelect={() => handleRestaurantSelect(r)} className="flex flex-col items-start px-2 py-1.5 cursor-pointer">
                                                        <div className="font-medium">{r.restaurant_name}</div>
                                                        {(r.street_address && r.street_address !== 'No address provided') && (
                                                            <div className="text-xs text-muted-foreground mt-1">
                                                                {r.street_address}{r.city && r.city !== 'No city provided' ? `, ${r.city}` : ''}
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
                        {isPending && <div className="flex items-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Submitting your request...</div>}
                    </div>
                );
            case 'add_restaurant':
                return (
                    <Form {...addRestaurantForm}>
                       <form onSubmit={addRestaurantForm.handleSubmit(onAddRestaurantSubmit)} className="space-y-4" autoComplete="off">
                           <Button variant="ghost" size="sm" className="mb-2 -ml-3" onClick={() => setStep('restaurant')}>
                               <ArrowLeft className="mr-2 h-4 w-4" /> Back to Search
                           </Button>
                           <FormField control={addRestaurantForm.control} name="name" render={({ field }) => (
                               <FormItem><FormLabel>Restaurant Name</FormLabel><FormControl><Input {...field} placeholder="e.g. The Golden Spoon" /></FormControl><FormMessage /></FormItem>
                           )} />
                            <FormField control={addRestaurantForm.control} name="address" render={({ field }) => (
                               <FormItem><FormLabel>Street Address (Optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. 123 Main Street" /></FormControl><FormMessage /></FormItem>
                           )} />
                            <FormField control={addRestaurantForm.control} name="city" render={({ field }) => (
                               <FormItem><FormLabel>City (Optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. Bangkok" /></FormControl><FormMessage /></FormItem>
                           )} />
                           <Button type="submit" disabled={isPending} className="w-full">
                               {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Complete Sign Up'}
                           </Button>
                       </form>
                   </Form>
                );
            case 'success':
                return (
                    <div className="text-center py-8">
                        <PartyPopper className="mx-auto h-12 w-12 text-green-500" />
                        <h3 className="mt-4 text-xl font-semibold">Thank You!</h3>
                        <p className="mt-2 text-muted-foreground">Your request has been submitted. We will review your information and get back to you shortly.</p>
                    </div>
                )
        }
    }

    return <div>{renderContent()}</div>;
}
