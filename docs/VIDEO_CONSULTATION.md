# Video Consultation System - Implementation Guide

## Overview

The Video Consultation feature allows patients to have 15-minute video calls with doctors using Jitsi Meet as the video platform. The system includes automatic slot management, conflict prevention, reminders, and in-call chat functionality.

## Key Features

### 1. Video Session Configuration
- **Maximum Duration**: 15 minutes per session
- **Mandatory Gap**: 10 minutes between video slots
- **Total Block**: 25 minutes per video consultation slot
- **Join Window**: 5 minutes before scheduled time to 5 minutes after

### 2. Slot Management
- Automatic slot generation based on doctor's working hours
- Conflict detection with in-person appointments
- No overlapping video consultations
- Real-time slot validation during booking

### 3. Reminders & Notifications
- **10 minutes before**: Email + in-app notification
- **5 minutes before**: Final reminder notification
- **No-show handling**: Automatic status update if not joined within 10 minutes

### 4. In-Call Features
- Video/audio controls (mute, video toggle)
- Screen sharing capability
- Real-time text chat
- Countdown timer showing remaining time
- Auto-end at 15-minute limit

## Architecture

### Backend Components

```
backend/
├── models/
│   └── VideoConsultation.ts    # MongoDB schema
├── services/
│   ├── jitsiService.ts         # Jitsi room generation & slot calculation
│   └── videoEmailService.ts    # Email templates
├── routes/
│   └── videoConsultation.ts    # API endpoints
└── jobs/
    └── videoConsultationReminders.ts  # Background reminder job
```

### Frontend Components

```
nalvia_frontend/src/
├── components/
│   └── video/
│       ├── VideoConsultationRoom.tsx      # Main video call UI
│       ├── VideoConsultationSummary.tsx   # Post-call summary
│       ├── VideoConsultationCard.tsx      # Session info card
│       └── UpcomingVideoConsultationsWidget.tsx  # Dashboard widget
├── hooks/
│   └── useVideoConsultations.ts           # State management hook
└── pages/
    └── (integrated in patient/doctor appointment pages)
```

## API Endpoints

### Get Available Slots
```
GET /api/video-consultation/available-slots/:doctorId/:date
Query: consultationType=video|in-person
Response: { slots: string[], existingAppointments: [...] }
```

### Validate Slot
```
POST /api/video-consultation/validate-slot
Body: { doctorId, date, time, consultationType }
Response: { available: boolean, message?: string }
```

### Create Session
```
POST /api/video-consultation/create-session
Body: { appointmentId }
Response: { success: boolean, session: {...} }
```

### Get Session Details
```
GET /api/video-consultation/session/:appointmentId
Response: { session: {...}, jitsiConfig: {...} }
```

### Join Session
```
POST /api/video-consultation/join/:appointmentId
Response: { success: boolean, session: {...} }
```

### Send Chat Message
```
POST /api/video-consultation/chat/:appointmentId
Body: { message }
Response: { success: boolean, chatMessage: {...} }
```

### Get Chat History
```
GET /api/video-consultation/chat/:appointmentId
Response: { messages: [...] }
```

### End Session
```
POST /api/video-consultation/end/:appointmentId
Body: { rating?, notes? }
Response: { success: boolean, session: {...} }
```

### Get Logs
```
GET /api/video-consultation/logs/doctor
GET /api/video-consultation/logs/patient
Response: { sessions: [...] }
```

### Get Upcoming
```
GET /api/video-consultation/upcoming
Response: { sessions: [...] }
```

## Data Models

### VideoConsultation Schema
```typescript
{
  appointment: ObjectId (ref: Appointment)
  doctor: ObjectId (ref: Doctor)
  patient: ObjectId (ref: User)
  jitsiRoomId: string      // Unique room identifier
  jitsiRoomName: string    // The same random name: it names nobody
  scheduledStartTime: Date
  actualStartTime?: Date
  actualEndTime?: Date
  duration?: number        // Actual duration in minutes
  maxDuration: number      // 15 minutes (default)
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled' | 'no-show'
  chatMessages: [{
    sender: ObjectId
    senderName: string
    senderType: 'doctor' | 'patient'
    message: string
    timestamp: Date
  }]
  remindersSent: {
    tenMinutes: boolean
    fiveMinutes: boolean
  }
  patientJoined: boolean
  doctorJoined: boolean
  endedBy?: ObjectId
  rating?: number          // 1-5 stars
  notes?: string
}
```

## Workflow

### Booking Flow
1. Patient selects "Video Consultation" in booking dialog
2. System fetches available video slots (excluding conflicts)
3. Patient selects time and submits request
4. Doctor receives notification and can accept/reject
5. On accept: VideoConsultation session created automatically
6. Both parties receive confirmation emails with Jitsi link

### Joining Flow
1. "Join Video Call" button appears 5 minutes before scheduled time
2. User clicks join → redirected to VideoConsultationRoom
3. Pre-join screen shows session info and device checks
4. Click "Join Call" to enter Jitsi room
5. 15-minute countdown timer starts
6. Auto-end warning at 2 minutes remaining
7. Session ends automatically at 15 minutes or manually

### Post-Call Flow
1. Session ends → Summary page displayed
2. Shows call duration, chat history
3. Patient can rate the consultation
4. Records saved for future reference

## Email Templates

### Booking Confirmation
- Sent to both patient and doctor
- Contains date, time, duration, join link
- System requirements reminder

### 10-Minute Reminder
- Join link prominently displayed
- Session duration reminder
- "Click to join" call-to-action

### 5-Minute Reminder
- Urgent tone
- Direct join link

### Session Ended
- Summary of call duration
- Chat history included
- Feedback request

## Integration Points

### Modified Files
1. **BookingDialog.tsx**: Added video consultation type selector and slot fetching
2. **PatientAppointments.tsx**: Added "Join Video Call" button for video appointments
3. **DoctorAppointments.tsx**: Added "Join Video Call" button for doctors
4. **appointments.ts (backend)**: Auto-creates VideoConsultation on accept
5. **App.tsx**: Added video consultation routes

### New Routes (Frontend)
- `/video-consultation/:appointmentId` - Video call room
- `/video-consultation/summary/:sessionId` - Post-call summary

## Configuration

### Jitsi Config (jitsiService.ts)
```typescript
const JITSI_CONFIG = {
  roomPrefix: 'nalvia-',
  domain: 'meet.jit.si',
  configOverwrite: {
    startWithAudioMuted: true,
    startWithVideoMuted: false,
    prejoinPageEnabled: false,
    // ... toolbar buttons, etc.
  }
}
```

### Slot Configuration
```typescript
const VIDEO_CONSULTATION_DURATION = 15  // minutes
const VIDEO_SLOT_GAP = 10               // minutes
const VIDEO_TOTAL_BLOCK = 25            // minutes
```

## Background Jobs

### Video Consultation Reminders
- **Frequency**: Runs every minute
- **Function**: checkVideoConsultationReminders()
- **Actions**:
  - Sends 10-minute reminder (email + notification)
  - Sends 5-minute reminder (notification only)
  - Marks no-shows after 10 minutes past scheduled time

## Security Considerations

1. **Room ID Generation**: UUID-based for unpredictability
2. **Join Window**: Only 5 minutes before to 5 minutes after
3. **Authentication**: All endpoints require valid JWT
4. **Authorization**: Only the doctor and the patient of the visit can open it, and only the doctor is moderator
5. **Session Validation**: A finished or cancelled visit cannot be joined again. Only somebody who joined can end the visit, and it ends once

## Testing Checklist

- [ ] Patient can book video consultation
- [ ] Slots correctly exclude conflicts
- [ ] Doctor can accept video appointment
- [ ] VideoConsultation created on accept
- [ ] Confirmation emails sent
- [ ] Join button appears at correct time
- [ ] Video room loads with Jitsi
- [ ] Chat messages sync in real-time
- [ ] Timer counts down correctly
- [ ] Auto-end at 15 minutes works
- [ ] Summary page displays correctly
- [ ] Rating can be submitted
- [ ] Reminders sent at correct times
- [ ] Logs accessible for both parties

## Troubleshooting

### Common Issues

1. **Jitsi not loading**: Check browser permissions for camera/microphone
2. **Join button not visible**: Verify system time is correct
3. **Slots not showing**: Check doctor's availability schedule
4. **Emails not sending**: Verify email configuration in backend

### Error Handling

All API endpoints return standardized error responses:
```json
{
  "error": "Error message",
  "details": "Additional context"
}
```

## Future Enhancements

1. Recording support (requires Jitsi self-hosting)
2. Virtual waiting room
3. Multi-participant consultations
4. Prescription writing during call
5. Integration with medical records
6. Custom Jitsi server for HIPAA compliance
