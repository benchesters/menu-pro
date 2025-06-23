'use client';
import { usePathname, useRouter } from 'next/navigation';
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
  const pathname = usePathname();
  const router = useRouter();

  const handleNavigate = (path: string) => {
    // Preserve existing query params
    const currentParams = new URLSearchParams(window.location.search);
    router.push(`${path}?${currentParams.toString()}`);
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
            <SidebarMenuButton onClick={() => handleNavigate('/')} tooltip={{children: 'Menu Management', side:'right'}} isActive={pathname === '/'}>
              <Settings />
              Menu Management
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/choice-groups')} tooltip={{children: 'Choice Groups', side:'right'}} isActive={pathname.startsWith('/choice-groups')}>
              <Boxes />
              Choice Groups
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/trash')} tooltip={{children: 'Trash', side:'right'}} isActive={pathname.startsWith('/trash')}>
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
