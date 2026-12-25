import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { sendBulkNotificationEmails } from '../services/emailService.js';
import { markRead, removeForUser, visibleTo } from '../services/notificationService.js';

const router = Router();

// Admin: Send notification
router.post('/send', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, message, targetAudience, type, specificUserIds, sendEmail } = req.body;
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required' });
      return;
    }

    // Get recipients based on target audience
    let recipientCount = 0;
    let recipientList: { email: string; name: string }[] = [];
    
    if (targetAudience === 'individual' && specificUserIds && specificUserIds.length > 0) {
      // Individual users - fetch both patients and doctors
      const users = await User.find({ _id: { $in: specificUserIds } }).select('email name');
      recipientCount = users.length;
      recipientList = users.map(u => ({ email: u.email, name: u.name }));
    } else if (targetAudience === 'all') {
      recipientCount = await User.countDocuments();
      if (sendEmail) {
        const users = await User.find().select('email name');
        recipientList = users.map(u => ({ email: u.email, name: u.name }));
      }
    } else if (targetAudience === 'doctors') {
      const doctorDocs = await Doctor.find().populate('user', 'email name');
      recipientCount = doctorDocs.length;
      if (sendEmail) {
        recipientList = doctorDocs.map(d => ({
          email: (d.user as any).email,
          name: (d.user as any).name
        }));
      }
    } else if (targetAudience === 'patients') {
      recipientCount = await User.countDocuments({ role: 'patient' });
      if (sendEmail) {
        const patients = await User.find({ role: 'patient' }).select('email name');
        recipientList = patients.map(p => ({ email: p.email, name: p.name }));
      }
    }

    // Create notification document
    const notification = new Notification({
      title,
      message,
      type: type || 'info',
      targetAudience,
      specificUsers: targetAudience === 'individual' ? specificUserIds : undefined,
      recipients: recipientCount,
      createdBy: req.auth!.userId,
      status: 'sent',
      sentDate: new Date(),
      emailSent: false,
      emailStatus: { success: 0, failed: 0 }
    });

    await notification.save();

    // Send emails if requested
    if (sendEmail && recipientList.length > 0) {
      try {
        const emailResults = await sendBulkNotificationEmails(
          recipientList,
          title,
          message,
          type || 'info'
        );
        
        notification.emailSent = true;
        notification.emailStatus = emailResults;
        await notification.save();
        
        console.log(`📧 Emails sent: ${emailResults.success} success, ${emailResults.failed} failed`);
      } catch (emailError) {
        console.error('Failed to send notification emails:', emailError);
      }
    }

    res.json({ 
      message: 'Notification sent successfully',
      notification,
      emailSent: notification.emailSent,
      emailStatus: notification.emailStatus
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    res.status(500).json({ error: 'Failed to send notification' });
  }
});

// ---------- The logged-in user's own notifications ----------

/** The logged-in user (role + join date decide what they can see), or a 404 sent */
async function loadViewer(req: Request, res: Response) {
  const user = await User.findById(req.auth!.userId).select('role createdAt');
  if (!user) res.status(404).json({ error: 'User not found' });
  return user;
}

/** 404 for an id that is not a valid ObjectId */
function validId(req: Request, res: Response): string | null {
  if (mongoose.isValidObjectId(req.params.id)) return req.params.id;
  res.status(404).json({ error: 'Notification not found' });
  return null;
}

// List (newest first) with the user's read state
router.get('/user', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await loadViewer(req, res);
    if (!user) return;
    const notifications = await Notification.find(visibleTo(user))
      .select('-deletedBy -specificUsers -emailStatus')
      .sort({ sentDate: -1 })
      .limit(50)
      .lean();
    const userId = String(user._id);
    res.json({
      notifications: notifications.map(({ readBy, ...notification }) => ({
        ...notification,
        isRead: readBy.some((id) => String(id) === userId),
      })),
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

router.get('/unread-count', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await loadViewer(req, res);
    if (!user) return;
    const unreadCount = await Notification.countDocuments({ ...visibleTo(user), readBy: { $ne: user._id } });
    res.json({ unreadCount });
  } catch (error) {
    console.error('Error counting unread notifications:', error);
    res.status(500).json({ error: 'Failed to count unread notifications' });
  }
});

router.put('/user/read-all', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await loadViewer(req, res);
    if (!user) return;
    const updated = await markRead(user);
    res.json({ message: 'All notifications marked as read', updated });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
});

router.put('/user/:id/read', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = validId(req, res);
    const user = id && (await loadViewer(req, res));
    if (!id || !user) return;
    await markRead(user, id);
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

// Delete one notification for good (see removeForUser for admin broadcasts)
router.delete('/user/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = validId(req, res);
    const user = id && (await loadViewer(req, res));
    if (!id || !user) return;
    const removed = await removeForUser(user, id);
    if (removed === 0) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    res.json({ message: 'Notification deleted' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

// Delete all of the user's notifications for good
router.delete('/user', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await loadViewer(req, res);
    if (!user) return;
    const removed = await removeForUser(user);
    res.json({ message: 'All notifications deleted', removed });
  } catch (error) {
    console.error('Error clearing all notifications:', error);
    res.status(500).json({ error: 'Failed to clear all notifications' });
  }
});

// ---------- Admin ----------

// Admin: Get all sent notifications
router.get('/all', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const notifications = await Notification.find()
      .populate('createdBy', 'name email')
      .sort({ sentDate: -1 });

    res.json({ notifications });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// Admin: Get all patients for notification targeting
router.get('/users/patients', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const patients = await User.find({ role: 'patient' })
      .select('_id name email username')
      .sort({ name: 1 });

    res.json({ patients });
  } catch (error) {
    console.error('Error fetching patients:', error);
    res.status(500).json({ error: 'Failed to fetch patients' });
  }
});

// Admin: Get all doctors for notification targeting
router.get('/users/doctors', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const doctors = await Doctor.find()
      .populate('user', 'name email username')
      .sort({ 'user.name': 1 });

    const doctorsFormatted = doctors.map(doc => ({
      _id: (doc.user as any)._id,
      name: (doc.user as any).name,
      email: (doc.user as any).email,
      username: (doc.user as any).username,
      specialization: doc.specialization
    }));

    res.json({ doctors: doctorsFormatted });
  } catch (error) {
    console.error('Error fetching doctors:', error);
    res.status(500).json({ error: 'Failed to fetch doctors' });
  }
});

// Admin: Delete notification
// Registered last: '/:id' would otherwise swallow paths like '/user'
router.delete('/:id', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    const notification = await Notification.findByIdAndDelete(req.params.id);
    if (!notification) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

export default router;
