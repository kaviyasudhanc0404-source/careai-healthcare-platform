import type { RequestHandler } from 'express';
import multer from 'multer';

const TYPE_LABELS: Record<string, string> = {
  'image/jpeg': 'JPG',
  'image/jpg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word (.docx)',
  'text/plain': 'text',
  'audio/webm': 'WebM audio',
  'audio/mp4': 'MP4 audio',
  'audio/ogg': 'OGG audio',
};

/** ["JPG", "PNG", "WebP"] -> "JPG, PNG or WebP" */
function listLabels(types: string[]): string {
  const labels = [...new Set(types.map((t) => TYPE_LABELS[t] || t))];
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}` : labels[0];
}

interface UploadRules { maxMB: number; types: string[] }

/** Takes files into memory and turns multer errors into clean 400 responses */
function fileUpload({ maxMB, types }: UploadRules, maxFiles: number, pick: (upload: multer.Multer) => RequestHandler): RequestHandler {
  const upload = pick(multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMB * 1024 * 1024, files: maxFiles },
    defParamCharset: 'utf8', // file names in Tamil, Hindi...
    fileFilter: (_req, file, cb) => {
      if (types.includes(file.mimetype)) return cb(null, true);
      cb(new Error(`Only ${listLabels(types)} files are allowed`));
    },
  }));

  return (req, res, next) =>
    upload(req, res, (err: any) => {
      if (!err) return next();
      const message = err?.code === 'LIMIT_FILE_SIZE' ? `File is larger than ${maxMB} MB`
        : ['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE'].includes(err?.code) ? `No more than ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'} at a time` : err.message;
      res.status(400).json({ message });
    });
}

/** ONE file from the multipart field "file" (req.file) */
export const singleFileUpload = (rules: UploadRules) => fileUpload(rules, 1, (upload) => upload.single('file'));

/** Several files from the multipart field "files" (req.files). JSON requests pass through. */
export const manyFilesUpload = ({ maxFiles, ...rules }: UploadRules & { maxFiles: number }) => fileUpload(rules, maxFiles, (upload) => upload.array('files', maxFiles));
