import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { BRAND, Logo } from '@/components/brand/Logo';
import { ArrowRight } from '@/components/icons';
import ThemeToggle from '@/components/shell/ThemeToggle';
import { Button } from '@/components/ui/button';
import { LINKS } from './links';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Page links in one soft track, like the switches in the cards; a light tile marks the open page and follows the pointer */
const Links: React.FC = () => {
  const { pathname } = useLocation();
  const [pointed, setPointed] = useState<string>();
  const marked = pointed ?? LINKS.find(({ to }) => pathname.startsWith(to))?.to;
  return (
    <nav aria-label="Main" className="flex h-11 rounded-full bg-ink-foreground/[0.08] p-1 max-md:hidden" onMouseLeave={() => setPointed(undefined)}>
      {LINKS.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          aria-current={pathname === to ? 'page' : undefined}
          onMouseEnter={() => setPointed(to)}
          className="relative flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium lg:px-[1.15rem] lg:text-[15px]"
        >
          <AnimatePresence>
            {marked === to && (
              <motion.span
                layoutId="site-nav"
                aria-hidden="true"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ type: 'spring', bounce: 0.18, duration: 0.5 }}
                className="absolute inset-0 rounded-full bg-ink-foreground"
              />
            )}
          </AnimatePresence>
          <span className={cn('relative transition-colors duration-200', marked === to ? 'text-ink' : 'text-ink-foreground/80')}>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

/** Sign in and sign up, or the way back to the dashboard */
const Account: React.FC<{ full?: boolean }> = ({ full }) => {
  const { user } = useAuth();
  const size = full ? 'h-12 flex-auto px-3' : 'px-4 lg:px-5';
  if (user) return <Button asChild variant="spark" className={size}><Link to={`/${user.role}/dashboard`}>Dashboard<ArrowRight /></Link></Button>;
  return (
    <>
      <Button asChild variant={full ? 'outline' : 'ghost'} className={cn(size, !full && 'px-3 lg:px-4')}><Link to="/login">Sign in</Link></Button>
      <Button asChild variant="spark" className={cn(size, !full && 'max-md:hidden')}><Link to="/signup">Create account</Link></Button>
    </>
  );
};

/** Two capsules that cross into an X */
const MenuButton: React.FC<{ open: boolean; onClick: () => void }> = ({ open, onClick }) => (
  <button type="button" onClick={onClick} aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Close menu' : 'Open menu'} className="relative h-11 w-11 shrink-0 rounded-full bg-ink-foreground/10 transition-colors hover:bg-ink-foreground/20 md:hidden">
    <span className={cn('absolute left-1/2 top-1/2 -ml-2.5 -mt-[1.5px] h-[3px] w-5 rounded-full bg-glow-2 transition-transform duration-300 ease-smooth', open ? 'rotate-45' : '-translate-y-1')} />
    <span className={cn('absolute left-1/2 top-1/2 -ml-2.5 -mt-[1.5px] h-[3px] w-5 origin-center rounded-full bg-glow-3 transition-transform duration-300 ease-smooth', open ? '-rotate-45' : 'translate-x-1 translate-y-1 scale-x-[0.6]')} />
  </button>
);

/**
 * Navigation of the public pages: one floating bar on the page's centre line, with the coloured
 * edge of the question box. On phones the same bar opens downwards to show the menu.
 */
const SiteHeader: React.FC = () => {
  const { pathname } = useLocation();
  const { scrollYProgress } = useScroll();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <header className="dark pointer-events-none sticky top-0 z-40 h-[4.75rem] text-foreground">
      <AnimatePresence>
        {open && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} className="pointer-events-auto fixed inset-0 bg-ink/60 backdrop-blur-sm md:hidden" />}
      </AnimatePresence>
      <motion.div initial={{ y: -90 }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EASE }} className="container-page pt-3">
        {/* The radius is half the height of the closed bar, so it is a capsule until the menu opens */}
        <div className="site-bar pointer-events-auto relative mx-auto max-w-[60rem] rounded-[1.875rem] backdrop-blur-xl">
          <div className="flex h-[3.75rem] items-center justify-between p-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <Link to="/" aria-label={`${BRAND} home`} className="flex h-full items-center justify-self-start rounded-full pl-2.5 pr-3">
              <Logo className="text-[1.4rem] md:max-lg:text-[0px]" markClassName="h-8 w-8" />
            </Link>
            <Links />
            <div className="flex items-center gap-1 justify-self-end">
              <ThemeToggle className="max-md:hidden" />
              {/* The open menu has its own */}
              <div className={cn('flex items-center gap-1', open && 'max-md:hidden')}><Account /></div>
              <MenuButton open={open} onClick={() => setOpen(!open)} />
            </div>
          </div>

          <AnimatePresence>
            {open && (
              <motion.div
                id="site-menu"
                initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="overflow-hidden md:hidden"
              >
                <div className="max-h-[calc(100dvh-6.5rem)] overflow-y-auto p-2 pt-1">
                  <nav aria-label="Main">
                    {LINKS.map(({ to, label }, i) => (
                      <motion.div key={to} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 + i * 0.05, duration: 0.4, ease: EASE }}>
                        <Link to={to} aria-current={pathname === to ? 'page' : undefined} className={cn('group flex items-center justify-between rounded-full px-4 py-3 font-display text-xl font-semibold tracking-tight', pathname === to ? 'bg-ink-foreground text-ink' : 'hover:bg-ink-foreground/10')}>
                          {label}<ArrowRight className="h-5 w-5 -rotate-45 opacity-60 transition-transform group-hover:rotate-0" />
                        </Link>
                      </motion.div>
                    ))}
                  </nav>
                  <div className="mt-2 flex items-center gap-2 border-t border-ink-foreground/15 pt-3">
                    <Account full />
                    <ThemeToggle className="h-12 w-12 shrink-0 bg-ink-foreground/10" />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* How far down the page you are */}
          <motion.span aria-hidden="true" style={{ scaleX: scrollYProgress }} className="absolute inset-x-8 bottom-0 h-0.5 origin-left rounded-full bg-gradient-to-r from-glow-1 via-glow-2 to-glow-3" />
        </div>
      </motion.div>
    </header>
  );
};

export default SiteHeader;
