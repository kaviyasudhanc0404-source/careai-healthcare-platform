import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

/** Settings set by the admin (Admin -> Settings) that public pages need */
export interface PublicSettings {
  supportEmail: string;
  supportPhone: string;
  allowUserRegistration: boolean;
  allowDoctorRegistration: boolean;
  enableAppointmentRating: boolean;
  enablePlatformReviews: boolean;
  passwordRules: {
    minLength: number;
    requireUppercase: boolean;
    requireNumbers: boolean;
    requireSymbols: boolean;
  };
}

// One request per page load, shared by every component that asks
let request: Promise<PublicSettings | null> | null = null;

function loadPublicSettings() {
  request ??= apiFetch<PublicSettings>('/api/site/settings').catch(() => {
    request = null; // try again next time
    return null;
  });
  return request;
}

/** Public settings, or null while loading (features stay on until the answer arrives) */
export function usePublicSettings() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  useEffect(() => {
    let active = true;
    loadPublicSettings().then((s) => active && setSettings(s));
    return () => {
      active = false;
    };
  }, []);
  return settings;
}

/** "at least 8 characters, an uppercase letter, a number" */
export function describePasswordRules(rules: PublicSettings['passwordRules']) {
  return [
    `at least ${rules.minLength} characters`,
    rules.requireUppercase && 'an uppercase letter',
    rules.requireNumbers && 'a number',
    rules.requireSymbols && 'a symbol',
  ].filter(Boolean).join(', ');
}

/** Call after the admin saves settings so the next page load reads the new values */
export function clearPublicSettingsCache() {
  request = null;
}
