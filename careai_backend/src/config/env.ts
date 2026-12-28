import dotenv from 'dotenv';
import path from 'path';
import { BRAND } from '../lib/brand.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function parseOrigins(input: string | undefined): string[] {
  if (!input) return ['http://localhost:5173', 'http://localhost:8080', 'http://127.0.0.1:8080'];
  return input
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export const env = {
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 5086,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nalvia',
  jwtSecret: process.env.JWT_SECRET || 'change_this_secret',
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  // Nalan's chats: tried first, then groqModel, then the backup when the others are over their limits
  groqChatModel: process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b',
  groqBackupModel: process.env.GROQ_BACKUP_MODEL || 'qwen/qwen3.8-27b',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:8080', // used in email links
  // Time zone of appointment dates/times (servers like Render run in UTC)
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  mlServiceUrl: process.env.ML_SERVICE_URL || 'http://localhost:5000',
  // Shared secret sent to the ML service (X-Internal-Key) for RAG + patient document routes
  mlServiceApiKey: process.env.ML_SERVICE_API_KEY || '',
  // Brevo - transactional email (codes, notifications, visit emails)
  brevo: {
    apiKey: process.env.BREVO_API_KEY || '',
    senderEmail: process.env.BREVO_SENDER_EMAIL || '',
    senderName: process.env.BREVO_SENDER_NAME || BRAND,
  },
  // JaaS - Jitsi as a Service by 8x8 (video consultations)
  jaas: {
    appId: process.env.JAAS_APP_ID || '',
    apiKeyId: process.env.JAAS_API_KEY_ID || '',
    // Either the PEM text itself (use \n for line breaks, handy on hosting sites) or a file path
    privateKey: (process.env.JAAS_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    privateKeyPath: process.env.JAAS_PRIVATE_KEY_PATH || '',
  },
  // Backblaze B2 (S3-compatible) - patient medical report files
  b2: {
    keyId: process.env.B2_KEY_ID || '',
    applicationKey: process.env.B2_APPLICATION_KEY || '',
    bucketName: process.env.B2_BUCKET_NAME || '',
    endpoint: process.env.B2_ENDPOINT || '',
    region: process.env.B2_REGION || '',
  },
  // Cloudinary - profile photos for every role
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'nalvia',
  },
};

// Never run a deployed server with the fallback JWT secret (anyone could forge logins)
if (env.nodeEnv === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

/** Headers for every call to the ML service */
export function mlServiceHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(env.mlServiceApiKey ? { 'X-Internal-Key': env.mlServiceApiKey } : {}),
  };
}

