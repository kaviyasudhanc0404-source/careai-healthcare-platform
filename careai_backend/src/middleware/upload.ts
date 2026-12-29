import type { Request, RequestHandler } from 'express';
import multer from 'multer';
import { HttpError } from '../lib/httpError.js';
import { safeInput } from './safeInput.js';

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

/** How files of each type begin: the type a browser names is only a claim */
const starts = (...options: string[]) => (data: Buffer) => options.some((start) => data.subarray(0, start.length).toString('latin1') === start);
const isMp4 = (data: Buffer) => data.subarray(4, 8).toString('latin1') === 'ftyp';
const isJpeg = starts('\xff\xd8\xff');
const BEGINS: Record<string, (data: Buffer) => boolean> = {
  'image/jpeg': isJpeg,
  'image/jpg': isJpeg,
  'image/png': starts('\x89PNG\r\n\x1a\n'),
  'image/webp': (data) => starts('RIFF')(data) && data.subarray(8, 12).toString('latin1') === 'WEBP',
  'application/pdf': (data) => data.subarray(0, 1024).includes('%PDF-'),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': starts('PK\x03\x04'),
  // Zero bytes mean a program or a picture, except in UTF-16 text, which says so in its first bytes
  'text/plain': (data) => starts('\xff\xfe', '\xfe\xff')(data) || !data.subarray(0, 4096).includes(0),
  'audio/webm': starts('\x1aE\xdf\xa3'),
  'audio/mp4': isMp4,
  'audio/ogg': starts('OggS'),
};

const filesOf = (req: Request) => [req.file ?? [], (req.files as Express.Multer.File[] | undefined) ?? []].flat();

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
    limits: { fileSize: maxMB * 1024 * 1024, files: maxFiles, fields: 20 },
    defParamCharset: 'utf8', // file names in Tamil, Hindi...
    fileFilter: (_req, file, cb) => {
      if (types.includes(file.mimetype)) return cb(null, true);
      cb(new HttpError(400, `Only ${listLabels(types)} files are allowed`));
    },
  }));

  return (req, res, next) =>
    upload(req, res, (err: any) => {
      if (err instanceof HttpError) return next(err);
      if (err) {
        return next(new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? `File is larger than ${maxMB} MB`
          : ['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE'].includes(err.code) ? `No more than ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'} at a time` : 'The files could not be received'));
      }
      const wrong = filesOf(req).find((file) => !BEGINS[file.mimetype]?.(file.buffer));
      if (wrong) return next(new HttpError(400, `${wrong.originalname.slice(0, 100)} is not a real ${TYPE_LABELS[wrong.mimetype]} file`));
      safeInput(req, res, next); // the fields that came with the files
    });
}

/** ONE file from the multipart field "file" (req.file) */
export const singleFileUpload = (rules: UploadRules) => fileUpload(rules, 1, (upload) => upload.single('file'));

/** Several files from the multipart field "files" (req.files). JSON requests pass through. */
export const manyFilesUpload = ({ maxFiles, ...rules }: UploadRules & { maxFiles: number }) => fileUpload(rules, maxFiles, (upload) => upload.array('files', maxFiles));
