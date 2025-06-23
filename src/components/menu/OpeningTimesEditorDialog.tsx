'use client';

import { useTransition, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateOpeningTimesAction } from '@/lib/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Trash2, Clock } from 'lucide-react';

const ScheduleSchema = z.object({
  opening_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  closing_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
});

const OpeningTimesFormSchema = z.object({
  schedules: z.array(ScheduleSchema),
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
      schedules: schedules.length > 0 ? schedules : [{ opening_time: '09:00', closing_time: '21:00' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "schedules"
  });
  
  useEffect(() => {
    if (isOpen) {
        form.reset({
            schedules: schedules.length > 0 ? schedules : [{ opening_time: '09:00', closing_time: '21:00' }],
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Opening Times</DialogTitle>
          <DialogDescription>
            Manage the opening hours for this restaurant. You can add multiple time slots for days with split hours.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="opening-times-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
                {fields.map((field, index) => (
                    <div key={field.id} className="flex items-center gap-4 p-4 border rounded-lg bg-muted/50">
                        <Clock className="h-5 w-5 text-muted-foreground" />
                        <div className="flex-1 grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name={`schedules.${index}.opening_time`}
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Opening Time</FormLabel>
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
                                        <FormLabel>Closing Time</FormLabel>
                                        <FormControl><Input type="time" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                        <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => remove(index)} disabled={fields.length <= 1}>
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Remove Slot</span>
                        </Button>
                    </div>
                ))}
            </div>
            <Button type="button" variant="outline" className="w-full mt-4" onClick={() => append({ opening_time: '10:00', closing_time: '22:00' })}>
                <Plus className="mr-2 h-4 w-4" /> Add Time Slot
            </Button>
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
