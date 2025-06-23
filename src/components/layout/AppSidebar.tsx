
'use client';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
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
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleNavigate = (path: string) => {
    const currentParams = new URLSearchParams(searchParams.toString());
    currentParams.delete('view');
    router.push(`${path}?${currentParams.toString()}`);
  }
  
  const getIsActive = (path: string) => {
    // Special case for the root path to avoid matching all other paths
    if (path === '/') {
        return pathname === '/';
    }
    return pathname.startsWith(path);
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
            <SidebarMenuButton onClick={() => handleNavigate('/')} tooltip={{children: 'Menu Management', side:'right'}} isActive={getIsActive('/')}>
              <Settings />
              Menu Management
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/choice-groups')} tooltip={{children: 'Choice Groups', side:'right'}} isActive={getIsActive('/choice-groups')}>
              <Boxes />
              Choice Groups
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/trash')} tooltip={{children: 'Trash', side:'right'}} isActive={getIsActive('/trash')}>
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
