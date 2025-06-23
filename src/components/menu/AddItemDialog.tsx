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

export function AddItemDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Add New Item
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add a New Menu Item</DialogTitle>
          <DialogDescription>
            Fill out the details below to add a new item to your menu.
          </DialogDescription>
        </DialogHeader>
        <AddItemForm setOpen={setOpen} />
      </DialogContent>
    </Dialog>
  );
}
