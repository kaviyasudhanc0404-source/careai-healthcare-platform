import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectToDatabase } from './lib/db.js';
import { HttpError } from './lib/httpError.js';
import { tooMany, visitorIp } from './lib/rateLimit.js';
import { notFound, onError } from './middleware/errors.js';
import { safeInput } from './middleware/safeInput.js';
import { checkB2Connection } from './lib/b2Storage.js';
import { checkCloudinaryConnection } from './lib/cloudinary.js';
import { isEmailConfigured } from './lib/brevoMail.js';
import { checkJaas } from './services/jitsiService.js';
import { initializeScheduler } from './services/scheduler.js';
import { purgeClearedNotifications } from './services/notificationService.js';
import authRouter from './routes/auth.js';
import accountRouter from './routes/account.js';
import doctorsRouter from './routes/doctors.js';
import appointmentsRouter from './routes/appointments.js';
import adminRouter from './routes/admin.js';
import adminAppointmentsRouter from './routes/adminAppointments.js';
import notificationsRouter from './routes/notifications.js';
import messagesRouter from './routes/messages.js';
import ratingsRouter from './routes/ratings.js';
import platformReviewsRouter from './routes/platformReviews.js';
import ragRouter from './routes/rag.js';
import doctorRagRouter from './routes/doctorRag.js';
import videoConsultationRouter from './routes/videoConsultation.js';
import medicalDocumentsRouter from './routes/medicalDocuments.js';
import siteRouter from './routes/site.js';
import profilePhotoRouter from './routes/profilePhoto.js';
import { startVideoConsultationReminderJob } from './jobs/videoConsultationReminders.js';

const app = express();
app.set('trust proxy', env.proxyHops);

app.use(helmet());
app.use(cors({
  // Only our own website; while developing also any port of this computer
  origin: [...env.corsOrigins, ...(env.isDevelopment ? [/^http:\/\/(localhost|127\.0\.0\.1):\d+$/] : [])],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));

// Called all day by the host and by the monitor that keeps the server awake, so it stays out of the log
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});
app.use(morgan(env.isDevelopment ? 'dev' : 'tiny'));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // health data never stays in a browser or proxy
  next(tooMany(`all:${visitorIp(req)}`, 1500, 5) ? new HttpError(429, 'Too many requests. Please wait a few minutes.') : undefined);
});
app.use(express.json({ limit: '1mb' })); // files come as multipart, see middleware/upload.ts
app.use(safeInput);

app.use('/api/auth', authRouter);
app.use('/api/account', accountRouter);
app.use('/api/doctors', doctorsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/admin/appointments', adminAppointmentsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/ratings', ratingsRouter);
app.use('/api/platform-reviews', platformReviewsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/rag', ragRouter);
app.use('/api/doctor-rag', doctorRagRouter);
app.use('/api/video-consultation', videoConsultationRouter);
app.use('/api/medical-documents', medicalDocumentsRouter);
app.use('/api/site', siteRouter);
app.use('/api/profile-photo', profilePhotoRouter);

app.use(notFound);
app.use(onError);

/** Longer than the proxy in front keeps a connection open; otherwise it now and then uses one we just closed, and answers 502 */
const KEEP_ALIVE_MS = 120_000;

/** Requests are taken only once the database answers. A start that fails ends the process, so the host reports it and tries again. */
async function start() {
  await connectToDatabase(env.mongoUri);
  console.log('Connected to MongoDB');

  const server = app.listen(env.port, () => console.log(`API listening on port ${env.port}`));
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  server.headersTimeout = KEEP_ALIVE_MS + 1_000;
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `❌ Port ${env.port} is already in use. Run scripts\\stop-services.ps1 first.` : error);
    process.exit(1);
  });
  // The host stops the old server after a deploy and before it sleeps: finish what is being answered first
  process.once('SIGTERM', () => server.close(() => process.exit(0)));

  initializeScheduler();
  startVideoConsultationReminderJob();
  purgeClearedNotifications(); // cleared before deletes became permanent

  checkB2Connection();
  checkCloudinaryConnection();
  checkJaas();
  console.log(isEmailConfigured() ? '✅ Brevo email configured' : '⚠️ Brevo not configured - set BREVO_API_KEY and BREVO_SENDER_EMAIL to send emails');
}

start().catch((error) => {
  console.error('❌ The server could not start:', error.message);
  process.exit(1);
});
