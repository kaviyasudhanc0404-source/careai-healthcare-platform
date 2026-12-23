import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Ban, Trash2, Mail, X, CheckCircle2 } from 'lucide-react';

interface ActionReasonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  action: 'block' | 'remove';
  doctorName: string; // Keeping the prop name for backwards compatibility
  doctorEmail: string; // Keeping the prop name for backwards compatibility
  userType?: 'doctor' | 'patient'; // Optional, defaults to 'doctor'
}

export const ActionReasonModal: React.FC<ActionReasonModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  action,
  doctorName,
  doctorEmail,
  userType = 'doctor' // Default to 'doctor' for backwards compatibility
}): JSX.Element => {
  const [reason, setReason] = useState('');
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [charCount, setCharCount] = useState(0);

  const maxChars = 500;
  const minChars = 20;

  // Predefined reasons for blocking doctors
  const blockDoctorReasons = [
    { value: 'professional-conduct', label: 'Violation of Professional Conduct Guidelines', text: 'This doctor has violated professional conduct guidelines. Their behavior does not meet the standards expected of medical professionals on our platform.' },
    { value: 'inappropriate-communication', label: 'Inappropriate Communication with Patients', text: 'This doctor has engaged in inappropriate communication with patients, which violates our platform policies and professional ethics guidelines.' },
    { value: 'missing-certifications', label: 'Failure to Maintain Required Certifications', text: 'This doctor has failed to maintain or provide proof of required medical certifications and licenses necessary to practice on our platform.' },
    { value: 'missed-appointments', label: 'Repeated Missed Appointments', text: 'This doctor has repeatedly missed scheduled appointments without proper notice, affecting patient care and platform reliability.' },
    { value: 'patient-complaints', label: 'Multiple Patient Complaints', text: 'This doctor has received multiple complaints from patients regarding quality of care, unprofessional behavior, or service issues.' },
    { value: 'unprofessional-behavior', label: 'Unprofessional Behavior', text: 'This doctor has demonstrated unprofessional behavior that is inconsistent with medical ethics and our platform standards.' },
    { value: 'quality-concerns', label: 'Medical Quality Concerns', text: 'There are concerns about the quality of medical advice and treatment provided by this doctor, requiring immediate review and suspension.' },
    { value: 'custom', label: 'Other (Specify Custom Reason)', text: '' }
  ];

  // Predefined reasons for removing doctors
  const removeDoctorReasons = [
    { value: 'fraudulent-credentials', label: 'Fraudulent Credentials or Qualifications', text: 'This doctor has provided fraudulent or falsified credentials, medical licenses, or qualifications. This is a serious violation requiring permanent account removal.' },
    { value: 'serious-misconduct', label: 'Serious Professional Misconduct', text: 'This doctor has engaged in serious professional misconduct or ethical violations that warrant permanent removal from the platform.' },
    { value: 'repeated-violations', label: 'Repeated Policy Violations Despite Warnings', text: 'This doctor has repeatedly violated platform policies despite multiple warnings and temporary suspensions, demonstrating unwillingness to comply with our standards.' },
    { value: 'legal-issues', label: 'Legal or Regulatory Compliance Issues', text: 'This doctor has legal or regulatory compliance issues that make their continued presence on the platform a liability and risk.' },
    { value: 'malpractice', label: 'Confirmed Malpractice or Patient Safety Concerns', text: 'There are confirmed cases of malpractice or serious patient safety concerns involving this doctor that require permanent removal to protect patients.' },
    { value: 'license-revoked', label: 'Medical License Revoked or Suspended', text: 'This doctor\'s medical license has been revoked or suspended by regulatory authorities, making them ineligible to practice on our platform.' },
    { value: 'doctor-request', label: 'Account Deletion Requested by Doctor', text: 'This doctor has formally requested permanent deletion of their account and all associated data from our platform.' },
    { value: 'custom', label: 'Other (Specify Custom Reason)', text: '' }
  ];

  // Predefined reasons for blocking patients
  const blockPatientReasons = [
    { value: 'community-guidelines', label: 'Violation of Community Guidelines', text: 'This patient has violated our community guidelines through inappropriate behavior or communication on the platform.' },
    { value: 'inappropriate-behavior', label: 'Inappropriate Behavior or Communication', text: 'This patient has engaged in inappropriate behavior or communication with healthcare providers or other users.' },
    { value: 'repeated-violations', label: 'Repeated Policy Violations', text: 'This patient has repeatedly violated platform policies despite warnings and previous restrictions.' },
    { value: 'service-misuse', label: 'Misuse of Platform Services', text: 'This patient has misused platform services, including abuse of appointment booking, consultation features, or other resources.' },
    { value: 'custom', label: 'Other (Specify Custom Reason)', text: '' }
  ];

  // Predefined reasons for removing patients
  const removePatientReasons = [
    { value: 'serious-violations', label: 'Serious Policy Violations', text: 'This patient has committed serious violations of our terms of service that warrant permanent account removal.' },
    { value: 'fraudulent-activity', label: 'Fraudulent Activity', text: 'This patient has engaged in fraudulent activity or identity misrepresentation on our platform.' },
    { value: 'repeated-misconduct', label: 'Repeated Misconduct Despite Warnings', text: 'This patient has repeatedly engaged in misconduct despite multiple warnings and temporary suspensions.' },
    { value: 'legal-safety', label: 'Legal or Safety Concerns', text: 'There are legal or safety concerns associated with this patient that require permanent removal from the platform.' },
    { value: 'patient-request', label: 'Account Deletion Requested by Patient', text: 'This patient has formally requested permanent deletion of their account and all associated data.' },
    { value: 'custom', label: 'Other (Specify Custom Reason)', text: '' }
  ];

  const predefinedReasons = 
    action === 'block' 
      ? (userType === 'doctor' ? blockDoctorReasons : blockPatientReasons)
      : (userType === 'doctor' ? removeDoctorReasons : removePatientReasons);

  const handleReasonSelect = (value: string) => {
    setSelectedReason(value);
    const selected = predefinedReasons.find(r => r.value === value);
    if (selected && selected.text) {
      setReason(selected.text);
      setCharCount(selected.text.length);
      setCustomReason('');
    } else {
      // Custom reason selected
      setReason('');
      setCharCount(0);
    }
  };

  const handleCustomReasonChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    if (text.length <= maxChars) {
      setCustomReason(text);
      setReason(text);
      setCharCount(text.length);
    }
  };

  const handleConfirm = async () => {
    if (reason.trim().length < minChars) {
      return;
    }

    setIsLoading(true);
    try {
      await onConfirm(reason.trim());
      setReason('');
      setSelectedReason('');
      setCustomReason('');
      setCharCount(0);
      onClose();
    } catch (error) {
      console.error('Action failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setReason('');
      setSelectedReason('');
      setCustomReason('');
      setCharCount(0);
      onClose();
    }
  };

  const isValid = reason.trim().length >= minChars;

  const userTypeLabel = userType === 'doctor' ? 'Doctor' : 'Patient';
  const userTypeDescription = userType === 'doctor' 
    ? 'provide consultations' 
    : 'use our services';

  const actionConfig = {
    block: {
      title: `Block ${userTypeLabel}`,
      description: `This ${userType} will no longer be able to access their account or ${userTypeDescription}.`,
      icon: Ban,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
      borderColor: 'border-yellow-200',
      buttonColor: 'bg-yellow-600 hover:bg-yellow-700',
      placeholder: userType === 'doctor'
        ? 'Example: Violation of professional conduct guidelines, inappropriate communication with patients, or failure to maintain required certifications...'
        : 'Example: Violation of community guidelines, inappropriate behavior, or repeated policy violations...'
    },
    remove: {
      title: `Remove ${userTypeLabel}`,
      description: `This action will permanently delete the ${userType}'s account and all associated data. This cannot be undone.`,
      icon: Trash2,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      borderColor: 'border-red-200',
      buttonColor: 'bg-red-600 hover:bg-red-700',
      placeholder: userType === 'doctor'
        ? 'Example: Fraudulent credentials, repeated violations of platform policies, or serious professional misconduct...'
        : 'Example: Serious policy violations, fraudulent activity, or repeated misconduct...'
    }
  };

  const config = actionConfig[action];
  const Icon = config.icon;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[650px] max-h-[95vh] overflow-hidden flex flex-col p-0">
        {/* Header Section with Gradient Background */}
        <div className={`relative overflow-hidden ${config.bgColor} border-b-2 ${config.borderColor}`}>
          <div className="absolute inset-0 bg-gradient-to-br from-white/50 to-transparent" />
          <DialogHeader className="relative p-6 pb-5">
            <div className="flex items-start gap-4">
              <motion.div 
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", duration: 0.6 }}
                className={`p-3.5 rounded-2xl ${config.bgColor} border-2 ${config.borderColor} shadow-lg`}
              >
                <Icon className={`h-7 w-7 ${config.color}`} />
              </motion.div>
              <div className="flex-1 pt-1">
                <DialogTitle className="text-2xl sm:text-3xl font-bold mb-2 tracking-tight">
                  {config.title}
                </DialogTitle>
                <DialogDescription className="text-sm sm:text-base leading-relaxed">
                  {config.description}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 px-6 py-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-5"
          >
            {/* Doctor Info Card - Enhanced */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 p-4 sm:p-5 rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-sm"
            >
              <h4 className="font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Target {userTypeLabel}</h4>
              <div className="space-y-2">
                <p className="font-bold text-xl sm:text-2xl text-slate-900 dark:text-slate-100">{doctorName}</p>
                <div className="flex items-center gap-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                  <Mail className="h-4 w-4 flex-shrink-0" />
                  <span className="break-all">{doctorEmail}</span>
                </div>
              </div>
            </motion.div>

            {/* Warning Alert - Enhanced */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
              className={`flex items-start gap-3 p-4 rounded-xl border-2 ${config.borderColor} ${config.bgColor} shadow-sm`}
            >
              <AlertTriangle className={`h-5 w-5 ${config.color} flex-shrink-0 mt-0.5`} />
              <div className="text-sm flex-1">
                <p className="font-semibold mb-1.5 text-base">Email Notification Will Be Sent</p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  An automated email with your reason will be sent to the {userType} at{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">{doctorEmail}</span>
                </p>
              </div>
            </motion.div>

            {/* Reason Input - Enhanced */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="space-y-4"
            >
              {/* Reason Selection Dropdown */}
              <div className="space-y-3">
                <Label htmlFor="reason-select" className="text-base sm:text-lg font-semibold flex items-center gap-2">
                  Select Reason
                  <span className="text-red-500">*</span>
                </Label>
                <Select value={selectedReason} onValueChange={handleReasonSelect}>
                  <SelectTrigger className="w-full text-base py-6 focus:ring-2 focus:ring-offset-2">
                    <SelectValue placeholder="Choose a reason from the list..." />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {predefinedReasons.map((reasonOption) => (
                      <SelectItem 
                        key={reasonOption.value} 
                        value={reasonOption.value}
                        className="py-3 cursor-pointer"
                      >
                        <div className="flex items-start gap-2">
                          {reasonOption.value !== 'custom' && (
                            <CheckCircle2 className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                          )}
                          <span className="text-sm font-medium">{reasonOption.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Show predefined reason text if selected (and not custom) */}
              {selectedReason && selectedReason !== 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 p-4 rounded-xl border-2 border-green-200 dark:border-green-800"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-sm text-green-700 dark:text-green-300 mb-2">
                        Selected Reason (Will be sent in email):
                      </h4>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {reason}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Show custom textarea if "Other" is selected */}
              {selectedReason === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <Label htmlFor="custom-reason" className="text-base font-semibold flex items-center gap-2">
                      Enter Custom Reason
                      <span className="text-red-500">*</span>
                    </Label>
                    <motion.span 
                      animate={{ 
                        scale: charCount >= maxChars ? [1, 1.1, 1] : 1,
                        color: charCount >= maxChars ? '#ef4444' : charCount >= maxChars * 0.9 ? '#eab308' : undefined
                      }}
                      className={`text-sm font-medium px-2.5 py-1 rounded-full ${
                        charCount >= maxChars 
                          ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' 
                          : charCount >= maxChars * 0.9 
                          ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {charCount}/{maxChars}
                    </motion.span>
                  </div>
                  
                  <Textarea
                    id="custom-reason"
                    value={customReason}
                    onChange={handleCustomReasonChange}
                    placeholder="Please provide a detailed explanation for this action. This will be sent to the user via email."
                    className="min-h-[160px] sm:min-h-[180px] resize-none text-base leading-relaxed focus:ring-2 focus:ring-offset-2 transition-all"
                    disabled={isLoading}
                  />
                  
                  <div className="flex items-center justify-between text-sm flex-wrap gap-2">
                    <motion.span 
                      animate={{ opacity: isValid ? 1 : 0.7 }}
                      className={`flex items-center gap-1.5 font-medium ${
                        isValid 
                          ? 'text-green-600 dark:text-green-400' 
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isValid ? (
                        <>
                          <span className="text-lg">✓</span> Reason is valid
                        </>
                      ) : (
                        `Minimum ${minChars} characters required`
                      )}
                    </motion.span>
                    {!isValid && charCount > 0 && (
                      <motion.span 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="text-slate-500 dark:text-slate-400"
                      >
                        {minChars - charCount} more needed
                      </motion.span>
                    )}
                  </div>
                </motion.div>
              )}
            </motion.div>

            {/* Preview Card - Enhanced */}
            <AnimatePresence mode="wait">
              {isValid && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-5 rounded-xl border-2 border-blue-200 dark:border-blue-800 shadow-sm"
                >
                  <h4 className="font-semibold text-sm text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Email Preview
                  </h4>
                  <div className="text-sm space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                      <strong className="text-slate-700 dark:text-slate-300 min-w-[60px]">To:</strong>
                      <span className="text-slate-600 dark:text-slate-400 break-all">{doctorEmail}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                      <strong className="text-slate-700 dark:text-slate-300 min-w-[60px]">Subject:</strong>
                      <span className="text-slate-600 dark:text-slate-400">
                        Important: Account {action === 'block' ? 'Suspended' : 'Removed'} - CareAI
                      </span>
                    </div>
                    <div className="mt-3 p-4 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-inner">
                      <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{reason}</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Footer with Actions */}
        <div className="border-t bg-slate-50 dark:bg-slate-900 px-6 py-4">
          <DialogFooter className="gap-3 sm:gap-2">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
              className="w-full sm:w-auto order-2 sm:order-1 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!isValid || isLoading}
              className={`w-full sm:w-auto order-1 sm:order-2 ${config.buttonColor} text-white shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                  Processing...
                </>
              ) : (
                <>
                  <Icon className="h-4 w-4 mr-2" />
                  Confirm {action === 'block' ? 'Block' : 'Remove'}
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};
