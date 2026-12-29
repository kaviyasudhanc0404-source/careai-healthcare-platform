import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectToDatabase } from './lib/db.js';
import { HttpError } from './lib/httpError.js';
import { tooMany } from './lib/rateLimit.js';
import { notFound, onError } from './middleware/errors.js';
import { safeInput } from './middleware/safeInput.js';
import { checkB2Connection } from './lib/b2Storage.js';
import { checkCloudinaryConnection } from './lib/cloudinary.js';
import { isEmailConfigured } from './lib/brevoMail.js';
import { isJaasConfigured } from './services/jitsiService.js';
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
app.set('trust proxy', env.proxyHops); // req.ip is then the visitor, which the request limits rely on

app.use(helmet());
app.use(cors({
  // Only our own website; while developing also any port of this computer
  origin: [...env.corsOrigins, ...(env.isDevelopment ? [/^http:\/\/(localhost|127\.0\.0\.1):\d+$/] : [])],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store'); // health data never stays in a browser or proxy
  next(tooMany(`all:${req.ip}`, 1500, 5) ? new HttpError(429, 'Too many requests. Please wait a few minutes.') : undefined);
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

const start = async () => {
  // Use fixed port from env - no dynamic switching
  const port = env.port;
  
  const server = app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`API listening on http://localhost:${port}`);
  });
  
  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      // eslint-disable-next-line no-console
      console.error(`❌ Port ${port} is already in use!`);
      console.error(`💡 Run 'scripts\\stop-services.ps1' first, then restart.`);
    } else {
      // eslint-disable-next-line no-console
      console.error('Server failed to start:', error);
    }
    process.exit(1);
  });
  
  try {
    await connectToDatabase(env.mongoUri);
    // eslint-disable-next-line no-console
    console.log('Connected to MongoDB');
    
    // Initialize scheduled jobs after database connection
    initializeScheduler();

    // Notifications users cleared before deletes became permanent
    purgeClearedNotifications();
    
    // Start video consultation reminder job
    startVideoConsultationReminderJob();

    // Check Backblaze B2 (medical report file storage)
    checkB2Connection();

    // Check Cloudinary (profile photos)
    checkCloudinaryConnection();

    // Check JaaS (video consultations)
    console.log(isJaasConfigured()
      ? '✅ JaaS video consultations configured'
      : '⚠️ JaaS not configured - set JAAS_* values in .env to enable video consultations');

    // Check Brevo (all outgoing emails)
    console.log(isEmailConfigured()
      ? '✅ Brevo email configured'
      : '⚠️ Brevo not configured - set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env to send emails');
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('MongoDB connection failed:', (err as Error).message);
  }
};

start();
