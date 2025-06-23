import { getRestaurantData } from '@/lib/data';
import { MenuList } from '@/components/menu/MenuList';
import { SectionManagement } from '@/components/menu/SectionManagement';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AddItemDialog } from '@/components/menu/AddItemDialog';

export default async function MenuManagementPage({ searchParams }: { searchParams: { section?: string, restaurant_id?: string } }) {
  const restaurantId = searchParams.restaurant_id ? parseInt(searchParams.restaurant_id) : 99999;
  const restaurantData = await getRestaurantData(restaurantId);

  if (!restaurantData) {
    return (
        <div className="flex items-center justify-center h-screen">
            <div className="text-center">
                <h1 className="text-2xl font-bold mb-2">Restaurant not found</h1>
                <p className="text-muted-foreground">Could not find data for restaurant ID: {restaurantId}</p>
            </div>
        </div>
    );
  }

  const sections = restaurantData.menu.menu_categories || [];
  const activeSectionName = searchParams.section || sections[0]?.name || '';
  const activeSection = sections.find(s => s.name === activeSectionName);
  const displayedItems = activeSection?.products || [];

  const firstSchedule = restaurantData.schedules[0];
  const scheduleTime = firstSchedule ? `${firstSchedule.opening_time} - ${firstSchedule.closing_time}` : 'Not available';

  return (
    <div className="p-4 md:p-6 bg-white md:bg-transparent">
      <div className="hidden md:flex items-center justify-between mb-4">
         <div className="flex items-center gap-2">
            <div className="p-3 border rounded-md bg-gray-100 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
            </div>
            <Select defaultValue="main-menu">
              <SelectTrigger className="w-[200px] font-semibold text-lg h-12">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="main-menu">Main Menu</SelectItem>
                <SelectItem value="drinks-menu">Drinks Menu</SelectItem>
              </SelectContent>
            </Select>
         </div>
         <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search menu items..." className="pl-9 h-12" />
         </div>
      </div>

      <div className="grid md:grid-cols-[300px_1fr] gap-6">
        <aside>
          <SectionManagement 
            sections={sections} 
            activeSectionName={activeSectionName}
            restaurantId={restaurantId}
          />
        </aside>

        <main>
          <div className="border rounded-lg bg-white">
            <div className="p-4 border-b">
                <div className="flex justify-between items-start">
                    <div>
                        <h2 className="text-lg font-semibold">{restaurantData.restaurant_name}</h2>
                        <p className="text-sm text-muted-foreground">{scheduleTime} <Button variant="link" className="p-0 h-auto text-primary font-semibold">EDIT HOURS</Button></p>
                    </div>
                    <AddItemDialog restaurantId={restaurantId} categories={sections.map(s => ({id: s.id, name: s.name}))}/>
                </div>
                <div className="mt-4 flex justify-between items-center">
                    <h3 className="font-semibold">{activeSectionName}</h3>
                    <Button variant="link" className="text-primary font-semibold">EDIT SECTION</Button>
                </div>
            </div>
            <MenuList items={displayedItems} restaurantId={restaurantId} categories={sections} />
          </div>
        </main>
      </div>
    </div>
  );
}
