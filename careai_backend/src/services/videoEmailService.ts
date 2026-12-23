import { sendEmail } from '../lib/brevoMail.js';

/** All video consultation emails go out with the same sender name */
const sendVideoEmail = async (to: string, subject: string, html: string): Promise<boolean> =>
  (await sendEmail({ to, subject, html, fromName: 'Care AI' })).sent;

interface VideoReminderOptions {
  to: string;
  recipientName: string;
  doctorName: string;
  patientName: string;
  date: string;
  time: string;
  minutesBefore: number;
  joinLink: string;
}

interface VideoEndedOptions {
  to: string;
  recipientName: string;
  doctorName: string;
  patientName: string;
  date: string;
  time: string;
  duration: number;
  status: 'completed' | 'cancelled';
}

/**
 * Send video consultation reminder email
 */
export const sendVideoConsultationReminder = async (options: VideoReminderOptions): Promise<boolean> => {
  const { to, recipientName, doctorName, patientName, date, time, minutesBefore, joinLink } = options;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 20px; text-align: center; color: white; }
        .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
        .content { padding: 30px 20px; }
        .reminder-badge { display: inline-block; background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 20px; margin: 20px 0; border-radius: 8px; width: 100%; box-sizing: border-box; }
        .info-box { background: #F0F9FF; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E0F2FE; }
        .info-row:last-child { border-bottom: none; }
        .info-label { color: #64748B; font-size: 14px; }
        .info-value { color: #1E293B; font-weight: 600; }
        .join-button { display: inline-block; background: linear-gradient(135deg, #10B981 0%, #059669 100%); color: white; padding: 16px 40px; margin: 20px 0; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; }
        .footer { background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; }
        .timer-icon { font-size: 48px; margin-bottom: 10px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎥 Video Consultation Reminder</h1>
        </div>
        <div class="content">
          <p>Hello ${recipientName},</p>
          
          <div class="reminder-badge">
            <div class="timer-icon">⏰</div>
            <h2 style="margin: 0; color: #92400E;">Starting in ${minutesBefore} minutes!</h2>
            <p style="margin: 10px 0 0 0; color: #B45309;">Your video consultation is about to begin. Please prepare and join on time.</p>
          </div>
          
          <div class="info-box">
            <div class="info-row">
              <span class="info-label">Doctor</span>
              <span class="info-value">Dr. ${doctorName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Patient</span>
              <span class="info-value">${patientName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Date</span>
              <span class="info-value">${date}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Time</span>
              <span class="info-value">${time}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Duration</span>
              <span class="info-value">15 minutes</span>
            </div>
          </div>
          
          <div style="text-align: center;">
            <a href="${joinLink}" class="join-button">🎥 Join Video Consultation</a>
          </div>
          
          <div style="background: #FEF2F2; border-radius: 8px; padding: 15px; margin-top: 20px;">
            <p style="margin: 0; color: #991B1B; font-size: 14px;">
              <strong>⚠️ Important:</strong> Please ensure you have a stable internet connection and a quiet environment. The consultation will automatically end after 15 minutes.
            </p>
          </div>
        </div>
        <div class="footer">
          <p>Care AI - Your Health, Our Priority</p>
          <p style="font-size: 12px; color: #9ca3af;">This is an automated reminder. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendVideoEmail(to, `⏰ Video Consultation in ${minutesBefore} minutes - Care AI`, htmlContent);
};

/**
 * Send video consultation ended notification
 */
export const sendVideoConsultationEnded = async (options: VideoEndedOptions): Promise<boolean> => {
  const { to, recipientName, doctorName, patientName, date, time, duration, status } = options;

  const statusConfig = {
    completed: {
      icon: '✅',
      title: 'Consultation Completed',
      color: '#10B981',
      bgColor: '#F0FDF4',
      message: 'Your video consultation has been successfully completed.'
    },
    cancelled: {
      icon: '❌',
      title: 'Consultation Cancelled',
      color: '#EF4444',
      bgColor: '#FEF2F2',
      message: 'Unfortunately, your video consultation was cancelled or ended early.'
    }
  };

  const config = statusConfig[status];

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 20px; text-align: center; color: white; }
        .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
        .content { padding: 30px 20px; }
        .status-badge { background: ${config.bgColor}; border-left: 4px solid ${config.color}; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .info-box { background: #F8FAFC; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E2E8F0; }
        .info-row:last-child { border-bottom: none; }
        .info-label { color: #64748B; font-size: 14px; }
        .info-value { color: #1E293B; font-weight: 600; }
        .footer { background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 14px; border-top: 1px solid #e5e7eb; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎥 Video Consultation Summary</h1>
        </div>
        <div class="content">
          <p>Hello ${recipientName},</p>
          
          <div class="status-badge">
            <h2 style="margin: 0; color: ${config.color};">${config.icon} ${config.title}</h2>
            <p style="margin: 10px 0 0 0; color: #64748B;">${config.message}</p>
          </div>
          
          <div class="info-box">
            <h3 style="margin: 0 0 15px 0; color: #1E293B;">Session Details</h3>
            <div class="info-row">
              <span class="info-label">Doctor</span>
              <span class="info-value">Dr. ${doctorName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Patient</span>
              <span class="info-value">${patientName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Date</span>
              <span class="info-value">${date}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Scheduled Time</span>
              <span class="info-value">${time}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Duration</span>
              <span class="info-value">${duration} minutes</span>
            </div>
            <div class="info-row">
              <span class="info-label">Status</span>
              <span class="info-value" style="color: ${config.color};">${status.charAt(0).toUpperCase() + status.slice(1)}</span>
            </div>
          </div>
          
          ${status === 'completed' ? `
          <div style="background: #F0F9FF; border-radius: 8px; padding: 15px; margin-top: 20px;">
            <p style="margin: 0; color: #0369A1; font-size: 14px;">
              <strong>📝 Note:</strong> Please follow up with your doctor if you have any questions about your consultation. You can view your consultation history in your dashboard.
            </p>
          </div>
          ` : ''}
        </div>
        <div class="footer">
          <p>Care AI - Your Health, Our Priority</p>
          <p style="font-size: 12px; color: #9ca3af;">This is an automated notification. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendVideoEmail(to, `${config.icon} Video Consultation ${config.title} - Care AI`, htmlContent);
};

/**
 * Send video consultation booking confirmation
 */
export const sendVideoBookingConfirmation = async (options: {
  to: string;
  recipientName: string;
  doctorName: string;
  date: string;
  time: string;
}): Promise<boolean> => {
  const { to, recipientName, doctorName, date, time } = options;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 20px; text-align: center; color: white; }
        .content { padding: 30px 20px; }
        .success-badge { background: #F0FDF4; border-left: 4px solid #10B981; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .info-box { background: #F8FAFC; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E2E8F0; }
        .info-row:last-child { border-bottom: none; }
        .footer { background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎥 Video Consultation Booked</h1>
        </div>
        <div class="content">
          <p>Hello ${recipientName},</p>
          
          <div class="success-badge">
            <h2 style="margin: 0; color: #059669;">✅ Booking Confirmed!</h2>
            <p style="margin: 10px 0 0 0; color: #64748B;">Your video consultation has been successfully scheduled.</p>
          </div>
          
          <div class="info-box">
            <div class="info-row">
              <span style="color: #64748B;">Doctor</span>
              <span style="font-weight: 600;">Dr. ${doctorName}</span>
            </div>
            <div class="info-row">
              <span style="color: #64748B;">Date</span>
              <span style="font-weight: 600;">${date}</span>
            </div>
            <div class="info-row">
              <span style="color: #64748B;">Time</span>
              <span style="font-weight: 600;">${time}</span>
            </div>
            <div class="info-row">
              <span style="color: #64748B;">Duration</span>
              <span style="font-weight: 600;">15 minutes</span>
            </div>
            <div class="info-row">
              <span style="color: #64748B;">Type</span>
              <span style="font-weight: 600;">Video Consultation</span>
            </div>
          </div>
          
          <div style="background: #FEF3C7; border-radius: 8px; padding: 15px;">
            <p style="margin: 0; color: #92400E; font-size: 14px;">
              <strong>⏰ Reminders:</strong> You will receive reminders 10 minutes and 5 minutes before your consultation. Please ensure you have a stable internet connection.
            </p>
          </div>
        </div>
        <div class="footer">
          <p>Care AI - Your Health, Our Priority</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendVideoEmail(to, `✅ Video Consultation Booked - ${date} at ${time}`, htmlContent);
};
