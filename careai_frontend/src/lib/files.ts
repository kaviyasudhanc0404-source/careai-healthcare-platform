import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

/** Opens a private file in a new tab through a short-lived link from the server */
export async function openPrivateFile(path: string) {
  // The tab opens first so pop-up blockers allow it, then it is pointed at the link
  const tab = window.open('', '_blank');
  try {
    const { url } = await apiFetch<{ url: string }>(path);
    if (!tab) return void window.open(url, '_blank', 'noopener');
    tab.opener = null;
    tab.location.href = url;
  } catch (error) {
    tab?.close();
    toast.error('The file did not open', { description: error instanceof Error ? error.message : undefined });
  }
}

const MAX_SIDE = 2000;

/** A smaller JPEG of a large photo, so it uploads quickly. Anything that cannot be shrunk is returned as it is. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 1_000_000) return file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}
