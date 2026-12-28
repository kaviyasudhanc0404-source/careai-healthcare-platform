import React, { Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import Lights from '@/components/brand/Lights';
import { BRAND, BrandLoader, LogoMark } from '@/components/brand/Logo';
import SiteHeader from './SiteHeader';
import { LINKS } from './links';

/** Header and footer around the pages anyone can open */
const PublicLayout: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col overflow-x-clip">
      {/* The home page lights its own stage */}
      {pathname !== '/' && <Lights className="-z-10 h-[44rem] [mask-image:linear-gradient(#000_45%,transparent)]" />}
      <SiteHeader />
      <main className="flex-1">
        <Suspense fallback={<BrandLoader className="min-h-[70vh]" />}><Outlet /></Suspense>
      </main>
      <SiteFooter />
    </div>
  );
};

const SiteFooter: React.FC = () => {
  const settings = usePublicSettings();
  const contact = [
    settings?.supportEmail && { href: `mailto:${settings.supportEmail}`, text: settings.supportEmail },
    settings?.supportPhone && { href: `tel:${settings.supportPhone.replace(/\s+/g, '')}`, text: settings.supportPhone },
  ].filter(Boolean) as { href: string; text: string }[];

  return (
    <footer className="relative mt-16 aurora mx-2.5 mb-2.5 overflow-hidden rounded-[2.2rem] text-ink-foreground sm:mx-3 sm:mb-3 sm:mt-20">
      <LogoMark className="pointer-events-none absolute -bottom-32 -right-10 h-[30rem] w-[30rem] opacity-[0.12] max-sm:hidden" />
      <div className="container-page relative grid grid-cols-2 gap-x-6 gap-y-8 py-12 sm:grid-cols-[1.6fr_1fr_1fr] sm:gap-10 sm:py-14">
        <div className="max-sm:col-span-2">
          <p className="max-w-sm text-balance font-display text-2xl font-bold leading-tight sm:text-3xl">The good way to a doctor.</p>
          <p className="mt-4 max-w-sm text-sm text-ink-foreground/75">
            In Tamil, nal means good. A via is a way through. In an emergency, skip the app and call{' '}
            <a href="tel:112" className="-my-3 inline-block py-3 font-semibold text-spark underline underline-offset-4">112</a>.
          </p>
          {contact.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-6 text-[15px] font-medium">
              {contact.map(({ href, text }) => (
                <a key={href} href={href} className="py-2.5 [overflow-wrap:anywhere] hover:text-spark">{text}</a>
              ))}
            </div>
          )}
        </div>
        <FooterList title="Explore">
          {LINKS.map(({ to, label }) => <Link key={to} to={to} className="hover:text-spark">{label}</Link>)}
        </FooterList>
        <FooterList title="Your account">
          <Link to="/login" className="hover:text-spark">Sign in</Link>
          <Link to="/signup" className="hover:text-spark">Create account</Link>
        </FooterList>
      </div>
      <p className="container-page relative pb-8 text-xs text-ink-foreground/60">
        © {new Date().getFullYear()} {BRAND}. AI answers and skin scans are guidance, not a diagnosis.
      </p>
    </footer>
  );
};

const FooterList: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="flex flex-col items-start text-[15px] text-ink-foreground/80 [&>a]:py-2.5">
    <h2 className="mb-1 font-display text-base font-semibold text-ink-foreground">{title}</h2>
    {children}
  </div>
);

export default PublicLayout;
