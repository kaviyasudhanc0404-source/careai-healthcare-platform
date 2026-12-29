import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Camera, FileText, Upload } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface PhotoDropProps {
  /** Chosen photo, or null to show the drop area */
  preview: string | null;
  /** Name of the chosen file; shown when it has no picture, like a PDF */
  chosen?: string;
  /** A light beam moves over the photo */
  scanning?: boolean;
  onFile: (file: File) => void;
  accept: string;
  title: string;
  hint: string;
  alt: string;
  className?: string;
}

/** Choose, drop or take a photo or another file; then shows it, with a scan beam while it is being read */
const PhotoDrop: React.FC<PhotoDropProps> = ({ preview, chosen, scanning, onFile, accept, title, hint, alt, className }) => {
  const [dragging, setDragging] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    e.target.value = ''; // so the same photo can be chosen again
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && !scanning) onFile(file);
      }}
      className={cn('relative flex w-full flex-col items-center justify-center overflow-hidden aurora rounded-panel text-center text-ink-foreground transition-shadow', dragging && 'ring-4 ring-spark', className)}
    >
      <input ref={gallery} type="file" accept={accept} onChange={pick} className="hidden" aria-label={title} />
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={pick} className="hidden" aria-label="Take a photo" />
      {preview || chosen ? (
        <>
          {preview
            ? <img src={preview} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
            : <p className="max-w-full p-6"><FileText className="mx-auto h-16 w-16" /><span className="mt-4 block break-words font-display text-lg font-semibold">{chosen}</span></p>}
          {scanning ? (
            <div className="absolute inset-0 bg-ink/45"><span className="absolute inset-x-0 h-[3px] animate-scan bg-spark shadow-[0_0_28px_8px_hsl(var(--spark)/0.55)]" /></div>
          ) : (
            <Button variant="spark" size="sm" className="absolute bottom-4 right-4" onClick={() => gallery.current?.click()}>{preview ? <><Camera />Change photo</> : <><Upload />Change file</>}</Button>
          )}
        </>
      ) : (
        <div className="p-6">
          <Finder />
          <p className="mt-5 font-display text-2xl font-semibold">{title}</p>
          <p className="mt-1 text-sm text-ink-foreground/75">{hint}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="spark" onClick={() => gallery.current?.click()}><Upload />{accept.includes('pdf') ? 'Choose file' : 'Choose photo'}</Button>
            <Button variant="ghost" className="text-ink-foreground hover:bg-ink-foreground/10 md:hidden" onClick={() => camera.current?.click()}><Camera />Camera</Button>
          </div>
        </div>
      )}
    </div>
  );
};

/** Camera frame: four rounded corners, open between them */
const Finder: React.FC = () => (
  <svg viewBox="0 0 96 96" className="mx-auto h-24 w-24" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
    <path className="stroke-spark" d="M8 34V24A16 16 0 0 1 24 8h10M62 8h10a16 16 0 0 1 16 16v10M88 62v10a16 16 0 0 1-16 16H62M34 88H24A16 16 0 0 1 8 72V62" />
    <circle className="animate-pulse fill-ink-foreground/80" cx="48" cy="48" r="7" />
    <circle className="fill-ink-foreground/40" cx="63" cy="39" r="3.5" />
    <circle className="fill-ink-foreground/40" cx="37" cy="61" r="2.5" />
  </svg>
);

export default PhotoDrop;
