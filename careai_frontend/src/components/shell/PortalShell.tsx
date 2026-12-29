import React, { ReactNode, Suspense, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { BrandLoader, Logo } from '@/components/brand/Logo';
import { LogOut, Search, User } from '@/components/icons';
import { PersonAvatar } from '@/components/kit';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Lights from '@/components/brand/Lights';
import CommandPalette from './CommandPalette';
import Dock from './Dock';
import ThemeToggle from './ThemeToggle';
import type { PortalNav } from './navigation';

interface PortalShellProps {
  useNav: () => PortalNav;
  bell: ReactNode;
}

/** Frame around every signed-in page: slim top bar, page, floating dock */
const PortalShell: React.FC<PortalShellProps> = ({ useNav, bell }) => {
  const { user, logout } = useAuth();
  const { portal, items, userName, profileHref } = useNav();
  const [searching, setSearching] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip">
      <Lights className="fixed" />

      <header className="shell-bar sticky top-0 z-30 border-b border-transparent bg-background/60 backdrop-blur-xl">
        <div className="container-page flex h-[4.25rem] items-center gap-2 sm:gap-3">
          <Link to={items[0].href} className="flex items-center gap-3" aria-label="Go to your dashboard">
            <Logo />
            <span className="hidden rounded-full border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground sm:block">{portal}</span>
          </Link>

          <button
            type="button"
            onClick={() => setSearching(true)}
            className="ml-auto flex h-11 items-center gap-2.5 rounded-full text-sm text-muted-foreground transition-colors hover:text-foreground max-md:w-11 max-md:justify-center md:mr-auto md:w-64 lg:w-80 md:border md:bg-card/70 md:px-4 md:hover:border-cobalt-300"
            aria-label="Search pages and actions"
          >
            <Search className="h-5 w-5 md:h-[18px] md:w-[18px]" />
            <span className="hidden flex-1 text-left md:block">Jump to a page</span>
            <kbd className="hidden rounded-md border px-1.5 py-0.5 font-sans text-[11px] md:block">Ctrl K</kbd>
          </button>

          <ThemeToggle className="hidden sm:inline-flex" />
          {bell}
          <DropdownMenu>
            <DropdownMenuTrigger className="rounded-[34%]" aria-label="Your account">
              <PersonAvatar name={user?.name} src={user?.avatar} className="h-10 w-10" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="font-normal">
                <span className="block truncate font-semibold">{userName}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate(profileHref)}><User className="mr-2 h-4 w-4" />Profile</DropdownMenuItem>
              <DropdownMenuItem onSelect={logout} className="text-destructive"><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main key={pathname} className="container-page relative animate-in fade-in pb-36 pt-4 transition-none duration-300 sm:pt-6">
        <Suspense fallback={<BrandLoader />}>
          <Outlet />
        </Suspense>
      </main>

      <Dock items={items} />
      <CommandPalette items={items} open={searching} onOpenChange={setSearching} />
    </div>
  );
};

export default PortalShell;
