import React, { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Lights from '@/components/brand/Lights';
import { BrandLoader } from '@/components/brand/Logo';
import SiteFooter from './SiteFooter';
import SiteHeader from './SiteHeader';

/** Header and footer around the pages anyone can open */
const PublicLayout: React.FC = () => {
  const { pathname, key } = useLocation();
  // The key also changes when the link of the open page is clicked
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [key]);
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

export default PublicLayout;
