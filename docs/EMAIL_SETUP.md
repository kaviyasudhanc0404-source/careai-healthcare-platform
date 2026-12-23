# Email OTP Setup Guide (100% FREE Forever!)

## Why Email OTP?
✅ **Completely FREE** - No costs, no limits
✅ **Instant delivery** - Faster than SMS
✅ **No verification needed** - Works immediately
✅ **Global reach** - Works anywhere
✅ **Professional** - HTML formatted emails
✅ **Already collected** - Patients provide email at booking

## Setup (5 Minutes)

### Step 1: Enable Gmail App Passwords

1. Go to your Google Account: https://myaccount.google.com/
2. Click on **Security** in the left sidebar
3. Enable **2-Step Verification** (if not already enabled)
4. After enabling 2FA, search for **"App passwords"** or go to: https://myaccount.google.com/apppasswords
5. Click **"Select app"** → Choose **"Mail"**
6. Click **"Select device"** → Choose **"Other"** → Type: **"CareAI"**
7. Click **"Generate"**
8. Copy the 16-character password (example: `abcd efgh ijkl mnop`)

### Step 2: Configure Your Application

Update your `.env` file:

```env
# Email Configuration (100% FREE)
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=abcd efgh ijkl mnop  # The app password from Step 1
```

**Important:** 
- Use your actual Gmail address for `EMAIL_USER`
- Use the **App Password** (not your Gmail password) for `EMAIL_PASS`
- Remove spaces from the app password

### Step 3: Restart Backend

```bash
cd backend
npm run dev
```

You should see: ✅ Email service initialized

### Step 4: Test

1. Book an appointment
2. Accept the appointment (as doctor)
3. Click **"Verify Completed"**
4. Click **"Send OTP via Email"**
5. Patient will receive a professional email with OTP! 📧

## Email Format

Patients receive a beautiful HTML email:

```
Subject: CareAI - Appointment Verification OTP

━━━━━━━━━━━━━━━━━━━━━━
Appointment Verification
━━━━━━━━━━━━━━━━━━━━━━

Hello [Patient Name],

Your appointment verification OTP is:

   ┌─────────────┐
   │   123456    │
   └─────────────┘

This OTP is valid for 10 minutes.

Please provide this OTP to your doctor to 
complete the appointment verification.

⚠️ Do not share this OTP with anyone 
   except your doctor.
━━━━━━━━━━━━━━━━━━━━━━
```

## Troubleshooting

### "Email service not initialized"
**Solution:** 
- Check if `EMAIL_USER` and `EMAIL_PASS` are set in `.env`
- Restart the backend server

### "Invalid credentials" error
**Solution:**
- Make sure you're using an **App Password**, not your Gmail password
- Enable 2-Step Verification on your Google account
- Generate a new app password

### Email not received
**Solution:**
- Check spam/junk folder
- Verify email address in patient profile is correct
- Check backend console logs for errors
- Test with a different email address

### "Less secure app access" error
**Solution:**
- Google removed this option in 2022
- You **must** use App Passwords (requires 2FA)
- Cannot use regular Gmail password anymore

## Using a Different Email Provider

### Gmail (Recommended - FREE)
```env
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

### Outlook/Hotmail (FREE)
```env
EMAIL_USER=your_email@outlook.com
EMAIL_PASS=your_password
```

Update code to use `service: 'hotmail'`

### Yahoo Mail (FREE)
```env
EMAIL_USER=your_email@yahoo.com
EMAIL_PASS=your_app_password
```

Update code to use `service: 'yahoo'`

### Custom SMTP Server
```javascript
emailTransporter = nodemailer.createTransport({
  host: 'smtp.yourdomain.com',
  port: 587,
  secure: false,
  auth: {
    user: 'your_email@yourdomain.com',
    pass: 'your_password'
  }
});
```

## Advantages Over SMS

| Feature | Email OTP | SMS OTP |
|---------|-----------|---------|
| Cost | **FREE Forever** | $0.01-$1 per SMS |
| Setup Time | 5 minutes | 30+ minutes |
| Verification | None needed | Phone verification |
| Delivery Speed | Instant | 1-30 seconds |
| Rich Formatting | ✅ HTML emails | ❌ Plain text |
| Global Coverage | ✅ Worldwide | Limited |
| Monthly Limit | Unlimited | Varies |
| Branding | Your branding | Provider branding |

## Security

Email OTP is **equally secure** as SMS OTP:
- 6-digit random code
- 10-minute expiry
- One-time use
- Secure HTTPS transmission
- Industry standard

## Production Considerations

For high-volume production (1000+ emails/day):

1. **Gmail Free Tier**: 500 emails/day (perfect for most apps)
2. **SendGrid Free**: 100 emails/day
3. **Mailgun Free**: 5,000 emails/month
4. **Amazon SES**: $0.10 per 1,000 emails

For your use case (50-100 OTPs/day), **Gmail is perfect and FREE!**

## Support

If you face any issues:
1. Check the console logs for detailed error messages
2. Verify your App Password is correct
3. Make sure 2FA is enabled on Gmail
4. Test with a different email address
