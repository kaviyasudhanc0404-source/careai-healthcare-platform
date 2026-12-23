import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Video consultation constants
export const VIDEO_CONSULTATION_DURATION = 15; // 15 minutes
const VIDEO_SLOT_GAP = 10; // 10 minutes gap after each video slot
const VIDEO_TOTAL_BLOCK = VIDEO_CONSULTATION_DURATION + VIDEO_SLOT_GAP; // 25 minutes total block

// JaaS (Jitsi as a Service by 8x8). The public meet.jit.si no longer allows embedding.
const JAAS_DOMAIN = '8x8.vc';
const JAAS_TOKEN_TTL_SECONDS = 2 * 60 * 60; // token valid for 2 hours

// Jitsi Meet UI configuration (sent to the browser)
const JITSI_UI_CONFIG = {
  configOverwrite: {
    startWithAudioMuted: false,
    startWithVideoMuted: false,
    disableDeepLinking: true,
    prejoinConfig: { enabled: false },
    enableClosePage: true,
    disableInviteFunctions: true,
    enableWelcomePage: false,
    enableLobby: false,
    requireDisplayName: true,
    defaultLanguage: 'en',
    resolution: 720,
    constraints: {
      video: {
        height: {
          ideal: 720,
          max: 720,
          min: 180
        }
      }
    },
    enableNoisyMicDetection: true,
    enableNoAudioDetection: true,
    notifications: ['lobby.knockingParticipant', 'notify.disconnected'],
    disableRemoteMute: true,
    remoteVideoMenu: {
      disableKick: true,
      disableGrantModerator: true
    },
    p2p: {
      enabled: true,
      stunServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    },
    analytics: {
      disabled: true
    },
    hideConferenceSubject: true,
    hideConferenceTimer: false,
    enableCalendarIntegration: false,
    toolbarButtons: [
      'microphone',
      'camera',
      'desktop',
      'fullscreen',
      'hangup',
      'chat',
      'settings',
      'tileview'
    ]
  },
  interfaceConfigOverwrite: {
    DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
    SHOW_JITSI_WATERMARK: false,
    SHOW_WATERMARK_FOR_GUESTS: false,
    SHOW_BRAND_WATERMARK: false,
    BRAND_WATERMARK_LINK: '',
    SHOW_POWERED_BY: false,
    SHOW_PROMOTIONAL_CLOSE_PAGE: false,
    MOBILE_APP_PROMO: false,
    TOOLBAR_ALWAYS_VISIBLE: true,
    INITIAL_TOOLBAR_TIMEOUT: 20000,
    TOOLBAR_TIMEOUT: 4000,
    filmStripOnly: false,
    VERTICAL_FILMSTRIP: true,
    CLOSE_PAGE_GUEST_HINT: false,
    DISABLE_TRANSCRIPTION_SUBTITLES: true,
    DISABLE_RINGING: false,
    AUDIO_LEVEL_PRIMARY_COLOR: 'rgba(255,255,255,0.4)',
    AUDIO_LEVEL_SECONDARY_COLOR: 'rgba(255,255,255,0.2)'
  }
};

/**
 * Generate a unique Jitsi room ID for an appointment
 */
export function generateJitsiRoomId(appointmentId: string): string {
  const uniqueId = uuidv4().replace(/-/g, '').substring(0, 8);
  const timestamp = Date.now().toString(36);
  return `careai-${appointmentId}-${uniqueId}-${timestamp}`;
}

/**
 * Generate a secure room name for Jitsi
 */
export function generateJitsiRoomName(doctorName: string, patientName: string): string {
  const sanitize = (name: string) => name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 10);
  const randomSuffix = crypto.randomBytes(3).toString('hex');
  return `CareAI_${sanitize(doctorName)}_${sanitize(patientName)}_${randomSuffix}`;
}

export function isJaasConfigured(): boolean {
  const { appId, apiKeyId, privateKey, privateKeyPath } = env.jaas;
  return Boolean(appId && apiKeyId && (privateKey || privateKeyPath));
}

let cachedPrivateKey: string | null = null;

function getJaasPrivateKey(): string {
  if (!cachedPrivateKey) {
    cachedPrivateKey = env.jaas.privateKey || fs.readFileSync(env.jaas.privateKeyPath, 'utf8');
  }
  return cachedPrivateKey;
}

/** JaaS rooms live under the app: "<AppID>/<room>" (lower-case so the token always matches) */
function toJaasRoom(roomName: string): string {
  return roomName.toLowerCase();
}

/** Settings the browser needs to load and open the JaaS meeting */
export function getJitsiClientConfig() {
  return {
    domain: JAAS_DOMAIN,
    scriptUrl: `https://${JAAS_DOMAIN}/${env.jaas.appId}/external_api.js`,
    ...JITSI_UI_CONFIG,
  };
}

/**
 * Everything one participant needs to join: full room name + signed JaaS token.
 * The doctor joins as moderator; the token only works for this one room.
 */
export function createJitsiJoinDetails(
  roomName: string,
  user: { id: string; name: string; email?: string },
  isModerator: boolean,
) {
  if (!isJaasConfigured()) {
    throw new Error('Video consultations are not configured (set JAAS_* values in .env)');
  }

  const room = toJaasRoom(roomName);
  const now = Math.floor(Date.now() / 1000);
  const keyId = env.jaas.apiKeyId.includes('/')
    ? env.jaas.apiKeyId
    : `${env.jaas.appId}/${env.jaas.apiKeyId}`;

  const token = jwt.sign(
    {
      aud: 'jitsi',
      iss: 'chat',
      sub: env.jaas.appId,
      room,
      nbf: now - 10,
      exp: now + JAAS_TOKEN_TTL_SECONDS,
      context: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email || '',
          avatar: '',
          moderator: isModerator ? 'true' : 'false',
        },
        features: {
          livestreaming: false,
          recording: false,
          transcription: false,
          'outbound-call': false,
        },
        room: { regex: false },
      },
    },
    getJaasPrivateKey(),
    { algorithm: 'RS256', header: { alg: 'RS256', typ: 'JWT', kid: keyId } },
  );

  return { roomName: `${env.jaas.appId}/${room}`, jwt: token };
}

/**
 * Calculate available video slots for a given day
 * Respects 15-minute duration and 10-minute gaps
 */
export function calculateVideoSlots(
  startTime: string, // Format: "HH:MM"
  endTime: string,   // Format: "HH:MM"
  existingBookings: Array<{ time: string; consultationType: string }>
): string[] {
  const slots: string[] = [];
  
  const [startHour, startMinute] = startTime.split(':').map(Number);
  const [endHour, endMinute] = endTime.split(':').map(Number);
  
  let currentMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;
  
  // Video slots should end at least 15 minutes before availability ends
  const effectiveEnd = endMinutes - VIDEO_CONSULTATION_DURATION;
  
  while (currentMinutes <= effectiveEnd) {
    const hours = Math.floor(currentMinutes / 60);
    const minutes = currentMinutes % 60;
    const timeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    
    // Check if this slot conflicts with any existing booking
    const isConflicting = existingBookings.some(booking => {
      const [bookingHour, bookingMinute] = booking.time.split(':').map(Number);
      const bookingStart = bookingHour * 60 + bookingMinute;
      
      if (booking.consultationType === 'video') {
        // Video booking blocks 25 minutes (15 + 10 gap)
        const bookingEnd = bookingStart + VIDEO_TOTAL_BLOCK;
        // Check if current slot overlaps with booking block
        return currentMinutes >= bookingStart && currentMinutes < bookingEnd;
      } else {
        // In-person booking - assume 30 minutes default
        const bookingEnd = bookingStart + 30;
        // Video slot needs clear 25-minute window
        const slotEnd = currentMinutes + VIDEO_TOTAL_BLOCK;
        return !(slotEnd <= bookingStart || currentMinutes >= bookingEnd);
      }
    });
    
    if (!isConflicting) {
      slots.push(timeStr);
    }
    
    // Move to next potential slot (15-minute intervals)
    currentMinutes += 15;
  }
  
  return slots;
}

/**
 * Calculate available in-person slots for a given day
 * Must not conflict with video slots (15 + 10 gap)
 */
export function calculateInPersonSlots(
  startTime: string,
  endTime: string,
  existingBookings: Array<{ time: string; consultationType: string }>
): string[] {
  const slots: string[] = [];
  
  const [startHour, startMinute] = startTime.split(':').map(Number);
  const [endHour, endMinute] = endTime.split(':').map(Number);
  
  let currentMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;
  
  // In-person slots should end at least 30 minutes before availability ends (assuming 30-min appointments)
  const effectiveEnd = endMinutes - 30;
  
  while (currentMinutes <= effectiveEnd) {
    const hours = Math.floor(currentMinutes / 60);
    const minutes = currentMinutes % 60;
    const timeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    
    // Check if this slot conflicts with any existing booking
    const isConflicting = existingBookings.some(booking => {
      const [bookingHour, bookingMinute] = booking.time.split(':').map(Number);
      const bookingStart = bookingHour * 60 + bookingMinute;
      
      if (booking.consultationType === 'video') {
        // Video booking blocks 25 minutes
        const videoBlockEnd = bookingStart + VIDEO_TOTAL_BLOCK;
        // In-person assumes 30 minutes
        const slotEnd = currentMinutes + 30;
        return !(slotEnd <= bookingStart || currentMinutes >= videoBlockEnd);
      } else {
        // In-person booking - assume 30 minutes
        const bookingEnd = bookingStart + 30;
        const slotEnd = currentMinutes + 30;
        return !(slotEnd <= bookingStart || currentMinutes >= bookingEnd);
      }
    });
    
    if (!isConflicting) {
      slots.push(timeStr);
    }
    
    // Move to next potential slot (30-minute intervals for in-person)
    currentMinutes += 30;
  }
  
  return slots;
}

/**
 * Check if current time is within consultation window
 */
export function isWithinConsultationWindow(
  scheduledTime: Date,
  maxDuration: number = VIDEO_CONSULTATION_DURATION
): boolean {
  const now = new Date();
  const endTime = new Date(scheduledTime.getTime() + maxDuration * 60 * 1000);
  
  // Allow joining 5 minutes early
  const earlyJoinTime = new Date(scheduledTime.getTime() - 5 * 60 * 1000);
  
  return now >= earlyJoinTime && now <= endTime;
}

/**
 * Calculate remaining time in consultation
 */
export function calculateRemainingTime(
  startTime: Date,
  maxDuration: number = VIDEO_CONSULTATION_DURATION
): number {
  const now = new Date();
  const endTime = new Date(startTime.getTime() + maxDuration * 60 * 1000);
  const remaining = Math.max(0, Math.floor((endTime.getTime() - now.getTime()) / 1000));
  return remaining; // Returns seconds
}
