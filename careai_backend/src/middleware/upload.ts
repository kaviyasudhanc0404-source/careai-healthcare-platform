import type { RequestHandler } from 'express';
import multer from 'multer';

const TYPE_LABELS: Record<string, string> = {
  'image/jpeg': 'JPG',
  'image/jpg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
};

/** ["JPG", "PNG", "WebP"] -> "JPG, PNG or WebP" */
function listLabels(types: string[]): string {
  const labels = [...new Set(types.map((t) => TYPE_LABELS[t] || t))];
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}` : labels[0];
}

/**
 * Accepts ONE file from the multipart field "file" into memory (req.file)
 * and turns multer errors into clean 400 responses.
 */
export function singleFileUpload({ maxMB, types }: { maxMB: number; types: string[] }): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMB * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (types.includes(file.mimetype)) return cb(null, true);
      cb(new Error(`Only ${listLabels(types)} files are allowed`));
    },
  }).single('file');

  return (req, res, next) =>
    upload(req, res, (err: any) => {
      if (!err) return next();
      const message = err?.code === 'LIMIT_FILE_SIZE' ? `File is larger than ${maxMB} MB` : err.message;
      res.status(400).json({ message });
    });
}
