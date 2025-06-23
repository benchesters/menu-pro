'use client';

import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload } from 'lucide-react';

export function Header() {
  return (
    <header className="sticky top-0 z-10 hidden h-20 items-center gap-4 border-b bg-background px-4 md:px-6 md:flex">
      <div className="flex items-center gap-4 flex-1">
        <SidebarTrigger className="md:hidden" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Menu Management</h1>
          <p className="text-muted-foreground text-sm">
            Edit your offerings by easily changing anything about your menu below
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 ml-auto">
        <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Restaurant</span>
            <Select defaultValue="bourbon-street">
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select restaurant" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bourbon-street">Bourbon Street</SelectItem>
                <SelectItem value="other-place">Other Place</SelectItem>
              </SelectContent>
            </Select>
        </div>
        <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm">EN</Button>
            <Button variant="outline" size="sm" className="text-primary">ไทย</Button>
        </div>
        <Button className="bg-green-600 hover:bg-green-700 text-white">
          <Upload className="mr-2 h-4 w-4" />
          Import CSV
        </Button>
      </div>
    </header>
  );
}
