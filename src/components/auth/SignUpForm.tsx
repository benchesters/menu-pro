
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

import { searchRestaurantsAction } from '@/lib/actions/restaurant.actions';
import { signUpAndOnboardClientAction } from '@/lib/actions/auth.actions';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '../ui/progress';
import { cn } from '@/lib/utils';

// Schemas & Types
const passwordSchema = z.string().min(8, { message: 'Password must be at least 8 characters long.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' });

const SignUpDetailsSchema = z.object({
    name: z.string().min(1, 'Your name is required.'),
    email: z.string().email('Please enter a valid email.'),
    password: passwordSchema,
    passwordConfirmation: z.string(),
}).refine(data => data.password === data.passwordConfirmation, {
    message: 'Passwords do not match.',
    path: ['passwordConfirmation'],
});
type SignUpDetailsValues = z.infer<typeof SignUpDetailsSchema>;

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

// Password Strength Utility
const checkPasswordStrength = (password: string) => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;
    return score;
}

const PasswordStrengthMeter = ({ password }: { password?: string }) => {
    if (!password) return null;

    const score = checkPasswordStrength(password);
    const progressValue = score * 20;

    const strengthLevels = {
        0: { label: '', color: '' },
        1: { label: 'Weak', color: 'bg-destructive' },
        2: { label: 'Weak', color: 'bg-destructive' },
        3: { label: 'Medium', color: 'bg-yellow-500' },
        4: { label: 'Strong', color: 'bg-green-500' },
        5: { label: 'Very Strong', color: 'bg-green-500' },
    } as const;

    // Ensure score is within bounds and get strength, with fallback
    const clampedScore = Math.max(0, Math.min(5, score)) as keyof typeof strengthLevels;
    const strength = strengthLevels[clampedScore] || { label: '', color: '' };

    return (
        <div className="space-y-2">
            <Progress value={progressValue} className={cn("h-2", strength.color)} />
            <p className="text-sm text-muted-foreground">{strength.label}</p>
        </div>
    );
}

// Main Component
export function SignUpForm() {
    const [step, setStep] = useState<'details' | 'restaurant' | 'add_restaurant'>('details');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();
    
    // Form for user details
    const signUpForm = useForm<SignUpDetailsValues>({
        resolver: zodResolver(SignUpDetailsSchema),
        defaultValues: { name: '', email: '', password: '', passwordConfirmation: '' },
        mode: 'onChange'
    });
    const password = signUpForm.watch('password');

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
    const onDetailsSubmit = () => {
        setStep('restaurant');
    };
    
    const handleFinalSubmit = async (restaurantData: { restaurantId: number } | { newRestaurantData: AddRestaurantValues }) => {
        setIsSubmitting(true);
        const userDetails = signUpForm.getValues();
        const result = await signUpAndOnboardClientAction({ ...userDetails, ...restaurantData });
        
        if (result?.error) {
            toast({ variant: 'destructive', title: 'Sign-up Failed', description: result.error });
            setIsSubmitting(false);
        } else if (result?.success) {
            window.location.href = '/login?status=pending_approval';
        } else {
            toast({ variant: 'destructive', title: 'Sign-up Failed', description: 'An unknown error occurred.' });
            setIsSubmitting(false);
        }
    }

    const handleRestaurantSelect = (restaurant: RestaurantSearchResult) => {
        setIsSearchOpen(false);
        setSearchQuery('');
        handleFinalSubmit({ restaurantId: restaurant.id });
    };

    const onAddRestaurantSubmit = async (data: AddRestaurantValues) => {
        await handleFinalSubmit({ newRestaurantData: data });
    }

    // Render logic
    const renderContent = () => {
        switch(step) {
            case 'details':
                return (
                    <Form {...signUpForm}>
                        <form onSubmit={signUpForm.handleSubmit(onDetailsSubmit)} className="space-y-4" autoComplete="off">
                            <FormField control={signUpForm.control} name="name" render={({ field }) => (
                                <FormItem><FormLabel>Full Name</FormLabel><FormControl><Input {...field} placeholder="e.g. John Doe" /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={signUpForm.control} name="email" render={({ field }) => (
                                <FormItem><FormLabel>Email Address</FormLabel><FormControl><Input type="email" {...field} placeholder="e.g. you@example.com" /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={signUpForm.control} name="password" render={({ field }) => (
                                <FormItem><FormLabel>Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <PasswordStrengthMeter password={password} />
                            <FormField control={signUpForm.control} name="passwordConfirmation" render={({ field }) => (
                                <FormItem><FormLabel>Confirm Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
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
                        {isSubmitting && <div className="flex items-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Creating your account...</div>}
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
                           <Button type="submit" disabled={isSubmitting} className="w-full">
                               {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Complete Sign Up'}
                           </Button>
                       </form>
                   </Form>
                );
        }
    }

    return <div>{renderContent()}</div>;
}
