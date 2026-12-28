import React, { ReactNode } from 'react';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import { Camera } from '@/components/icons';
import { PersonAvatar } from '@/components/kit';

/** Top of every profile page: photo with its editor, name and a few facts */
const ProfileHead: React.FC<{ name: string; line?: ReactNode; children?: ReactNode }> = ({ name, line, children }) => {
  const photo = useProfilePhoto();
  return (
    <header className="mb-5 flex animate-fade-up flex-col gap-6 aurora rounded-panel p-7 text-ink-foreground sm:flex-row sm:items-center sm:p-10">
      <div className="relative w-fit">
        <button type="button" onClick={photo.view} aria-label="Open profile photo" className="block rounded-tile"><PersonAvatar name={name} src={photo.url} className="h-28 w-28 text-4xl sm:h-32 sm:w-32" /></button>
        <button type="button" onClick={photo.choose} disabled={photo.busy} aria-label="Change profile photo" className="absolute -bottom-2 -right-2 flex h-11 w-11 items-center justify-center rounded-tile bg-spark text-spark-foreground transition-transform hover:scale-105"><Camera className="h-5 w-5" /></button>
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-4xl font-bold leading-none sm:text-5xl">{name}</h1>
        {line && <p className="mt-2.5 break-words text-ink-foreground/75">{line}</p>}
        {children}
      </div>
      {photo.dialog}
    </header>
  );
};

export default ProfileHead;
