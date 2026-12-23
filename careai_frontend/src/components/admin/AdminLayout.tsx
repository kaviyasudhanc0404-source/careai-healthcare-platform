import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import PageLoader from '@/components/PageLoader';
import AdminSidebar from './AdminSidebar';
import AdminNotificationBell from './AdminNotificationBell';

const AdminLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-background flex">
      <AdminSidebar />
      
      <div className="flex-1 ml-0 md:ml-64 w-full flex flex-col">
        {/* Top Header with Notification Bell */}
        <header className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
          <div className="container-medical flex h-16 items-center justify-end px-4 relative">
            <AdminNotificationBell />
          </div>
        </header>
        
        <main className="flex-1">
          <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;