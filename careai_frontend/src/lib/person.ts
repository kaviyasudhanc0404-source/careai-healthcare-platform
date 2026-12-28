import { differenceInYears } from 'date-fns';

export const greeting = (name = '') => {
  const hour = new Date().getHours();
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${time}, ${name}` : time;
};

/** Whole years since a date of birth, or undefined when it is missing or invalid */
export const ageFrom = (dateOfBirth?: string | null) => {
  const born = dateOfBirth ? new Date(dateOfBirth) : null;
  return born && !Number.isNaN(born.getTime()) ? differenceInYears(new Date(), born) : undefined;
};

/** Value for <input type="date"> */
export const dateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');
