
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
  Settings,
  Boxes,
  Trash,
  Languages,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { useTranslations } from '@/hooks/use-translations';

interface AppSidebarProps {
    role?: 'admin' | 'client';
}

export function AppSidebar({ role }: AppSidebarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslations();
  const pathname = usePathname();
  const currentView = searchParams.get('view') || (pathname === '/' ? 'menu' : '');

  const handleNavigate = (view: string) => {
    const currentParams = new URLSearchParams(searchParams.toString());
    let path = '/';
    
    // Determine the base path
    if (view === 'admin') path = '/admin';
    else if (view === 'translations') path = '/translations';

    // Set or delete the 'view' param
    if (path === '/') {
        currentParams.set('view', view);
    } else {
        currentParams.delete('view');
    }
    
    // Navigate
    if (view === 'admin') {
      router.push('/admin');
    } else {
       router.push(`${path}?${currentParams.toString()}`);
    }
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
           {role === 'admin' && (
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => handleNavigate('admin')} tooltip={{children: t('DASHBOARD'), side:'right'}} isActive={getIsActive('admin')}>
                <ShieldCheck />
                {t('DASHBOARD')}
              </SidebarMenuButton>
            </SidebarMenuItem>
           )}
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
           {role === 'admin' && (
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => handleNavigate('translations')} tooltip={{children: t('TRANSLATIONS'), side:'right'}} isActive={getIsActive('translations')}>
                <Languages />
                {t('TRANSLATIONS')}
              </SidebarMenuButton>
            </SidebarMenuItem>
           )}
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
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
      </SidebarFooter>
    </Sidebar>
  );
}
