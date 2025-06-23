import { getMenuItems } from '@/lib/data';
import { MenuList } from '@/components/menu/MenuList';
import { AddItemDialog } from '@/components/menu/AddItemDialog';
import { UtensilsCrossed } from 'lucide-react';

export default async function Home() {
  const menuItems = await getMenuItems();

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      <header className="mb-8 text-center">
        <div className="inline-flex items-center gap-4 mb-2">
            <UtensilsCrossed className="h-10 w-10 text-primary" />
            <h1 className="text-4xl sm:text-5xl font-bold font-headline tracking-tight text-primary">
              MenuPro
            </h1>
        </div>
        <p className="text-lg text-muted-foreground">
          A modern way to manage your restaurant's menu with inline editing.
        </p>
      </header>

      <main>
        <div className="flex justify-end mb-6">
          <AddItemDialog />
        </div>
        <MenuList initialItems={menuItems} />
      </main>

      <footer className="mt-12 text-center text-sm text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} MenuPro. All rights reserved.</p>
      </footer>
    </div>
  );
}
