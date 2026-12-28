import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { LogoMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';

const NotFound: React.FC = () => (
  <div className="container-page flex min-h-[70vh] flex-col items-center justify-center text-center">
    <LogoMark animated className="h-28 w-28" />
    <h1 className="mt-8 text-5xl font-bold tracking-[-0.03em] sm:text-7xl">This way is closed.</h1>
    <p className="mt-4 text-lg text-muted-foreground">There is no page at this address. It may have moved.</p>
    <Button asChild size="lg" className="mt-8"><Link to="/">Go to the home page<ArrowRight /></Link></Button>
  </div>
);

export default NotFound;
