'use client';

import { useState, useTransition, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import _debounce from 'lodash/debounce';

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
import { PlusCircle, Loader2, ChevronsUpDown } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

import { searchRestaurantsAction, onboardClientAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';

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
        amount: z.coerce.number().min(0, 'Amount must be positive.'),
        frequency: z.enum(['monthly', 'annual']),
        lengthInMonths: z.coerce.number().int().min(1, 'Subscription must be at least 1 month.'),
    })
});

type OnboardingFormValues = z.infer<typeof OnboardingFormSchema>;

export function AddClientDialog() {
    const [isOpen, setIsOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const { toast } = useToast();

    // Step 1: Search state
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<RestaurantSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantSearchResult | null>(null);

    const form = useForm<OnboardingFormValues>({
        resolver: zodResolver(OnboardingFormSchema),
        defaultValues: {
            contactName: '',
            contactEmail: '',
            isLive: false,
            subscription: {
                amount: 0,
                frequency: 'monthly',
                lengthInMonths: 12,
            }
        },
    });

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
        setIsSearching(true);
        debouncedSearch(searchQuery);
        return () => debouncedSearch.cancel();
    }, [searchQuery, debouncedSearch]);

    const handleRestaurantSelect = (restaurant: RestaurantSearchResult) => {
        setSelectedRestaurant(restaurant);
        setIsSearchOpen(false);
        setSearchQuery('');
    };

    const resetFlow = () => {
        setSelectedRestaurant(null);
        setSearchQuery('');
        setSearchResults([]);
        form.reset();
    }

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            resetFlow();
        }
        setIsOpen(open);
    }

    const onSubmit = (data: OnboardingFormValues) => {
        if (!selectedRestaurant) return;

        startTransition(async () => {
            const result = await onboardClientAction(selectedRestaurant.id, data);
            if (result.error) {
                toast({ variant: 'destructive', title: 'Error', description: result.error });
            } else {
                toast({ title: 'Client Onboarded', description: `Successfully onboarded ${selectedRestaurant.restaurant_name}.` });
                handleOpenChange(false);
            }
        });
    };
    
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
                        Search for a restaurant in the database to begin the onboarding process.
                    </DialogDescription>
                </DialogHeader>
                
                {!selectedRestaurant ? (
                    <div className="pt-4">
                        <Label htmlFor="restaurant-search">Search for Restaurant</Label>
                         <Popover open={isSearchOpen} onOpenChange={setIsSearchOpen}>
                            <PopoverTrigger asChild>
                                <Button
                                    variant="outline"
                                    role="combobox"
                                    aria-expanded={isSearchOpen}
                                    className="w-full justify-between mt-2"
                                >
                                    <span className="truncate">
                                        {selectedRestaurant ? selectedRestaurant.restaurant_name : "Select restaurant..."}
                                    </span>
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" side="bottom" align="start">
                                <Command filter={() => 1}>
                                    <CommandInput 
                                        placeholder="Search restaurants..."
                                        value={searchQuery}
                                        onValueChange={setSearchQuery}
                                    />
                                    <CommandList>
                                        <ScrollArea className="h-[200px]">
                                            {isSearching && searchQuery.length >= 2 && <div className="p-2 flex justify-center"><Loader2 className="h-4 w-4 animate-spin"/></div>}
                                            {!isSearching && searchQuery.length >= 2 && searchResults.length === 0 && <CommandEmpty>No restaurant found.</CommandEmpty>}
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
                                        </ScrollArea>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                    </div>
                ) : (
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                            <div>
                                <Label>Restaurant</Label>
                                <div className="font-semibold text-lg">{selectedRestaurant.restaurant_name}</div>
                                <Button variant="link" size="sm" className="p-0 h-auto" onClick={resetFlow}>Change restaurant</Button>
                            </div>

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
                                name="contactEmail"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Contact Email</FormLabel>
                                        <FormControl><Input type="email" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <fieldset className="border p-4 rounded-md space-y-4">
                                <legend className="text-sm font-medium px-1 -mx-1">Subscription</legend>
                                 <FormField
                                    control={form.control}
                                    name="subscription.amount"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Amount</FormLabel>
                                            <FormControl>
                                                <div className="relative">
                                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">฿</span>
                                                    <Input type="number" className="pl-7" {...field} />
                                                </div>
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="subscription.frequency"
                                    render={({ field }) => (
                                        <FormItem className="space-y-3">
                                            <FormLabel>Frequency</FormLabel>
                                            <FormControl>
                                                <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex gap-4">
                                                    <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="monthly" id="monthly" /></FormControl><Label htmlFor="monthly" className="font-normal">Monthly</Label></FormItem>
                                                    <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="annual" id="annual" /></FormControl><Label htmlFor="annual" className="font-normal">Annual</Label></FormItem>
                                                </RadioGroup>
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="subscription.lengthInMonths"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Length (months)</FormLabel>
                                            <FormControl><Input type="number" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </fieldset>
                            
                             <FormField
                                control={form.control}
                                name="isLive"
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                        <div className="space-y-0.5">
                                            <FormLabel>Set Live</FormLabel>
                                            <p className="text-xs text-muted-foreground">Make the restaurant's page public.</p>
                                        </div>
                                        <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                    </FormItem>
                                )}
                            />
                            
                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>Cancel</Button>
                                <Button type="submit" disabled={isPending}>
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Onboard Client
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                )}
            </DialogContent>
        </Dialog>
    );
}