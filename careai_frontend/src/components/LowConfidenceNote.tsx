import { Info } from 'lucide-react';

/** Shown when the skin model is not confident about a photo, or could not analyze it */
const LowConfidenceNote = ({ note }: { note?: string | null }) =>
  note ? (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-900/20">
      <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
      <p className="text-sm text-amber-900 dark:text-amber-100">{note}</p>
    </div>
  ) : null;

export default LowConfidenceNote;
