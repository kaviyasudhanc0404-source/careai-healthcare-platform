import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { X, CheckCircle, XCircle, User, Award, DollarSign, FileText, Phone, MapPin, GraduationCap, BadgeCheck, Languages } from 'lucide-react';

interface Doctor {
  _id: string;
  specialization?: string;
  experience?: number;
  fee?: number;
  bio?: string;
  phone?: string;
  address?: string;
  education?: string;
  certifications?: string[];
  languages?: string[];
  user?: {
    name: string;
    email: string;
  };
}

interface DoctorReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: Doctor;
  onSubmit: (approved: boolean, reason: string) => void;
}

const DoctorReviewModal: React.FC<DoctorReviewModalProps> = ({
  isOpen,
  onClose,
  doctor,
  onSubmit,
}) => {
  const [decision, setDecision] = useState<'approve' | 'disapprove' | null>(null);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ reason?: string }>({});

  const handleSubmit = () => {
    if (!decision) {
      return;
    }

    // Validate reason for disapproval
    if (decision === 'disapprove') {
      const newErrors: { reason?: string } = {};

      if (!reason.trim()) {
        newErrors.reason = 'Please provide a reason for disapproval';
      } else if (reason.trim().length < 20) {
        newErrors.reason = 'Reason must be at least 20 characters';
      } else if (reason.trim().length > 500) {
        newErrors.reason = 'Reason must not exceed 500 characters';
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }
    }

    onSubmit(decision === 'approve', reason.trim());
    handleClose();
  };

  const handleClose = () => {
    setDecision(null);
    setReason('');
    setErrors({});
    onClose();
  };

  const profileFields = [
    { icon: User, label: 'Specialization', value: doctor.specialization, required: true },
    { icon: Award, label: 'Experience', value: doctor.experience !== undefined ? `${doctor.experience} years` : undefined, required: true },
    { icon: DollarSign, label: 'Consultation Fee', value: doctor.fee !== undefined ? `₹${doctor.fee}` : undefined, required: true },
    { icon: FileText, label: 'Professional Bio', value: doctor.bio, required: true, multiline: true },
    { icon: Phone, label: 'Phone', value: doctor.phone, required: true },
    { icon: MapPin, label: 'Address', value: doctor.address, required: true, multiline: true },
    { icon: GraduationCap, label: 'Education', value: doctor.education, required: true, multiline: true },
    { icon: BadgeCheck, label: 'Certifications', value: doctor.certifications && doctor.certifications.length > 0 ? doctor.certifications.join(', ') : undefined, required: true, multiline: true },
    { icon: Languages, label: 'Languages', value: doctor.languages && doctor.languages.length > 0 ? doctor.languages.join(', ') : undefined, required: true },
  ];

  const isComplete = profileFields.every(field => field.required ? !!field.value : true);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: "spring", duration: 0.5 }}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-hidden flex flex-col"
          >
            {/* Header - Enhanced */}
            <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white px-4 sm:px-6 py-5 flex items-center justify-between">
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
              <motion.div 
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="relative"
              >
                <h2 className="text-xl sm:text-2xl font-bold">Review Doctor Profile</h2>
                <p className="text-blue-100 text-xs sm:text-sm mt-1 flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{doctor.user?.name}</span>
                  <span className="hidden sm:inline">•</span>
                  <span className="text-blue-200 break-all">{doctor.user?.email}</span>
                </p>
              </motion.div>
              <motion.button
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.3, type: "spring" }}
                onClick={handleClose}
                className="relative text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
              >
                <X size={24} />
              </motion.button>
            </div>

            {/* Content - Enhanced */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gradient-to-b from-slate-50/50 to-white dark:from-slate-800/50 dark:to-slate-900">
              {/* Profile Completeness Status */}
              {!isComplete && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950/30 dark:to-orange-950/30 border-2 border-red-200 dark:border-red-800 rounded-xl p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-lg">
                      <XCircle className="text-red-600 dark:text-red-400" size={20} />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-red-800 dark:text-red-300 text-base">Incomplete Profile</p>
                      <p className="text-sm text-red-700 dark:text-red-400 mt-1 leading-relaxed">
                        Some required fields are missing. Profile cannot be approved until all required information is provided.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Profile Details Grid - Enhanced */}
              <div className="space-y-3">
                {profileFields.map((field, index) => {
                  const Icon = field.icon;
                  const isFilled = !!field.value;
                  
                  return (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`border-2 rounded-xl p-4 transition-all hover:shadow-md ${
                        isFilled
                          ? 'border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20'
                          : 'border-red-200 dark:border-red-800 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${
                          isFilled 
                            ? 'bg-green-100 dark:bg-green-900/50' 
                            : 'bg-red-100 dark:bg-red-900/50'
                        }`}>
                          <Icon size={20} className={isFilled ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <p className="font-bold text-gray-800 dark:text-gray-200 text-sm sm:text-base">{field.label}</p>
                            {field.required && (
                              <span className="text-red-500 dark:text-red-400 text-xs font-medium px-2 py-0.5 bg-red-100 dark:bg-red-900/30 rounded-full">Required</span>
                            )}
                          </div>
                          {isFilled ? (
                            <p className={`text-gray-700 dark:text-gray-300 text-sm sm:text-base ${field.multiline ? 'whitespace-pre-wrap leading-relaxed' : ''}`}>
                              {field.value}
                            </p>
                          ) : (
                            <p className="text-red-600 dark:text-red-400 italic text-sm flex items-center gap-1">
                              <span>Not provided</span>
                            </p>
                          )}
                        </div>
                        <div className={`flex-shrink-0 ${isFilled ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
                          {isFilled ? <CheckCircle size={20} /> : <XCircle size={20} />}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Decision Section - Enhanced */}
              <div className="mt-8 border-t-2 border-gray-200 dark:border-gray-700 pt-6">
                <h3 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-gray-200 mb-4 flex items-center gap-2">
                  <span className="text-2xl">⚖️</span>
                  Admin Decision
                </h3>
                
                {/* Decision Buttons - Enhanced */}
                <div className="grid sm:grid-cols-2 gap-3 sm:gap-4 mb-6">
                  <motion.button
                    whileHover={{ scale: isComplete ? 1.02 : 1 }}
                    whileTap={{ scale: isComplete ? 0.98 : 1 }}
                    onClick={() => {
                      setDecision('approve');
                      setReason('');
                      setErrors({});
                    }}
                    disabled={!isComplete}
                    className={`py-4 sm:py-5 px-4 sm:px-6 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-md ${
                      decision === 'approve'
                        ? 'bg-gradient-to-r from-green-600 to-emerald-600 text-white shadow-lg shadow-green-500/30 ring-2 ring-green-400 scale-105'
                        : isComplete
                        ? 'bg-gradient-to-r from-green-100 to-emerald-100 dark:from-green-900/30 dark:to-emerald-900/30 text-green-700 dark:text-green-300 hover:from-green-200 hover:to-emerald-200 dark:hover:from-green-900/50 dark:hover:to-emerald-900/50'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle size={24} className="flex-shrink-0" />
                    <span className="text-sm sm:text-base">Approve Profile</span>
                  </motion.button>
                  
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setDecision('disapprove');
                      setErrors({});
                    }}
                    className={`py-4 sm:py-5 px-4 sm:px-6 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-md ${
                      decision === 'disapprove'
                        ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-lg shadow-red-500/30 ring-2 ring-red-400 scale-105'
                        : 'bg-gradient-to-r from-red-100 to-orange-100 dark:from-red-900/30 dark:to-orange-900/30 text-red-700 dark:text-red-300 hover:from-red-200 hover:to-orange-200 dark:hover:from-red-900/50 dark:hover:to-orange-900/50'
                    }`}
                  >
                    <XCircle size={24} className="flex-shrink-0" />
                    <span className="text-sm sm:text-base">Disapprove Profile</span>
                  </motion.button>
                </div>

                {/* Reason Input - Enhanced */}
                {decision && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -10 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-4"
                  >
                    <label className="block">
                      <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                        <span className="text-sm sm:text-base font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                          {decision === 'approve' ? '💬 Message to Doctor (Optional)' : '📝 Reason for Disapproval'}
                          {decision === 'disapprove' && <span className="text-red-500">*</span>}
                        </span>
                        <span className={`text-xs sm:text-sm font-medium px-2.5 py-1 rounded-full ${
                          reason.length >= 500 
                            ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' 
                            : reason.length >= 450
                            ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                        }`}>
                          {reason.length} / 500
                        </span>
                      </div>
                      <textarea
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          if (errors.reason) setErrors({});
                        }}
                        placeholder={
                          decision === 'approve'
                            ? 'Add a congratulatory message or any notes for the doctor...'
                            : 'Please explain why the profile is being disapproved (minimum 20 characters)...'
                        }
                        className={`mt-2 w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 transition-all text-sm sm:text-base dark:bg-slate-800 dark:text-gray-200 ${
                          errors.reason
                            ? 'border-red-300 dark:border-red-700 focus:ring-red-500 bg-red-50 dark:bg-red-950/20'
                            : decision === 'approve'
                            ? 'border-green-200 dark:border-green-800 focus:ring-green-500 bg-green-50/50 dark:bg-green-950/20'
                            : 'border-red-200 dark:border-red-800 focus:ring-red-500 bg-red-50/50 dark:bg-red-950/20'
                        }`}
                        rows={4}
                      />
                      {errors.reason && (
                        <motion.p 
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-red-600 dark:text-red-400 text-sm mt-2 flex items-center gap-1"
                        >
                          <XCircle size={14} />
                          {errors.reason}
                        </motion.p>
                      )}
                      <div className="flex items-center justify-between mt-2 text-xs sm:text-sm flex-wrap gap-2">
                        <span className={`${
                          decision === 'approve' || (decision === 'disapprove' && reason.length >= 20)
                            ? 'text-green-600 dark:text-green-400 font-medium'
                            : 'text-gray-500 dark:text-gray-400'
                        }`}>
                          {decision === 'approve' 
                            ? '✓ Optional message' 
                            : reason.length >= 20
                            ? '✓ Valid reason'
                            : `Minimum 20 characters required`
                          }
                        </span>
                        {decision === 'disapprove' && reason.length > 0 && reason.length < 20 && (
                          <span className="text-gray-500 dark:text-gray-400">
                            {20 - reason.length} more needed
                          </span>
                        )}
                      </div>
                    </label>

                    {/* Preview of notification - Enhanced */}
                    {(decision === 'disapprove' ? reason.length >= 20 : true) && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        transition={{ delay: 0.1 }}
                        className={`border-2 rounded-xl p-4 sm:p-5 shadow-sm ${
                          decision === 'approve' 
                            ? 'border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20' 
                            : 'border-red-200 dark:border-red-800 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20'
                        }`}>
                        <p className={`text-xs sm:text-sm font-bold mb-3 flex items-center gap-2 ${
                          decision === 'approve' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
                        }`}>
                          <span className="text-lg">📧</span>
                          Email & Notification Preview
                        </p>
                        <div className="text-xs sm:text-sm space-y-2.5">
                          <div className="flex flex-col sm:flex-row gap-1">
                            <strong className="text-gray-700 dark:text-gray-300 min-w-[70px]">To:</strong>
                            <span className="text-gray-600 dark:text-gray-400 break-all">{doctor.user?.email}</span>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-1">
                            <strong className="text-gray-700 dark:text-gray-300 min-w-[70px]">Subject:</strong>
                            <span className="text-gray-600 dark:text-gray-400">
                              {decision === 'approve' 
                                ? '✅ Congratulations! Your Doctor Profile Has Been Approved'
                                : '⚠️ Profile Approval Update - Action Required'
                              }
                            </span>
                          </div>
                          <div className="mt-3 p-4 bg-white dark:bg-slate-900 rounded-lg border border-gray-200 dark:border-gray-700 shadow-inner">
                            <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                              {decision === 'approve' 
                                ? `Your CareAI doctor profile has been approved! You can now receive appointments and provide consultations.${reason ? `\n\nAdmin Note:\n${reason}` : ''}`
                                : `Your profile needs revision.${reason ? `\n\nReason:\n${reason}` : ''}\n\nPlease update your profile and resubmit for review.`
                              }
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </div>
            </div>

            {/* Footer - Enhanced */}
            <div className="border-t-2 border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-4 bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-900 dark:to-gray-900 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <Button
                onClick={handleClose}
                variant="outline"
                className="w-full sm:w-auto px-6 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg font-semibold transition-colors border-2"
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <motion.button
                whileHover={{ scale: decision ? 1.02 : 1 }}
                whileTap={{ scale: decision ? 0.98 : 1 }}
                onClick={handleSubmit}
                disabled={!decision}
                className={`w-full sm:w-auto px-8 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg ${
                  decision
                    ? decision === 'approve'
                      ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white shadow-green-500/30 hover:shadow-xl'
                      : 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white shadow-red-500/30 hover:shadow-xl'
                    : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed shadow-none'
                }`}
              >
                {decision === 'approve' ? (
                  <>
                    <CheckCircle size={20} />
                    Confirm Approval
                  </>
                ) : decision === 'disapprove' ? (
                  <>
                    <XCircle size={20} />
                    Confirm Disapproval
                  </>
                ) : (
                  <>
                    <span className="text-lg">⚖️</span>
                    Select Decision
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default DoctorReviewModal;
