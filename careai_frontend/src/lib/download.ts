import { format } from 'date-fns';
import { BRAND } from '@/lib/brand';

type Cell = string | number | boolean | null | undefined;

/** Quotes a value for CSV; a leading = + - @ is escaped so spreadsheets never run it as a formula */
const cell = (value: Cell) => {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Saves rows as a CSV file that Excel opens with the right characters. The keys of the first row are the headings. */
export function downloadCsv(name: string, rows: Record<string, Cell>[]) {
  if (!rows.length) return;
  const heads = Object.keys(rows[0]);
  const lines = [heads, ...rows.map((row) => heads.map((head) => row[head]))].map((line) => line.map(cell).join(','));
  const url = URL.createObjectURL(new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${BRAND.toLowerCase()}-${name}-${format(new Date(), 'yyyy-MM-dd')}.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
