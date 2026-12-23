import { motion } from 'framer-motion';
import { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

interface ActionCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  onClick?: () => void;
  href?: string;
  delay?: number;
}

export default function ActionCard({ title, description, icon, onClick, href, delay = 0 }: ActionCardProps) {
  const content = (
    <>
      {/* Background gradient on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl" />
      
      {/* Shimmer effect on hover */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 dark:via-primary/15 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
      
      <div className="relative z-10 p-5 bg-gradient-to-br from-primary/20 via-primary/15 to-primary/10 rounded-2xl w-fit shadow-lg border border-primary/20">
        <div className="text-primary w-7 h-7">
          {icon}
        </div>
      </div>
      <div className="relative z-10 mt-5 flex-1">
        <motion.h3 
          className="text-xl font-bold bg-gradient-to-r from-primary via-foreground to-foreground/70 bg-clip-text text-transparent mb-2 group-hover:from-primary group-hover:to-primary"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: delay + 0.1 }}
        >
          {title}
        </motion.h3>
        <motion.p 
          className="text-sm text-muted-foreground leading-relaxed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 0.2 }}
        >
          {description}
        </motion.p>
      </div>
      <div className="relative z-10 mt-5 flex items-center text-primary font-semibold text-sm group-hover:text-primary">
        <span className="group-hover:underline underline-offset-4 decoration-2">Take Action</span>
        <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
      </div>
    </>
  );

  const cardClasses =
    'relative bg-gradient-to-br from-white via-primary/5 to-white dark:from-card dark:via-card/90 dark:to-card/80 border border-border/50 rounded-2xl p-6 shadow-lg hover:shadow-2xl hover:border-primary/50 transition-all duration-300 cursor-pointer group overflow-hidden';

  if (href) {
    return (
      <motion.a
        href={href}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay }}
        whileHover={{ y: -8, scale: 1.02 }}
        className={cardClasses}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -8, scale: 1.02 }}
      onClick={onClick}
      className={cardClasses}
    >
      {content}
    </motion.div>
  );
}
