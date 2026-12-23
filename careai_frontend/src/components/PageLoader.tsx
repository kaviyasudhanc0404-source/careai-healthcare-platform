import React from 'react';
import { RefreshCw } from 'lucide-react';

/** Shown while a page's code is downloading */
const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <RefreshCw className="h-8 w-8 animate-spin text-primary" />
  </div>
);

export default PageLoader;
