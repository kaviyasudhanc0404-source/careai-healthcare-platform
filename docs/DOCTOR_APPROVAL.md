# 🩺 Doctor Profile Review & Approval System

## Overview
Comprehensive system requiring doctors to complete ALL profile fields (including Certifications and Languages) before admin approval, with detailed review modal and multi-channel notifications.

---

## 🎯 Required Profile Fields (9 Total)

### Set During Registration (2 fields)
1. **Username** - Set automatically from name
2. **Email** - Required for signup

### Must Complete After Registration (7 fields)
3. **Specialization** - Medical specialty (required, non-empty string)
4. **Experience** - Years of practice (required, can be 0 but not undefined)
5. **Consultation Fee** - Fee in ₹ (required, can be 0 but not undefined)
6. **Professional Bio** - Doctor's biography (required, non-empty string)
7. **Phone Number** - Contact number (required, non-empty string)
8. **Address** - Practice address (required, non-empty string)
9. **Education** - Educational qualifications (required, non-empty string)

### NEW Required Fields (2 fields) ✨
10. **Certifications** - Array of certifications (required, at least 1 certification)
11. **Languages** - Array of languages spoken (required, at least 1 language)

---

## 🔄 Doctor Journey Flow

### 1️⃣ Registration
```
Doctor Signs Up → Profile Created (isApproved: false, profileCompleted: false)
                → Receives welcome email
                → Redirected to complete profile
```

### 2️⃣ Profile Completion
```
Doctor Completes ALL Fields:
- Specialization ✓
- Experience ✓
- Fee ✓
- Bio ✓
- Phone ✓
- Address ✓
- Education ✓
- At least 1 Certification ✓  (NEW)
- At least 1 Language ✓  (NEW)

→ Backend validates ALL fields
→ Sets profileCompleted: true
→ Status: "Pending Approval" 🟡
```

### 3️⃣ Admin Review Process (NEW)
```
Admin Opens "Review Profile" Modal
↓
Sees ALL Doctor Information:
✅ Green boxes = Field completed
❌ Red boxes = Field missing
↓
Admin Makes Decision:
┌─────────────────────────────────┐
│  [✓ Approve Profile]            │  Profile complete
│  [✗ Disapprove Profile]         │  Any reason
└─────────────────────────────────┘
↓
Admin adds optional message/reason
↓
Confirms Decision
```

### 4️⃣ Approval Outcome
```
✅ APPROVED:
   → Doctor.isApproved = true
   → Email sent: "Congratulations! Profile Approved"
   → In-app notification: "✅ Profile Approved!"
   → Doctor visible to patients
   → Can receive appointments

❌ DISAPPROVED:
   → Doctor.isApproved = false (stays false)
   → Email sent: "Profile Needs Revision" with reason
   → In-app notification: "⚠️ Profile Needs Revision"
   → Doctor NOT visible to patients
   → Doctor can update profile and resubmit
```

---

## 🎨 UI Components

### 1. DoctorReviewModal (Admin-side)
**Location:** `CARE_AI/src/components/DoctorReviewModal.tsx`

**Features:**
- **Profile Review Section:**
  - Shows all 9 required fields in cards
  - Green border + ✓ = Field completed
  - Red border + ✗ = Field missing
  - Shows actual field values
  - Visual completeness indicators

- **Decision Section:**
  - Two large buttons: "Approve Profile" / "Disapprove Profile"
  - Approve button disabled if profile incomplete
  - Color-coded: Green for approve, Red for disapprove
  - Visual feedback on selection

- **Message/Reason Input:**
  - Optional message for approval
  - Required reason (min 20 chars) for disapproval
  - Character counter (0-500)
  - Live preview of email/notification

- **Email & Notification Preview:**
  - Shows exactly what doctor will receive
  - Updates dynamically based on decision and message

**Validation:**
- Profile must be complete for approval
- Disapproval requires 20-500 character reason
- Clear error messages

### 2. DoctorApprovalStatus Banner (Doctor-side)
**Location:** `CARE_AI/src/components/DoctorApprovalStatus.tsx`

**Updated States:**
- **🟠 Profile Incomplete:** Lists all 9 required fields
- **🟡 Pending Approval:** "Profile under review"
- **🔴 Account Blocked:** "Contact support"

### 3. Admin Dashboard Enhancements
**Location:** `CARE_AI/src/pages/admin/DoctorManagement.tsx`

**Changes:**
- "Approve" button → "Review Profile" button
- Gradient green-emerald styling
- Opens comprehensive review modal
- Shows profile completion status badges

---

## 📧 Email Notifications

### Approval Email
```
Subject: Congratulations! Your Doctor Profile Has Been Approved

Dear Dr. [Name],

Great news! Your CareAI doctor profile has been reviewed and approved 
by our admin team.

You can now:
✓ Be visible to patients on the platform
✓ Receive appointment requests
✓ Start providing consultations
✓ Build your practice on CareAI

[Admin Note: {optional message}]

Please ensure your profile information is always up-to-date and 
maintain the highest standards of patient care.

Best regards,
CareAI Team
```

### Disapproval Email
```
Subject: Profile Approval Update - Action Required

Dear Dr. [Name],

Your CareAI doctor profile has been reviewed by our admin team.

Unfortunately, we are unable to approve your profile at this time.

Reason:
{admin reason - required}

Please review your profile information and make the necessary 
corrections. You can update your profile and resubmit for review.

If you have any questions, please contact our support team.

Best regards,
CareAI Team
```

---

## 🔔 In-App Notifications

### Approval Notification
```json
{
  "title": "✅ Profile Approved!",
  "message": "Congratulations! Your doctor profile has been approved and is now visible to patients.\n\nAdmin Note: {optional message}",
  "type": "success",
  "targetAudience": "individual"
}
```

### Disapproval Notification
```json
{
  "title": "⚠️ Profile Needs Revision",
  "message": "Your profile requires updates before approval.\n\nReason: {admin reason}\n\nPlease review and update your profile.",
  "type": "warning",
  "targetAudience": "individual"
}
```

---

## 🔧 Backend Implementation

### Profile Completion Validation
**File:** `backend/src/routes/doctors.ts`

```typescript
const isProfileComplete = !!(
  doctor.specialization && doctor.specialization.trim() !== '' &&
  doctor.experience !== undefined && doctor.experience !== null &&
  doctor.fee !== undefined && doctor.fee !== null &&
  doctor.bio && doctor.bio.trim() !== '' &&
  doctor.phone && doctor.phone.trim() !== '' &&
  doctor.address && doctor.address.trim() !== '' &&
  doctor.education && doctor.education.trim() !== '' &&
  doctor.certifications && 
  Array.isArray(doctor.certifications) && 
  doctor.certifications.length > 0 &&
  doctor.languages && 
  Array.isArray(doctor.languages) && 
  doctor.languages.length > 0
);
```

### Approval/Disapproval Endpoint
**File:** `backend/src/routes/admin.ts`

**Route:** `PUT /api/admin/doctors/:id/approve`

**Request Body:**
```json
{
  "approved": true/false,
  "reason": "optional for approval, required for disapproval"
}
```

**Logic:**
1. Validates profile completion before approval
2. Updates `doctor.isApproved` field
3. Sends email notification with reason/message
4. Returns updated doctor object

**Response:**
```json
{
  "message": "Doctor approved/disapproved successfully",
  "doctor": { ... }
}
```

---

## 🚀 Testing Checklist

### Profile Completion
- [ ] Try to get approved with missing Certifications
- [ ] Try to get approved with missing Languages
- [ ] Try to get approved with empty arrays
- [ ] Verify banner shows all 9 required fields
- [ ] Save profile and verify profileCompleted flag

### Admin Review Modal
- [ ] Open modal for incomplete profile
- [ ] Verify red boxes for missing fields
- [ ] Verify approve button is disabled
- [ ] Open modal for complete profile
- [ ] Verify all green boxes
- [ ] Test approval with optional message
- [ ] Test disapproval with short reason (< 20 chars)
- [ ] Test disapproval with valid reason
- [ ] Verify email preview updates dynamically

### Notifications
- [ ] Check email inbox after approval
- [ ] Check email inbox after disapproval
- [ ] Verify in-app notification appears
- [ ] Verify notification bell count updates
- [ ] Check notification content matches decision

### Doctor Experience
- [ ] Login as doctor after disapproval
- [ ] Verify dashboard shows disapproval banner
- [ ] Update profile with corrections
- [ ] Verify status changes to "Pending Approval"
- [ ] Login as doctor after approval
- [ ] Verify no banner shown (approved state)

### Patient Experience
- [ ] Browse doctors as patient
- [ ] Verify only approved doctors visible
- [ ] Verify pending doctors NOT visible
- [ ] Verify disapproved doctors NOT visible

---

## 📝 API Endpoints Summary

### Doctor Profile Update
```http
PUT /api/doctors/profile
Content-Type: application/json
Authorization: Bearer {token}

{
  "specialization": "Cardiology",
  "experience": 5,
  "fee": 500,
  "bio": "...",
  "phone": "+91...",
  "address": "...",
  "education": "...",
  "certifications": ["Board Certified", "..."],
  "languages": ["English", "Hindi", "..."]
}

Response: { doctor: {...}, profileCompleted: true }
```

### Admin Approve/Disapprove
```http
PUT /api/admin/doctors/:id/approve
Content-Type: application/json
Authorization: Bearer {adminToken}

{
  "approved": true,
  "reason": "Optional message or required reason"
}

Response: { 
  message: "Doctor approved/disapproved successfully",
  doctor: {...}
}
```

### Create Notification
```http
POST /api/notifications
Content-Type: application/json
Authorization: Bearer {adminToken}

{
  "title": "...",
  "message": "...",
  "type": "success/warning",
  "targetAudience": "individual",
  "specificUsers": ["doctorUserId"]
}

Response: { notification: {...} }
```

---

## 🎉 Feature Highlights

### What's New
✨ **Certifications & Languages Required** - Now must fill at least one of each
✨ **Comprehensive Review Modal** - Visual field-by-field review interface
✨ **Disapproval Support** - Admins can reject with detailed reasons
✨ **Dual Notifications** - Both email AND in-app notifications
✨ **Optional Messages** - Admins can add congratulatory notes on approval
✨ **Live Preview** - See notification before sending
✨ **Better UX** - Color-coded fields, clear status indicators

### Benefits
- **For Doctors:** Clear requirements, immediate feedback, professional communication
- **For Admins:** Easy review process, enforced standards, communication tools
- **For Patients:** Only verified, complete doctor profiles visible
- **For Platform:** Data quality, professional standards, accountability

---

## 🔧 Configuration

### Email Service
Ensure `backend/src/services/emailService.ts` is configured:
```typescript
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-app-password
```

### Database Fields
Doctor model must include:
```typescript
{
  isApproved: { type: Boolean, default: false },
  isBlocked: { type: Boolean, default: false },
  profileCompleted: { type: Boolean, default: false },
  certifications: [String],
  languages: [String]
}
```

---

## 📚 Related Documentation
- [Doctor Auto-Deletion](./DOCTOR_AUTO_DELETION.md) - Cleanup of incomplete doctor profiles
- [Email Setup](./EMAIL_SETUP.md) - SMTP configuration for notification emails
- [Project README](../README.md) - Getting started

---

**Last Updated:** December 8, 2025  
**Version:** 2.0 - Comprehensive Review System
