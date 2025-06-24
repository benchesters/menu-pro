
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
  Languages,
} from 'lucide-react';
import { useTranslations } from '@/hooks/use-translations';

export function AppSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useTranslations();

  const handleNavigate = (path: string) => {
    const currentParams = new URLSearchParams(searchParams.toString());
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
            <SidebarMenuButton tooltip={{children: t('DASHBOARD'), side:'right'}}>
              <LayoutDashboard />
              {t('DASHBOARD')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('REPORTS'), side:'right'}}>
              <BarChart />
              {t('REPORTS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('ORDERS'), side:'right'}}>
              <Package />
              {t('ORDERS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/')} tooltip={{children: t('MENU_MANAGEMENT'), side:'right'}} isActive={getIsActive('/')}>
              <Settings />
              {t('MENU_MANAGEMENT')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/choice-groups')} tooltip={{children: t('CHOICE_GROUPS'), side:'right'}} isActive={getIsActive('/choice-groups')}>
              <Boxes />
              {t('CHOICE_GROUPS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/translations')} tooltip={{children: t('TRANSLATIONS'), side:'right'}} isActive={getIsActive('/translations')}>
              <Languages />
              {t('TRANSLATIONS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('/trash')} tooltip={{children: t('TRASH'), side:'right'}} isActive={getIsActive('/trash')}>
              <Trash />
              {t('TRASH')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('REQUEST_CHANGES'), side:'right'}}>
              <MessageSquare />
              {t('REQUEST_CHANGES')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('OPENING_TIMES'), side:'right'}}>
              <Clock />
              {t('OPENING_TIMES')}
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
