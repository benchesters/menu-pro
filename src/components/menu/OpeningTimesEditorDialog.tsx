
'use client';

import { useTransition, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateOpeningTimesAction } from '@/lib/actions/restaurant.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const ScheduleSchema = z.object({
  opening_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  closing_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
});

const OpeningTimesFormSchema = z.object({
  schedules: z.array(ScheduleSchema).length(14, 'There must be exactly 14 schedule entries.'),
});

type OpeningTimesFormValues = z.infer<typeof OpeningTimesFormSchema>;

interface OpeningTimesEditorDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: number;
  schedules: { opening_time: string; closing_time: string }[];
}

export function OpeningTimesEditorDialog({ isOpen, onOpenChange, restaurantId, schedules }: OpeningTimesEditorDialogProps) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const form = useForm<OpeningTimesFormValues>({
    resolver: zodResolver(OpeningTimesFormSchema),
    defaultValues: {
      schedules: Array.from({ length: 14 }, () => ({ opening_time: '09:00', closing_time: '21:00' })),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "schedules"
  });
  
  useEffect(() => {
    if (isOpen) {
        const fullSchedules = Array.from({ length: 14 }, (_, i) => {
            return schedules[i] || { opening_time: '09:00', closing_time: '21:00' };
        });
        form.reset({
            schedules: fullSchedules,
        });
    }
  }, [schedules, isOpen, form]);

  const onSubmit = (data: OpeningTimesFormValues) => {
    startTransition(async () => {
      const result = await updateOpeningTimesAction(restaurantId, data);
      if (result?.error) {
        toast({ variant: 'destructive', title: 'Error', description: result.error });
      } else {
        toast({ title: 'Opening times updated' });
        onOpenChange(false);
      }
    });
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Opening Times</DialogTitle>
          <DialogDescription>
            Manage the opening hours for delivery and pickup for each day of the week.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="opening-times-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-4">
                
                <div>
                    <h3 className="text-lg font-semibold mb-3">Delivery Hours</h3>
                    <div className="space-y-3">
                        {fields.slice(0, 7).map((field, index) => (
                            <div key={field.id} className="flex items-center gap-4">
                                <FormLabel className="w-24 flex-shrink-0 text-right pr-2">{daysOfWeek[index]}</FormLabel>
                                <div className="flex-1 grid grid-cols-2 gap-4">
                                    <FormField
                                        control={form.control}
                                        name={`schedules.${index}.opening_time`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl><Input type="time" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name={`schedules.${index}.closing_time`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormControl><Input type="time" {...field} /></FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <Separator />

                <div>
                    <h3 className="text-lg font-semibold mb-3">Pickup Hours</h3>
                    <div className="space-y-3">
                        {fields.slice(7, 14).map((field, index) => {
                            const originalIndex = index + 7;
                            return (
                                <div key={field.id} className="flex items-center gap-4">
                                    <FormLabel className="w-24 flex-shrink-0 text-right pr-2">{daysOfWeek[index]}</FormLabel>
                                    <div className="flex-1 grid grid-cols-2 gap-4">
                                        <FormField
                                            control={form.control}
                                            name={`schedules.${originalIndex}.opening_time`}
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormControl><Input type="time" {...field} /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name={`schedules.${originalIndex}.closing_time`}
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormControl><Input type="time" {...field} /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="opening-times-form" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
