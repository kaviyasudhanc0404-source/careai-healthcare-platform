import React, { useState } from 'react';
import { format } from 'date-fns';
import { useLoad } from '@/hooks/useLoad';
import { openPrivateFile } from '@/lib/files';
import { cn } from '@/lib/utils';
import { send } from '@/lib/send';
import { ASSISTANT, BrandLoader } from '@/components/brand/Logo';
import AddDocument from '@/components/documents/AddDocument';
import { DOCUMENT_KINDS, fileSize, findingsOf, kindOf, type MedicalDocument } from '@/components/documents/document';
import Findings from '@/components/documents/Findings';
import { ExternalLink, FileText, Plus, Trash2 } from '@/components/icons';
import { EmptyState, IconTile, PageHeader, SearchField } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Choice } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

const ORDER: Record<string, { label: string; by: (a: MedicalDocument, b: MedicalDocument) => number }> = {
  newest: { label: 'Newest first', by: (a, b) => +new Date(b.uploadDate) - +new Date(a.uploadDate) },
  oldest: { label: 'Oldest first', by: (a, b) => +new Date(a.uploadDate) - +new Date(b.uploadDate) },
  name: { label: 'By name', by: (a, b) => a.fileName.localeCompare(b.fileName) },
};

const MedicalDocuments: React.FC = () => {
  const { data, reload, failed } = useLoad<{ documents: MedicalDocument[] }>('/api/medical-documents/list');
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [order, setOrder] = useState('newest');
  const [open, setOpen] = useState<MedicalDocument | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const documents = data?.documents ?? [];
  const kinds = Object.entries(DOCUMENT_KINDS).filter(([value]) => documents.some(({ documentType }) => documentType === value));
  const shown = documents
    .filter((item) => (kind === 'all' || item.documentType === kind) &&
      [item.fileName, kindOf(item.documentType).label, item.notes, ...findingsOf(item.extractedData).flatMap(({ items }) => items)].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort(ORDER[order].by);

  const remove = async (item: MedicalDocument) => {
    if (!(await confirmAction({ title: `Delete "${item.fileName}"?`, text: `The file, everything read from it and ${ASSISTANT}'s answers that used it are deleted for good. This cannot be undone.`, action: 'Delete document' }))) return;
    setDeleting(item._id);
    if (await send('DELETE', `/api/medical-documents/${item._id}`, 'Document deleted')) {
      setOpen(null);
      await reload();
    }
    setDeleting(null);
  };

  return (
    <>
      <PageHeader title="Documents" description="Reports, prescriptions and results in one private place." actions={<Button onClick={() => setAdding(true)}><Plus />Add document</Button>} />
      {!data && !failed ? <BrandLoader label="Loading documents" /> : !documents.length ? (
        <EmptyState icon={FileText} title="No documents yet" text="Add a photo or PDF of a report, and its medicines, results and allergies are read out for you." action={<Button onClick={() => setAdding(true)}>Add your first</Button>} />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <SearchField value={search} onChange={setSearch} placeholder="Search names, medicines, results" className="min-w-0 flex-1 basis-64" />
            <Choice value={kind} onChange={setKind} aria-label="Kind of document" className="flex-1 sm:w-48 sm:flex-none" options={[{ value: 'all', label: 'Every kind' }, ...kinds.map(([value, { label }]) => ({ value, label }))]} />
            <Choice value={order} onChange={setOrder} aria-label="Order" className="flex-1 sm:w-44 sm:flex-none" options={Object.entries(ORDER).map(([value, { label }]) => ({ value, label }))} />
          </div>
          {!shown.length && <EmptyState icon={FileText} title="Nothing matches" />}
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((item) => {
              const { label, icon, tone } = kindOf(item.documentType);
              const findings = findingsOf(item.extractedData);
              return (
                <li key={item._id} className={cn('relative animate-fade-up transition duration-300 hover:-translate-y-1', deleting === item._id && 'pointer-events-none opacity-50')}>
                  <button type="button" onClick={() => setOpen(item)} className="flex h-full w-full flex-col rounded-panel border bg-card p-5 text-left transition duration-300 hover:border-cobalt-300 hover:shadow-lg">
                    <IconTile icon={icon} tone={tone} size="lg" />
                    <span className="mt-6 block w-full truncate font-display text-lg font-semibold" title={item.fileName}>{item.fileName}</span>
                    <span className="text-sm text-muted-foreground">{[label, format(new Date(item.uploadDate), 'd MMM yyyy'), item.fileSize && fileSize(item.fileSize)].filter(Boolean).join(', ')}</span>
                    <span className="mt-4 block w-full truncate border-t pt-3 text-sm">{findings.map(({ label, items }) => `${items.length} ${(items.length === 1 ? { Diagnoses: 'diagnosis', Medicines: 'medicine', Results: 'result', Allergies: 'allergy' }[label] : label)?.toLowerCase()}`).join(', ') || <span className="text-muted-foreground">Nothing read from it</span>}</span>
                  </button>
                  <Button variant="ghost" size="icon" onClick={() => remove(item)} disabled={deleting === item._id} aria-label={`Delete ${item.fileName}`} title="Delete" className="absolute right-3 top-3 text-muted-foreground hover:bg-ruby-100 hover:text-destructive"><Trash2 /></Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {adding && <AddDocument onClose={() => setAdding(false)} onSaved={reload} />}
      {open && (
        <Sheet open onOpenChange={(next) => !next && setOpen(null)} title={kindOf(open.documentType).label} className="max-w-lg">
          <div className="space-y-6 p-5">
            <div><h2 className="break-words text-2xl font-bold">{open.fileName}</h2><p className="mt-1 text-muted-foreground">Added {format(new Date(open.uploadDate), 'd MMMM yyyy')}</p></div>
            {open.notes && <p className="rounded-tile bg-muted p-4">{open.notes}</p>}
            <Findings data={open.extractedData} />
            <div className="flex flex-wrap gap-2 border-t pt-5">
              {open.hasFile && <Button onClick={() => openPrivateFile(`/api/medical-documents/${open._id}/file`)}><ExternalLink />Open the file</Button>}
              <Button variant="ghost" className="text-destructive" disabled={!!deleting} onClick={() => remove(open)}><Trash2 />Delete</Button>
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
};

export default MedicalDocuments;
