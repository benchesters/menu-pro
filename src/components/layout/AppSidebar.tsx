
'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  BarChart,
  Package,
  Settings,
  MessageSquare,
  Clock,
  RefreshCcw,
  Boxes,
  Trash,
} from 'lucide-react';

export function AppSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeView = searchParams.get('view') || 'menu';

  const handleNavigate = (view: string) => {
    const currentParams = new URLSearchParams(window.location.search);
    currentParams.set('view', view);
    // Always navigate to the root page, but change the view parameter
    router.push(`/?${currentParams.toString()}`);
  }

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-pink-500">
           <div className="h-4 w-4 rounded-full bg-white"/>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Dashboard', side:'right'}}>
              <LayoutDashboard />
              Dashboard
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Reports', side:'right'}}>
              <BarChart />
              Reports
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Orders', side:'right'}}>
              <Package />
              Orders
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('menu')} tooltip={{children: 'Menu Management', side:'right'}} isActive={activeView === 'menu'}>
              <Settings />
              Menu Management
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('choices')} tooltip={{children: 'Choice Groups', side:'right'}} isActive={activeView === 'choices'}>
              <Boxes />
              Choice Groups
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('trash')} tooltip={{children: 'Trash', side:'right'}} isActive={activeView === 'trash'}>
              <Trash />
              Trash
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Request Changes', side:'right'}}>
              <MessageSquare />
              Request Changes
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Opening Times', side:'right'}}>
              <Clock />
              Opening Times
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: 'Refresh', side:'right'}}>
              <RefreshCcw />
              Refresh
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
