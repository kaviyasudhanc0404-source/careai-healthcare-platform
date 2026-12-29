import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';
import { LayoutDashboard, X } from '@/components/icons';
import { NalanMark } from '@/components/brand/Logo';
import type { NavItem } from './navigation';

const NavIcon: React.FC<{ item: NavItem; className?: string }> = ({ item, className }) =>
  item.assistant ? <NalanMark state="still" className={className} /> : <item.icon className={className} />;

const Marker: React.FC<{ item: Pick<NavItem, 'badge' | 'alert'>; className?: string }> = ({ item, className }) => {
  if (!item.badge && !item.alert) return null;
  return (
    <span className={cn('flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ruby-500 px-1 text-[10px] font-bold leading-none text-[#fff]', className)}>
      {item.badge ? (item.badge > 99 ? '99+' : item.badge) : '!'}
      <span className="sr-only">{item.badge ? ' new' : ' needs your attention'}</span>
    </span>
  );
};

/** Dock entry whose icon grows as the pointer gets closer */
const DockItem: React.FC<{ item: NavItem; pointerX: MotionValue<number>; className?: string }> = ({ item, pointerX, className }) => {
  const [centre, setCentre] = useState(0);
  const distance = useTransform(pointerX, (x) => Math.abs(x - centre));
  const lift = useSpring(useTransform(distance, [0, 110], [1.28, 1], { clamp: true }), { stiffness: 380, damping: 26 });
  const y = useTransform(lift, [1, 1.28], [0, -6]);

  return (
    <NavLink
      to={item.href}
      ref={(node) => {
        if (!node) return;
        const box = node.getBoundingClientRect();
        const next = box.left + box.width / 2;
        if (Math.abs(next - centre) > 1) setCentre(next);
      }}
      aria-label={item.name}
      className={cn('group relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 lg:w-[4.6rem] lg:flex-none', className)}
    >
      {({ isActive }) => (
        <>
          <motion.span style={{ scale: lift, y }} className="tile relative h-10 w-10">
            {isActive && (
              <motion.span layoutId="dock-active" className="absolute inset-0 rounded-tile bg-ink-foreground shadow-[0_0_24px_-2px_hsl(var(--glow-2)/0.6)]" transition={{ type: 'spring', bounce: 0.22, duration: 0.55 }} />
            )}
            <NavIcon
              item={item}
              className={cn('relative h-[22px] w-[22px] transition-colors', isActive ? 'text-cobalt-600 dark:text-[hsl(232_78%_48%)]' : 'text-ink-foreground/75 group-hover:text-ink-foreground')}
            />
            <Marker item={item} className="absolute -right-1.5 -top-1.5 ring-2 ring-ink" />
          </motion.span>
          <span className={cn('max-w-full truncate text-[11px] font-medium leading-none', isActive ? 'text-ink-foreground' : 'text-ink-foreground/65')}>
            {item.short}
          </span>
        </>
      )}
    </NavLink>
  );
};

/** Floating navigation for all three portals. Phones keep the four main places and open the rest in a sheet. */
const Dock: React.FC<{ items: NavItem[] }> = ({ items }) => {
  const pointerX = useMotionValue(Number.POSITIVE_INFINITY);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const extra = items.filter((item) => !item.core);
  const inExtra = extra.some((item) => pathname.startsWith(item.href));
  const extraMarker = {
    badge: extra.reduce((sum, item) => sum + (item.badge || 0), 0),
    alert: extra.some((item) => item.alert),
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm lg:hidden"
          />
        )}
      </AnimatePresence>

      <nav
        aria-label="Main"
        onMouseMove={(e) => pointerX.set(e.clientX)}
        onMouseLeave={() => pointerX.set(Number.POSITIVE_INFINITY)}
        className="shell-bar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[1.9rem] border border-ink-foreground/15 bg-ink/90 text-ink-foreground shadow-[0_24px_60px_-20px_hsl(var(--glow-1)/0.55)] backdrop-blur-xl lg:inset-x-0 lg:w-fit lg:max-w-[calc(100vw-2rem)]"
      >
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0.12, duration: 0.45 }}
              className="overflow-hidden lg:hidden"
            >
              <div className="grid grid-cols-2 gap-2 p-3 pb-1">
                {extra.map((item) => (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => cn('flex items-center gap-3 rounded-2xl p-3 text-sm font-medium', isActive ? 'bg-ink-foreground text-ink' : 'bg-ink-foreground/[0.07]')}
                  >
                    <NavIcon item={item} className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 flex-1 leading-tight">{item.name}</span>
                    <Marker item={item} />
                  </NavLink>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end gap-0.5 p-2">
          {items.map((item) => (
            <DockItem key={item.href} item={item} pointerX={pointerX} className={item.core ? undefined : 'hidden lg:flex'} />
          ))}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 lg:hidden"
          >
            <span className={cn('tile relative h-10 w-10', inExtra && !open && 'bg-ink-foreground text-ink')}>
              {open ? <X className="h-[22px] w-[22px]" /> : <LayoutDashboard className="h-[22px] w-[22px]" />}
              {!open && <Marker item={extraMarker} className="absolute -right-1.5 -top-1.5 ring-2 ring-ink" />}
            </span>
            <span className="text-[11px] font-medium leading-none text-ink-foreground/65">{open ? 'Close' : 'More'}</span>
          </button>
        </div>
      </nav>
    </>
  );
};

export default Dock;
