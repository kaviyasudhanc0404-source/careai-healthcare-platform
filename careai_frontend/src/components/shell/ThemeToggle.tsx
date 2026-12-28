import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/theme/useTheme';

const ThemeToggle: React.FC<{ className?: string }> = ({ className }) => {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <Button variant="ghost" size="icon" onClick={(e) => toggle({ x: e.clientX, y: e.clientY })} className={className} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={theme} initial={{ rotate: -60, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 60, opacity: 0 }} transition={{ duration: 0.18 }}>
          <Icon />
        </motion.span>
      </AnimatePresence>
    </Button>
  );
};

export default ThemeToggle;
