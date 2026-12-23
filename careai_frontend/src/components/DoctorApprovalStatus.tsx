import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CheckCircle, Clock, Info, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface DoctorApprovalStatusProps {
  isApproved: boolean;
  profileCompleted: boolean;
  isBlocked?: boolean;
  createdAt?: string | Date;
}

export const DoctorApprovalStatus: React.FC<DoctorApprovalStatusProps> = ({
  isApproved,
  profileCompleted,
  isBlocked,
  createdAt
}) => {
  const navigate = useNavigate();

  // Don't show anything if doctor is approved and not blocked
  if (isApproved && !isBlocked) {
    return null;
  }

  // Blocked status
  if (isBlocked) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <Card className="border-2 border-red-500 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-full bg-red-500">
                <AlertTriangle className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-red-800 mb-2">Account Blocked</h3>
                <p className="text-red-700 mb-4">
                  Your account has been blocked by the administrator. You cannot accept appointments or provide consultations at this time.
                  Please contact support for more information.
                </p>
                <Button variant="destructive" size="sm">
                  Contact Support
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  // Profile incomplete status
  if (!profileCompleted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4"
      >
        <Card className="border-2 border-blue-500 bg-blue-50 overflow-hidden">
          {/* Informational Banner */}
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2"
          >
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-white" />
              <div>
                <p className="text-white font-bold text-xs">
                  Complete Your Profile
                </p>
                <p className="text-white/90 text-[10px]">
                  Fill in all required information and set your availability to submit for admin approval
                </p>
              </div>
            </div>
          </motion.div>

          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-blue-500 flex-shrink-0">
                <Info className="h-4 w-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-blue-800 mb-1">
                  Complete Your Profile and Availability
                </h3>
                <p className="text-sm text-blue-700 mb-3">
                  Please fill in all required information and set your availability to submit for admin approval and start accepting appointments.
                </p>

                <div className="bg-blue-100 border border-blue-300 rounded-lg p-2.5 mb-3">
                  <p className="text-xs text-blue-800 font-semibold mb-1.5">
                    Required Information:
                  </p>
                  <ul className="text-xs text-blue-700 space-y-0.5 list-disc list-inside grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                    <li>Specialization</li>
                    <li>Years of Experience</li>
                    <li>Consultation Fee</li>
                    <li>Professional Bio</li>
                    <li>Phone Number</li>
                    <li>Address</li>
                    <li>Education Details</li>
                    <li>At least one Certification</li>
                    <li>At least one Language</li>
                    <li className="font-semibold">Availability Schedule</li>
                  </ul>
                </div>

                <Button 
                  onClick={() => navigate('/doctor/profile')} 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  size="sm"
                >
                  Complete Profile Now
                  <ArrowRight className="h-3.5 w-3.5 ml-2" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  // Pending approval status (profile complete but not approved)
  if (!isApproved && profileCompleted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <Card className="border-2 border-yellow-500 bg-yellow-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-full bg-yellow-500">
                <Clock className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-yellow-800 mb-2">Pending Admin Approval</h3>
                <p className="text-yellow-700 mb-4">
                  Thank you for completing your profile! Your application is currently under review by our admin team. 
                  You will receive an email notification once your profile is approved.
                </p>
                <div className="bg-yellow-100 border border-yellow-300 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-yellow-800 mb-1">Profile Submitted Successfully</p>
                      <p className="text-sm text-yellow-700">
                        Our team typically reviews profiles within 24 hours. Once approved, you'll be visible to patients 
                        and can start accepting appointments.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 text-sm text-yellow-700">
                  <p>
                    <strong>What happens next?</strong>
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Admin reviews your credentials and profile information</li>
                    <li>You receive an approval email notification</li>
                    <li>Your profile becomes visible to patients</li>
                    <li>You can start accepting appointments</li>
                  </ul>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return null;
};
