import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import Lights from '@/components/brand/Lights';
import { BRAND } from '@/components/brand/Logo';
import LogoLink from '@/components/brand/LogoLink';
import { ArrowRight, Mail, Phone } from '@/components/icons';
import { Notched, cornerClass } from '@/components/kit';
import { LINKS } from './links';

const contactClass = 'flex min-h-11 items-center gap-2 font-medium transition-colors hover:text-primary';

const toTop = (
  <button type="button" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0 })} className={cn(cornerClass, 'bg-primary text-primary-foreground hover:scale-105 [&_svg]:-rotate-90')}><ArrowRight /></button>
);

/** End of the public pages: a card in the brand shape, lit from below, with the logo rising over its lower edge */
const SiteFooter: React.FC = () => {
  const { pathname } = useLocation();
  const { supportEmail, supportPhone } = usePublicSettings() ?? {};

  return (
    <footer className="container-page mt-12 pb-4 sm:mt-16 sm:pb-6">
      <Notched className="bg-card px-3 pt-7 min-[360px]:px-4 sm:pt-12 sm:text-center" corner={toTop}>
        <Lights className="-scale-y-100 [--glow-strength:0.42] [mask-image:linear-gradient(#000_35%,transparent)]" />
        <div className="relative">
          {/* Two lines beside the corner button on phones, one centred line above that */}
          <p className="px-2 font-display text-[clamp(1.8rem,9vw,2.6rem)] font-bold leading-[1.05] tracking-[-0.03em]">The <span className="text-aurora">good way</span> <br className="sm:hidden" />to a doctor.</p>
          <nav aria-label="Footer" className="mt-5 flex justify-between rounded-full bg-muted/80 p-1 text-[13px] font-medium min-[360px]:text-sm sm:mx-auto sm:w-fit sm:text-base">
            {LINKS.map(({ to, label }) => {
              const here = pathname === to;
              return <Link key={to} to={to} aria-current={here ? 'page' : undefined} className={cn('flex min-h-11 items-center whitespace-nowrap rounded-full px-1.5 transition-colors min-[360px]:px-2 sm:px-5', here ? 'bg-card text-primary shadow dark:bg-accent' : 'hover:text-primary')}>{label}</Link>;
            })}
          </nav>
          {(supportEmail || supportPhone) && (
            <address className="mt-2 flex flex-wrap gap-x-5 px-2 text-[15px] not-italic text-muted-foreground sm:justify-center sm:gap-x-8">
              {supportEmail && <a href={`mailto:${supportEmail}`} className={contactClass}><Mail className="h-4 w-4 shrink-0" /><span className="[overflow-wrap:anywhere]">{supportEmail}</span></a>}
              {supportPhone && <a href={`tel:${supportPhone.replace(/\s+/g, '')}`} className={contactClass}><Phone className="h-4 w-4 shrink-0" />{supportPhone}</a>}
            </address>
          )}
          <p className="mt-3 text-balance px-2 text-[13px] leading-snug text-muted-foreground">
            AI answers and skin scans are guidance, not a diagnosis. © {new Date().getFullYear()} {BRAND}
          </p>

          {/* Sized by its own type, so the card cuts it at the same height on every screen */}
          <div className="mt-6 h-[0.82em] text-[min(21vw,9rem)] leading-none sm:mt-8">
            <motion.div initial={{ y: '70%' }} whileInView={{ y: 0 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
              <LogoLink className="mx-auto" logoClassName="gap-[0.1em] text-[1em]" markClassName="h-[0.92em] w-[0.92em]" />
            </motion.div>
          </div>
        </div>
      </Notched>
    </footer>
  );
};

export default SiteFooter;
