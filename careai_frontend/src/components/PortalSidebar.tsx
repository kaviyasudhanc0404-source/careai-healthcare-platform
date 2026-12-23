import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { LogOut, Menu, X, User, LucideIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

/** One link in a portal sidebar */
export interface SidebarItem {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Count shown as a pill (hidden when 0) */
  badge?: number;
  /** Shows a pulsing "!" when something needs the user's attention */
  alert?: boolean;
}

interface PortalSidebarProps {
  title: string;
  subtitle: string;
  logo: LucideIcon;
  items: SidebarItem[];
  /** Name shown in the user card, e.g. "Dr. Priya" */
  userName: string;
  /** Second line of the user card, e.g. the email or "Administrator" */
  userDetail: string;
  /** Where the user card links to */
  profileHref: string;
}

const tween = { type: 'tween', duration: 0.2 } as const;

const containerVariants: Variants = {
  hidden: { x: -280 },
  visible: {
    x: 0,
    transition: { type: 'tween', duration: 0.3, ease: 'easeOut', staggerChildren: 0.05, delayChildren: 0.1 }
  }
};

const itemVariants: Variants = {
  hidden: { x: -20, opacity: 0 },
  visible: { x: 0, opacity: 1, transition: { type: 'tween', duration: 0.2, ease: 'easeOut' } }
};

const AlertMark = () => (
  <motion.div
    className="flex items-center gap-1"
    initial={{ scale: 0 }}
    animate={{ scale: 1 }}
    transition={{ type: 'spring', stiffness: 500, damping: 15 }}
  >
    <motion.div
      className="w-2 h-2 bg-orange-500 rounded-full shadow-lg"
      animate={{ scale: [1, 1.3, 1], opacity: [1, 0.7, 1] }}
      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
    />
    <span className="px-1.5 py-0.5 text-[10px] font-bold text-white bg-orange-500 rounded-full shadow-md">!</span>
  </motion.div>
);

const SidebarBody: React.FC<PortalSidebarProps & { onNavigate: () => void }> = ({
  title, subtitle, logo: Logo, items, userName, userDetail, profileHref, onNavigate
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      {/* Header */}
      <motion.div variants={itemVariants} className="p-4 sm:p-6 border-b border-border">
        <div className="flex items-center space-x-3">
          <motion.div className="bg-gradient-hero p-2 rounded-xl shadow-lg" whileHover={{ scale: 1.05 }} transition={tween}>
            <Logo className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
          </motion.div>
          <div>
            <h2 className="font-bold text-base sm:text-lg bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              {title}
            </h2>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
      </motion.div>

      {/* Navigation */}
      <nav className="flex-1 p-3 sm:p-4 space-y-2 overflow-y-auto">
        {items.map((item) => (
          <motion.div key={item.href} variants={itemVariants}>
            <NavLink
              to={item.href}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-300 group relative overflow-hidden ${
                  isActive
                    ? 'bg-gradient-primary text-primary-foreground shadow-lg shadow-primary/30'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground hover:shadow-md'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.div
                      layoutId="portalActiveNav"
                      className="absolute inset-0 bg-gradient-primary rounded-xl"
                      initial={false}
                      transition={{ type: 'tween', duration: 0.3, ease: 'easeInOut' }}
                    />
                  )}
                  <div className="flex items-center space-x-3 relative z-10">
                    <motion.div whileHover={{ scale: 1.05 }} transition={tween}>
                      <item.icon className="h-5 w-5" />
                    </motion.div>
                    <span className="text-sm font-medium">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 relative z-10">
                    {!!item.badge && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="px-2 py-0.5 text-xs font-bold rounded-full bg-orange-500 text-white shadow-lg"
                      >
                        {item.badge}
                      </motion.span>
                    )}
                    {item.alert && <AlertMark />}
                  </div>
                </>
              )}
            </NavLink>
          </motion.div>
        ))}
      </nav>

      {/* User card and sign out */}
      <motion.div variants={itemVariants} className="p-3 sm:p-4 border-t border-border mt-auto">
        {user && (
          <motion.div
            className="flex items-center space-x-3 p-2 mb-3 rounded-xl transition-colors hover:bg-muted/50 cursor-pointer"
            whileHover={{ x: 4 }}
            transition={tween}
            onClick={() => {
              navigate(profileHref);
              onNavigate();
            }}
          >
            <div className="w-10 h-10 rounded-full bg-gradient-hero flex items-center justify-center shadow-md flex-shrink-0 overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <User className="h-5 w-5 text-white" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-xs text-muted-foreground truncate">{userDetail}</p>
            </div>
          </motion.div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-300 group"
        >
          <LogOut className="h-4 w-4 mr-2 group-hover:translate-x-[-2px] transition-transform" />
          Sign Out
        </Button>
      </motion.div>
    </>
  );
};

/** The fixed left sidebar shared by the admin, doctor and patient portals (slide-in menu on mobile) */
const PortalSidebar: React.FC<PortalSidebarProps> = (props) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const closeMenu = () => setIsMobileMenuOpen(false);

  return (
    <>
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        className="fixed top-4 left-4 z-50 md:hidden bg-card/95 backdrop-blur-sm shadow-lg border border-border"
      >
        {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Mobile overlay and slide-in menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={closeMenu}
            />
            <motion.div
              key="menu"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'tween', duration: 0.3, ease: 'easeInOut' }}
              className="fixed left-0 top-0 h-full w-64 bg-card/98 backdrop-blur-md border-r border-border z-50 flex flex-col shadow-2xl md:hidden"
            >
              <SidebarBody {...props} onNavigate={closeMenu} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop sidebar */}
      <motion.div
        initial="hidden"
        animate="visible"
        variants={containerVariants}
        className="hidden md:flex fixed left-0 top-0 h-full w-64 bg-card/95 backdrop-blur-sm border-r border-border z-40 flex-col shadow-xl"
      >
        <SidebarBody {...props} onNavigate={closeMenu} />
      </motion.div>
    </>
  );
};

export default PortalSidebar;
