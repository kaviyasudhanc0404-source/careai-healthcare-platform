import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface ProfileCardProps {
  name: string;
  role: string;
  email: string;
  avatar?: string;
  stats?: { label: string; value: string }[];
  delay?: number;
}

export default function ProfileCard({ name, role, email, avatar, stats, delay = 0 }: ProfileCardProps) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className="relative bg-gradient-to-br from-white via-primary/5 to-white dark:from-card dark:via-card/90 dark:to-card/80 border border-border/50 rounded-2xl p-6 shadow-lg hover:shadow-xl overflow-hidden group transition-shadow"
      style={{ borderLeft: '4px solid hsl(var(--primary))' }}
    >
      {/* Shimmer effect on hover */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 dark:via-primary/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
      
      <div className="flex items-start gap-4 relative z-10">
        <div className="hover:scale-105 transition-transform">
          <Avatar className="h-20 w-20 border-4 border-primary/30 shadow-lg ring-2 ring-primary/10 ring-offset-2 ring-offset-background">
            <AvatarImage src={avatar} alt={name} />
            <AvatarFallback className="bg-gradient-to-br from-primary/20 to-primary/10 text-primary font-bold text-xl">
              {initials}
            </AvatarFallback>
          </Avatar>
        </div>
        <div className="flex-1">
          <h3 className="text-xl font-bold bg-gradient-to-r from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-transparent">
            {name}
          </h3>
          <p className="text-sm text-primary font-semibold bg-primary/10 px-3 py-1 rounded-full w-fit mt-1">
            {role}
          </p>
          <p className="text-sm text-muted-foreground mt-2 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-success rounded-full animate-pulse" />
            {email}
          </p>
        </div>
      </div>

      {stats && stats.length > 0 && (
        <div className="mt-6 pt-6 border-t border-border/50 grid grid-cols-3 gap-4 relative z-10">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className="text-center p-3 rounded-xl bg-gradient-to-br from-primary/5 to-transparent hover:from-primary/10 hover:shadow-md transition-all cursor-pointer hover:-translate-y-1"
            >
              <p className="text-2xl font-extrabold bg-gradient-to-br from-primary via-foreground to-foreground/70 bg-clip-text text-transparent">
                {stat.value}
              </p>
              <p className="text-xs text-muted-foreground mt-2 font-medium">{stat.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
