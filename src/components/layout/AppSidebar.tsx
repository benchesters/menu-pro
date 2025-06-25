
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
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { useTranslations } from '@/hooks/use-translations';

export function AppSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslations();
  const pathname = usePathname();
  const currentView = searchParams.get('view') || (pathname === '/' ? 'menu' : '');

  const handleNavigate = (view: string) => {
    const currentParams = new URLSearchParams(searchParams.toString());
    let path = '/';
    if (view === 'translations') path = '/translations';
    if (view === 'admin') path = '/admin';

    if (path === '/') {
        currentParams.set('view', view);
    } else {
        currentParams.delete('view');
    }
    
    router.push(`${path}?${currentParams.toString()}`);
  }
  
  const getIsActive = (view: string) => {
    if (view === 'admin') return pathname === '/admin';
    if (view === 'translations') return pathname === '/translations';
    return currentView === view && pathname === '/';
  }

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-primary text-primary-foreground">
           <span className="font-bold text-lg">M</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
           <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('admin')} tooltip={{children: 'Admin', side:'right'}} isActive={getIsActive('admin')}>
              <ShieldCheck />
              {'Admin'}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('DASHBOARD'), side:'right'}} disabled>
              <LayoutDashboard />
              {t('DASHBOARD')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('REPORTS'), side:'right'}} disabled>
              <BarChart />
              {t('REPORTS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('ORDERS'), side:'right'}} disabled>
              <Package />
              {t('ORDERS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('menu')} tooltip={{children: t('MENU_MANAGEMENT'), side:'right'}} isActive={getIsActive('menu')}>
              <ClipboardList />
              {t('MENU_MANAGEMENT')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('choices')} tooltip={{children: t('CHOICE_GROUPS'), side:'right'}} isActive={getIsActive('choices')}>
              <Boxes />
              {t('CHOICE_GROUPS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('translations')} tooltip={{children: t('TRANSLATIONS'), side:'right'}} isActive={getIsActive('translations')}>
              <Languages />
              {t('TRANSLATIONS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('trash')} tooltip={{children: t('TRASH'), side:'right'}} isActive={getIsActive('trash')}>
              <Trash />
              {t('TRASH')}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton onClick={() => handleNavigate('settings')} tooltip={{children: t('SETTINGS'), side:'right'}} isActive={getIsActive('settings')}>
              <Settings />
              {t('SETTINGS')}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('REQUEST_CHANGES'), side:'right'}} disabled>
              <MessageSquare />
              {t('REQUEST_CHANGES')}
            </SidebarMenuButton>
          </SidebarMenuItem>
           <SidebarMenuItem>
            <SidebarMenuButton tooltip={{children: t('OPENING_TIMES'), side:'right'}} disabled>
              <Clock />
              {t('OPENING_TIMES')}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
      </SidebarFooter>
    </Sidebar>
  );
}
