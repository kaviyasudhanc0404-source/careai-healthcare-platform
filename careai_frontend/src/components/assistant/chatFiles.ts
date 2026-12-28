import { toast } from 'sonner';
import { shrinkPhoto } from '@/lib/files';

export const MAX_FILES = 3;
const MAX_MB = 10;

/** By file ending: Windows gives Word files no type when Word is not installed */
const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain',
};
export const ACCEPT = Object.keys(TYPES).map((ending) => `.${ending}`).join(',');

export const kindOfFile = (mimeType: string) =>
  mimeType.startsWith('image/') ? 'Photo' : mimeType === 'application/pdf' ? 'PDF' : mimeType === 'text/plain' ? 'Text' : 'Word';

/** The files that can be sent, ready to upload; the person hears why another one is left out */
export async function prepareFiles(chosen: File[], already: number): Promise<File[]> {
  const good: File[] = [];
  for (const file of chosen) {
    const type = TYPES[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? Object.values(TYPES).find((known) => known === file.type);
    if (!type) toast.error(`${file.name} cannot be read`, { description: 'Send a JPG, PNG, WebP, PDF, Word (.docx) or text file.' });
    else if (!file.size) toast.error(`${file.name} is empty`);
    else if (already + good.length >= MAX_FILES) {
      toast.error(`Up to ${MAX_FILES} files at a time`);
      break;
    } else {
      const ready = await shrinkPhoto(file.type === type ? file : new File([file], file.name, { type }));
      if (ready.size > MAX_MB * 1024 * 1024) toast.error(`${file.name} is larger than ${MAX_MB} MB`);
      else good.push(ready);
    }
  }
  return good;
}
