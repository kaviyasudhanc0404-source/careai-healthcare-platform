import React from 'react';
import { cn } from '@/lib/utils';
import type { ExtractedMedicalData } from '@/services/ocrService';
import { toneClass } from '@/components/kit';
import { findingsOf } from './document';

/** Diagnoses, medicines, results and allergies read from a document */
const Findings: React.FC<{ data?: Partial<ExtractedMedicalData> }> = ({ data }) => {
  const groups = findingsOf(data);
  if (!groups.length) return <p className="text-muted-foreground">No diagnoses, medicines, results or allergies could be read from this document.</p>;
  return (
    <dl className="space-y-5">
      {groups.map(({ label, items, warn }) => (
        <div key={label}>
          <dt className="mb-2 font-semibold">{label}</dt>
          <dd className="flex flex-wrap gap-2">{items.map((item, index) => <span key={index} className={cn('rounded-tile px-3 py-1.5 text-sm', toneClass[warn ? 'bad' : 'brand'])}>{item}</span>)}</dd>
        </div>
      ))}
    </dl>
  );
};

export default Findings;
