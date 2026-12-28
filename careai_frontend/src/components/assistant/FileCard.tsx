import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { fileSize } from '@/components/documents/document';
import { FileText, ImageIcon, X } from '@/components/icons';
import { kindOfFile } from './chatFiles';
import type { ChatFile } from './useAssistant';

/** A file in the message box or under a question. Saved files open in a new tab. */
const FileCard: React.FC<{ file: ChatFile; onRemove?: () => void; onOpen?: () => void }> = ({ file, onRemove, onOpen }) => {
  const [preview, setPreview] = useState<string>();
  const isImage = file.mimeType.startsWith('image/');

  useEffect(() => {
    if (!file.file || !isImage) return;
    const url = URL.createObjectURL(file.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file.file, isImage]);

  const Icon = isImage ? ImageIcon : FileText;
  const Box = onOpen ? 'button' : 'div';
  return (
    <div className="relative max-w-full animate-fade-up">
      <Box
        {...(onOpen && { type: 'button' as const, onClick: onOpen, title: 'Open the file' })}
        className={cn('flex w-60 max-w-full items-center gap-3 rounded-2xl border bg-card p-2 pr-4 text-left', onOpen && 'transition-colors hover:border-cobalt-300')}
      >
        {preview ? <img src={preview} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : <span className="tile h-11 w-11 bg-aqua-100 text-aqua-700"><Icon className="h-5 w-5" /></span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{file.fileName}</span>
          <span className="block text-xs text-muted-foreground">{kindOfFile(file.mimeType)}, {fileSize(file.size)}</span>
        </span>
      </Box>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${file.fileName}`} className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border bg-card shadow-md hover:bg-muted">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export default FileCard;
