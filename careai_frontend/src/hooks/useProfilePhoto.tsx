import { useRef, useState, type ChangeEvent } from 'react';
import type { Area } from 'react-easy-crop';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { cropToBlob } from '@/lib/cropImage';
import ProfilePhotoDialog from '@/components/profile/ProfilePhotoDialog';

const MAX_MB = 5;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ENDPOINT = '/api/profile-photo';

/**
 * Profile photo of the logged-in user (admin, doctor or patient), stored in Cloudinary.
 * Changes are saved straight away and update the photo everywhere (sidebar, header...).
 *
 *   const profilePhoto = useProfilePhoto();
 *   <img src={profilePhoto.url} onClick={profilePhoto.view} />
 *   <button onClick={profilePhoto.choose}>Change photo</button>
 *   {profilePhoto.dialog}
 */
export function useProfilePhoto() {
  const { user, updateUser } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = user?.avatar || '';

  const reset = () => {
    if (source) URL.revokeObjectURL(source);
    setSource(null);
    setViewing(false);
  };

  /** Runs a save/remove request: one toast for the result, dialog closes on success */
  const run = async (request: () => Promise<{ avatar: string; message: string }>) => {
    setBusy(true);
    try {
      const { avatar, message } = await request();
      updateUser({ avatar });
      toast.success(message);
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const choose = () => inputRef.current?.click();
  const view = () => (url ? setViewing(true) : choose());
  const close = () => !busy && reset();

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error('Please choose a JPG, PNG or WebP image');
    if (file.size > MAX_MB * 1024 * 1024) return void toast.error(`Image must be smaller than ${MAX_MB} MB`);
    if (source) URL.revokeObjectURL(source);
    setSource(URL.createObjectURL(file));
  };

  const save = (area: Area) => {
    if (!source) return;
    run(async () => {
      const body = new FormData();
      body.append('file', await cropToBlob(source, area), 'profile-photo.jpg');
      return apiFetch(ENDPOINT, { method: 'PUT', body });
    });
  };

  const remove = () => run(() => apiFetch(ENDPOINT, { method: 'DELETE' }));

  const dialog = (
    <>
      <input ref={inputRef} type="file" accept={TYPES.join(',')} onChange={onFile} className="hidden" />
      <ProfilePhotoDialog
        open={viewing || Boolean(source)}
        photo={url}
        source={source}
        busy={busy}
        onSave={save}
        onChange={choose}
        onRemove={remove}
        onClose={close}
      />
    </>
  );

  return { url, busy, choose, view, remove, dialog };
}
