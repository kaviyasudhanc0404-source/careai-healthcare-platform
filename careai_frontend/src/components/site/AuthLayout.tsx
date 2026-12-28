import React, { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ArrowRight, Check, Lock, Stethoscope, User, type IconType } from '@/components/icons';
import Lights from '@/components/brand/Lights';
import { BRAND, Logo, NalanMark } from '@/components/brand/Logo';
import { Notched, cornerClass } from '@/components/kit';
import GoogleAuthButton from '@/components/GoogleAuthButton';
import ThemeToggle from '@/components/shell/ThemeToggle';

export type AuthRole = 'patient' | 'doctor';

interface AuthLayoutProps {
  mode: keyof typeof OTHER_PAGE;
  /** Which door is open; the forgot-password page has only one */
  role?: AuthRole;
  onRole?: (role: AuthRole) => void;
  title: string;
  children: ReactNode;
}

interface Door { role?: AuthRole; name: string; icon: IconType; line: string; points: string[]; closed: string; light?: React.CSSProperties }

const DOORS: Door[] = [
  {
    role: 'patient', name: "I'm a patient", icon: User, closed: 'bg-cobalt-600 text-[#fff]',
    line: 'From “something feels wrong” to the right doctor.',
    points: ['Ask in your own words, day or night', 'Meet by video or at the clinic', 'Keep every report in one place'],
  },
  {
    role: 'doctor', name: "I'm a doctor", icon: Stethoscope, closed: 'bg-spark text-spark-foreground',
    line: 'Know the patient before the call starts.',
    points: ['Requests arrive with symptoms attached', 'You decide your days and hours', 'Chat and call summaries stay with the visit'],
    light: { '--glow-1': '200 90% 34%' } as React.CSSProperties,
  },
];

const RECOVERY: Door = {
  name: 'New password', icon: Lock, closed: '',
  line: 'Back in your account in a minute.',
  points: ['Works if you signed up with Google too', 'The code comes from Nalvia by email', 'Other devices are signed out'],
};

const OTHER_PAGE = {
  login: { ask: 'New here?', to: '/signup', label: 'Create an account' },
  signup: { ask: 'Already have an account?', to: '/login', label: 'Sign in' },
  forgot: { ask: 'Remembered it?', to: '/login', label: 'Sign in' },
};

/** Sign-in and sign-up: two doors side by side. The one you choose slides open around the form, the other becomes a capsule. */
const AuthLayout: React.FC<AuthLayoutProps> = ({ mode, role, onRole, title, children }) => (
  <main className="flex min-h-[100dvh] flex-col gap-2.5 p-2.5 sm:p-3 lg:flex-row lg:gap-3">
    {(mode === 'forgot' ? [RECOVERY] : DOORS).map((door) => {
      const open = door.role === role;
      const Icon = door.icon;
      return (
        <section
          key={door.name}
          style={door.light}
          className={cn(
            'relative min-w-0 overflow-hidden transition-[flex-grow,border-radius] duration-700 ease-smooth lg:basis-[8.5rem]',
            open ? 'aurora-stage flex-1 rounded-[2.2rem] text-ink-foreground lg:grow' : `rounded-[4rem] max-lg:order-first lg:grow-0 ${door.closed}`,
          )}
        >
          {open && <Lights />}
          {open ? (
            <div className="relative grid h-full [--glow-1:231_90%_58%] animate-in fade-in items-center gap-8 p-3 pt-6 duration-700 sm:p-8 lg:grid-cols-[1fr_minmax(24rem,29rem)] lg:gap-12 lg:p-6 lg:pl-12">
              <div className="flex h-full flex-col justify-between gap-6 px-3 lg:py-6">
                <Link to="/" aria-label={`${BRAND} home`} className="w-fit"><Logo className="text-2xl" /></Link>
                <div>
                  <NalanMark className="mb-8 h-28 w-28 max-lg:hidden xl:h-36 xl:w-36" />
                  <p className="max-w-xl font-display text-3xl font-bold leading-[1.02] tracking-[-0.04em] sm:text-5xl xl:text-6xl">{door.line}</p>
                  <ul className="mt-7 space-y-3 text-lg text-ink-foreground/85 max-lg:hidden">
                    {door.points.map((point) => <li key={point} className="flex items-center gap-3"><Check className="h-5 w-5 shrink-0 text-spark" />{point}</li>)}
                  </ul>
                </div>
              </div>

              <Notched
                wrapClassName="w-full max-lg:mx-auto max-lg:max-w-xl"
                className="bg-card p-6 text-foreground sm:p-9"
                corner={<ThemeToggle className={cn(cornerClass, 'bg-card text-foreground')} />}
              >
                <h1 className="pr-14 text-4xl font-bold">{title}</h1>
                <p className="mt-2 text-muted-foreground">
                  {OTHER_PAGE[mode].ask}{' '}
                  <Link to={OTHER_PAGE[mode].to} className="font-semibold text-primary underline-offset-4 hover:underline">{OTHER_PAGE[mode].label}</Link>
                </p>
                <div className="mt-7">{children}</div>
                {mode !== 'forgot' && role && (
                  <>
                    <div className="my-5 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</div>
                    <GoogleAuthButton role={role} mode={mode} />
                  </>
                )}
              </Notched>
            </div>
          ) : (
            <button type="button" onClick={() => onRole?.(door.role!)} className="group flex h-full w-full items-center gap-3 px-6 py-4 font-display text-lg font-semibold lg:flex-col lg:justify-between lg:px-0 lg:py-10 lg:text-3xl">
              <Icon className="h-6 w-6 lg:h-9 lg:w-9" />
              <span className="lg:rotate-180 lg:[writing-mode:vertical-rl]">{door.name}</span>
              <ArrowRight className="ml-auto h-5 w-5 transition-transform group-hover:scale-125 lg:ml-0 lg:h-7 lg:w-7" />
            </button>
          )}
        </section>
      );
    })}
  </main>
);

export default AuthLayout;
