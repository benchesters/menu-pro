'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { AddItemForm } from './AddItemForm';
import { Plus } from 'lucide-react';

export function AddItemDialog({ restaurantId, categories }: { restaurantId: number, categories: {id: string, name: string}[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          ADD NEW
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add a New Menu Item</DialogTitle>
          <DialogDescription>
            Fill out the details below to add a new item to your menu.
          </DialogDescription>
        </DialogHeader>
        <AddItemForm setOpen={setOpen} restaurantId={restaurantId} categories={categories} />
      </DialogContent>
    </Dialog>
  );
}
