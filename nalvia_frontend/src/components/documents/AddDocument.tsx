import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useWakeMlService } from '@/hooks/useWakeMlService';
import { ApiError, apiFetch } from '@/lib/api';
import { analyzeDocument, type ExtractedMedicalData, type OCRProgress } from '@/services/ocrService';
import { ASSISTANT, NalanMark } from '@/components/brand/Logo';
import { Choice, Field } from '@/components/kit/form';
import PhotoDrop from '@/components/kit/PhotoDrop';
import Scroller from '@/components/kit/Scroller';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DOCUMENT_KINDS } from './document';
import Findings from './Findings';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_MB = 10;

const stageText = (progress: OCRProgress | null) => {
  if (progress?.status === 'recognizing text') return `Reading the text, ${Math.round(progress.progress * 100)}%`;
  return progress?.status === 'AI' ? 'Sorting what it says' : 'Reading the page';
};

/** Photo or PDF of a report, reading it, checking what was read, then saving both */
const AddDocument: React.FC<{ onClose: () => void; onSaved: () => void }> = ({ onClose, onSaved }) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [type, setType] = useState('medical_report');
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState<OCRProgress | null>(null);
  const [found, setFound] = useState<ExtractedMedicalData | null>(null);
  const [busy, setBusy] = useState<'reading' | 'saving' | null>(null);
  useWakeMlService();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const choose = (next: File) => {
    if (!TYPES.includes(next.type)) return void toast.error('Choose a JPG, PNG, WebP or PDF file');
    if (next.size > MAX_MB * 1024 * 1024) return void toast.error(`The file must be smaller than ${MAX_MB} MB`);
    setFile(next);
    setPreview(next.type.startsWith('image/') ? URL.createObjectURL(next) : null);
    setFound(null);
  };

  const read = async () => {
    if (!file) return;
    setBusy('reading');
    try {
      setFound(await analyzeDocument(file, setProgress));
    } catch (error) {
      console.error('Reading the document failed:', error);
      toast.error('The document could not be read', { description: error instanceof ApiError ? error.message : 'Try again with a sharper, flatter photo.' });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const save = async () => {
    if (!file || !found) return;
    setBusy('saving');
    try {
      // The original goes to private storage; what was read helps the assistant answer
      const body = new FormData();
      body.append('file', file);
      body.append('documentType', type);
      body.append('extractedData', JSON.stringify(found));
      body.append('fileName', file.name);
      body.append('notes', notes);
      await apiFetch('/api/medical-documents/upload', { method: 'POST', body });
      toast.success('Document saved');
      onSaved();
      onClose();
    } catch (error) {
      toast.error('Document not saved', { description: error instanceof Error ? error.message : undefined });
      setBusy(null);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogTitle>Add a document</DialogTitle>
        <DialogDescription>A PDF from the hospital, or a flat, sharp photo of one page.</DialogDescription>
        <div className="grid gap-6 md:grid-cols-2">
          <PhotoDrop
            preview={preview} chosen={file?.name} scanning={busy === 'reading'} onFile={choose} accept={TYPES.join(',')}
            title="Show the page" hint={`JPG, PNG, WebP or PDF, up to ${MAX_MB} MB`} alt="Your document" className="min-h-[20rem] md:min-h-[26rem]"
          />
          <div className="flex flex-col justify-center" aria-live="polite">
            {busy === 'reading' ? (
              <div className="py-8 text-center"><NalanMark state="thinking" className="mx-auto h-16 w-16" /><p className="shimmer-text mt-6 font-display text-2xl font-semibold tabular-nums">{stageText(progress)}</p></div>
            ) : found ? (
              <div className="animate-fade-up space-y-6">
                <Scroller down className="max-h-80"><Findings data={found} /></Scroller>
                <p className="text-sm text-muted-foreground">Compare this with the paper. Reading can go wrong.</p>
                <div className="flex flex-wrap gap-2"><Button size="lg" onClick={save} disabled={!!busy}>{busy ? 'Saving' : 'Save document'}</Button><Button size="lg" variant="ghost" onClick={read} disabled={!!busy}>Read again</Button></div>
              </div>
            ) : (
              <div className="space-y-5">
                <Field label="What is it?"><Choice value={type} onChange={setType} options={Object.entries(DOCUMENT_KINDS).map(([value, { label }]) => ({ value, label }))} /></Field>
                <Field label="Note" hint="Optional, for example who gave it to you"><Input value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} /></Field>
                <Button size="lg" className="w-full" onClick={read} disabled={!file}>Read this document</Button>
                <p className="text-sm text-muted-foreground">{ASSISTANT} uses what it reads to answer your questions. The file itself opens only for you.</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AddDocument;
