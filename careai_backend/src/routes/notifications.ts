import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { sendBulkNotificationEmails } from '../services/emailService.js';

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

// Get notifications for current user
router.get('/user', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.auth!.userId;
    
    const user = await User.findById(userId);
    
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    console.log('Fetching notifications for user:', userId, 'role:', user.role);

    // Determine user type
    let userType: 'all' | 'doctors' | 'patients' = 'all';
    if (user.role === 'doctor') {
      userType = 'doctors';
    } else if (user.role === 'patient') {
      userType = 'patients';
    }

    console.log('User type for notification filtering:', userType);

    // Get notifications for this user type or all
    // Only show notifications sent AFTER the user was created
    // Exclude notifications that the user has deleted
    const notifications = await Notification.find({
      $and: [
        {
          $or: [
            { targetAudience: 'all' },
            { targetAudience: userType },
            { targetAudience: 'individual', specificUsers: userId }
          ]
        },
        {
          sentDate: { $gte: (user as any).createdAt }
        },
        {
          deletedBy: { $ne: userId }
        }
      ]
    })
    .sort({ sentDate: -1 })
    .limit(50);

    console.log('Found notifications:', notifications.length);
    if (notifications.length > 0) {
      console.log('First notification:', {
        title: notifications[0].title,
        targetAudience: notifications[0].targetAudience,
        specificUsers: notifications[0].specificUsers
      });
    }

    // Mark which ones are read by this user
    const notificationsWithReadStatus = notifications.map(notif => ({
      ...notif.toObject(),
      isRead: notif.readBy.some(id => id.toString() === userId.toString())
    }));

    res.json({ notifications: notificationsWithReadStatus });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// Mark notification as read
router.put('/:id/read', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.auth!.userId;
    const { id } = req.params;

    const notification = await Notification.findById(id);
    if (!notification) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }

    // Add user to readBy array if not already there
    if (!notification.readBy.some(id => id.toString() === userId.toString())) {
      notification.readBy.push(userId as any);
      await notification.save();
    }

    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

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

// Admin: Delete notification
router.delete('/:id', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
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

// User: Delete individual notification
router.delete('/user/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.auth!.userId;
    const { id } = req.params;
    
    const notification = await Notification.findById(id);
    if (!notification) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    
    // Check if user has access to this notification
    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    let userType: 'all' | 'doctors' | 'patients' = 'all';
    if (user.role === 'doctor') {
      userType = 'doctors';
    } else if (user.role === 'patient') {
      userType = 'patients';
    }
    
    const hasAccess = 
      notification.targetAudience === 'all' ||
      notification.targetAudience === userType ||
      (notification.targetAudience === 'individual' && 
       notification.specificUsers?.some(id => id.toString() === userId.toString()));
    
    if (!hasAccess) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    
    // Add user to deletedBy array to permanently hide this notification for them
    if (!notification.deletedBy) {
      notification.deletedBy = [];
    }
    if (!notification.deletedBy.some(id => id.toString() === userId.toString())) {
      notification.deletedBy.push(new mongoose.Types.ObjectId(userId));
      await notification.save();
    }
    
    res.json({ message: 'Notification cleared successfully' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

// User: Clear all notifications
router.delete('/user-clear-all', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.auth!.userId;
    
    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    let userType: 'all' | 'doctors' | 'patients' = 'all';
    if (user.role === 'doctor') {
      userType = 'doctors';
    } else if (user.role === 'patient') {
      userType = 'patients';
    }
    
    // Add user to deletedBy array for all their notifications
    await Notification.updateMany(
      {
        $and: [
          {
            $or: [
              { targetAudience: 'all' },
              { targetAudience: userType },
              { targetAudience: 'individual', specificUsers: userId }
            ]
          },
          {
            sentDate: { $gte: (user as any).createdAt }
          },
          {
            deletedBy: { $ne: userId }
          }
        ]
      },
      {
        $addToSet: { deletedBy: userId }
      }
    );
    
    res.json({ message: 'All notifications cleared successfully' });
  } catch (error) {
    console.error('Error clearing all notifications:', error);
    res.status(500).json({ error: 'Failed to clear all notifications' });
  }
});

// Get unread notification count for current user
router.get('/unread-count', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.auth!.userId;
    
    const user = await User.findById(userId);
    
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Determine user type
    let userType: 'all' | 'doctors' | 'patients' = 'all';
    if (user.role === 'doctor') {
      userType = 'doctors';
    } else if (user.role === 'patient') {
      userType = 'patients';
    }

    // Count unread notifications
    // Only count notifications sent AFTER the user was created
    // Exclude deleted notifications
    const unreadCount = await Notification.countDocuments({
      $and: [
        {
          $or: [
            { targetAudience: 'all' },
            { targetAudience: userType },
            { targetAudience: 'individual', specificUsers: userId }
          ]
        },
        {
          sentDate: { $gte: (user as any).createdAt }
        },
        {
          readBy: { $ne: userId }
        },
        {
          deletedBy: { $ne: userId }
        }
      ]
    });

    res.json({ unreadCount });
  } catch (error) {
    console.error('Error counting unread notifications:', error);
    res.status(500).json({ error: 'Failed to count unread notifications' });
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

export default router;


