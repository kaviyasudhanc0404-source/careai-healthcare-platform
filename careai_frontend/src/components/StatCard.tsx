import { motion } from 'framer-motion';
import { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  delay?: number;
}

export default function StatCard({ title, value, icon, trend, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -8, scale: 1.02 }}
      className="relative bg-gradient-to-br from-white via-primary/5 to-primary/10 dark:from-card dark:via-card/90 dark:to-card/50 border border-border/50 rounded-2xl p-6 shadow-lg hover:shadow-2xl hover:border-primary/50 transition-all duration-300 overflow-hidden group cursor-pointer"
    >
      {/* Shimmer effect on hover only */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 dark:via-primary/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
      
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-4">
          <motion.p 
            className="text-sm font-semibold text-muted-foreground uppercase tracking-wide"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.1 }}
          >
            {title}
          </motion.p>
          <motion.div
            whileHover={{ rotate: 15, scale: 1.1 }}
            transition={{ duration: 0.2 }}
            className="p-3 bg-gradient-to-br from-primary/20 via-primary/15 to-primary/10 rounded-xl shadow-lg border border-primary/20 flex items-center justify-center flex-shrink-0"
          >
            <div className="text-primary flex items-center justify-center w-5 h-5">
              {icon}
            </div>
          </motion.div>
        </div>
        
        <motion.p 
          className="text-4xl font-extrabold bg-gradient-to-br from-primary via-foreground to-foreground/70 bg-clip-text text-transparent"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", duration: 0.5, ease: "easeOut", delay: delay + 0.2 }}
        >
          {value}
        </motion.p>
        
        {trend && (
          <motion.div 
            className="flex items-center gap-1 mt-2"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: delay + 0.3 }}
          >
            <motion.span
              animate={{ y: [0, -2, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 1, type: "tween", ease: "easeInOut" }}
              className={`text-xs font-medium ${
                trend.isPositive ? 'text-success' : 'text-destructive'
              }`}
            >
              {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </motion.span>
            <span className="text-xs text-muted-foreground">vs last month</span>
          </motion.div>
        )}
      </div>
      <div className={`relative z-10 h-2 w-full bg-gradient-to-r from-muted via-muted/70 to-muted rounded-full overflow-hidden ${trend ? 'mt-5' : 'mt-6'} shadow-inner`}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          transition={{ duration: 1, delay: delay + 0.3, ease: "easeOut" }}
          className="h-full rounded-full relative overflow-hidden bg-gradient-to-r from-primary to-primary/70"
        />
      </div>
    </motion.div>
  );
}
