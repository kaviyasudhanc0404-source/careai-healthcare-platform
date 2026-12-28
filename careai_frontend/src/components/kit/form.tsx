import React, { ReactNode, useEffect, useId, useState } from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle, Eye, EyeOff, Plus, Star, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  /** One form control; it receives the id that the label points to */
  children: React.ReactElement;
}

/** Label, control, and one line below it (the error replaces the hint) */
export const Field: React.FC<FieldProps> = ({ label, hint, error, required, className, children }) => {
  const generated = useId();
  const id = children.props.id ?? generated;
  const note = error || hint;
  return (
    <div className={cn('min-w-0 space-y-2', className)}>
      <Label htmlFor={id} className="text-sm font-semibold">
        {label}
        {required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
      </Label>
      {React.cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? `${id}-note` : undefined,
        className: cn(children.props.className, error && 'border-destructive'),
      })}
      {note && (
        <p id={`${id}-note`} className={cn('flex items-start gap-1.5 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
          {error && <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />}
          {note}
        </p>
      )}
    </div>
  );
};

/** Password box with a show/hide button */
export const PasswordInput: React.FC<React.ComponentProps<typeof Input>> = ({ className, ...props }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-12', className)} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {visible ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );
};

/** The 6-digit code from an email */
export const CodeInput: React.FC<{ value: string; onChange: (code: string) => void; id?: string; className?: string }> = ({ value, onChange, className, ...props }) => (
  <Input
    {...props} autoFocus inputMode="numeric" autoComplete="one-time-code" value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
    className={cn('h-16 text-center font-display text-3xl font-bold tracking-[0.4em] md:text-3xl', className)}
  />
);

const RESEND_SECONDS = 45;

/** "Send again", which can be used once the last code had time to arrive */
export const ResendCode: React.FC<{ onResend: () => void; disabled?: boolean }> = ({ onResend, disabled }) => {
  const [left, setLeft] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return (
    <Button type="button" variant="ghost" size="sm" className="tabular-nums" disabled={disabled || left > 0} onClick={() => { setLeft(RESEND_SECONDS); onResend(); }}>
      {left > 0 ? `Send again in ${left} s` : 'Send the code again'}
    </Button>
  );
};

/** Five tappable stars */
export const StarInput: React.FC<{ value: number; onChange: (value: number) => void; label?: string; className?: string }> = ({
  value, onChange, label = 'Rating', className,
}) => {
  const [hover, setHover] = useState(0);
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex gap-1', className)} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          onMouseEnter={() => setHover(star)}
          onClick={() => onChange(star)}
          className="flex h-11 w-11 items-center justify-center rounded-tile transition-transform hover:scale-110 active:scale-95"
        >
          <StarShape filled={star <= (hover || value)} className="h-8 w-8" />
        </button>
      ))}
    </div>
  );
};

const StarShape: React.FC<{ filled: boolean; className?: string }> = ({ filled, className }) => (
  <Star className={cn('transition-colors', filled ? 'fill-honey-400 text-honey-500' : 'text-mist-300', className)} />
);

/** Read-only star row */
export const Stars: React.FC<{ value: number; className?: string }> = ({ value, className }) => (
  <span className={cn('inline-flex gap-0.5', className)} role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => <StarShape key={star} filled={star <= Math.round(value)} className="h-4 w-4" />)}
  </span>
);

type Option = string | { value: string; label: string };

/** Drop-down list for use inside a Field */
export const Choice: React.FC<{
  value: string; onChange: (value: string) => void; options: readonly Option[]; placeholder?: string;
  id?: string; className?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; 'aria-label'?: string;
}> = ({ value, onChange, options, placeholder = 'Choose one', ...trigger }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger {...trigger}><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent>
      {options.map((option) => {
        const { value, label } = typeof option === 'string' ? { value: option, label: option } : option;
        return <SelectItem key={value} value={value}>{label}</SelectItem>;
      })}
    </SelectContent>
  </Select>
);

/** Short list the user builds by typing and pressing Enter */
export const TagInput: React.FC<{ id?: string; className?: string; value: string[]; onChange: (value: string[]) => void; placeholder?: string }> = ({
  id, className, value, onChange, placeholder,
}) => {
  const [text, setText] = useState('');
  const add = () => {
    const next = text.trim();
    if (next && !value.some((tag) => tag.toLowerCase() === next.toLowerCase())) onChange([...value, next]);
    setText('');
  };
  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex gap-2">
        <Input
          id={id} value={text} placeholder={placeholder} onBlur={add}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add();
          }}
        />
        <Button type="button" variant="outline" size="icon" className="h-12 w-12 shrink-0" onClick={add} aria-label="Add"><Plus /></Button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((tag) => (
            <li key={tag} className="flex items-center gap-1 rounded-tile bg-cobalt-100 py-1 pl-3.5 pr-1 text-sm font-medium text-cobalt-800">
              {tag}
              <button type="button" onClick={() => onChange(value.filter((other) => other !== tag))} aria-label={`Remove ${tag}`} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-cobalt-200"><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
