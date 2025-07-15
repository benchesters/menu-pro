
'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Loader2, LogOut } from 'lucide-react';

export function LogoutButton() {
  const { pending } = useFormStatus();

  return (
    <Button variant="outline" size="icon" type="submit" disabled={pending}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
      <span className="sr-only">Logout</span>
    </Button>
  );
}
