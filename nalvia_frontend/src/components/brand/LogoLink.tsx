import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { BRAND, Logo } from './Logo';

interface LogoLinkProps extends Omit<LinkProps, 'to' | 'children'> {
  logoClassName?: string;
  markClassName?: string;
}

/** The logo in the corner of every page. It always opens the home page, or goes back to the top when you are already there. */
const LogoLink: React.FC<LogoLinkProps> = ({ className, logoClassName, markClassName, ...props }) => (
  <Link
    {...props}
    to="/"
    aria-label={`${BRAND} home`}
    className={cn('flex w-fit shrink-0 items-center rounded-full', className)}
  >
    <Logo className={logoClassName} markClassName={markClassName} />
  </Link>
);

export default LogoLink;
