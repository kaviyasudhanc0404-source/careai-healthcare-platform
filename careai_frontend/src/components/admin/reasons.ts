/** Ready-made reasons. The chosen text is emailed to the person, so each one speaks to them. */
export interface Reason { label: string; text: string }

type Action = 'block' | 'remove';
type Kind = 'doctor' | 'patient';

export const REASONS: Record<Kind, Record<Action, Reason[]>> = {
  doctor: {
    block: [
      { label: 'Professional conduct', text: 'Your conduct on the platform does not meet the standards we expect of medical professionals.' },
      { label: 'Messages to patients', text: 'We found inappropriate communication with patients, which our policies and professional ethics do not allow.' },
      { label: 'Certificates missing', text: 'We do not have valid proof of the medical certificates and licences you need to practise on our platform.' },
      { label: 'Missed appointments', text: 'You have repeatedly missed scheduled appointments without notice, which affects patient care.' },
      { label: 'Patient complaints', text: 'We have received several complaints from patients about the care or service they received from you.' },
      { label: 'Quality of care', text: 'There are concerns about the medical advice you have given. Your account is paused while we review them.' },
    ],
    remove: [
      { label: 'False credentials', text: 'The credentials, licences or qualifications you provided are not genuine.' },
      { label: 'Serious misconduct', text: 'We found serious professional misconduct that does not allow you to stay on the platform.' },
      { label: 'Repeated violations', text: 'You have broken our policies repeatedly, despite warnings and earlier suspensions.' },
      { label: 'Licence revoked', text: 'Your medical licence has been revoked or suspended by the authorities, so you can no longer practise on our platform.' },
      { label: 'Patient safety', text: 'There are confirmed patient safety concerns that require us to remove your account.' },
      { label: 'Asked to leave', text: 'You asked us to delete your account and the data that belongs to it.' },
    ],
  },
  patient: {
    block: [
      { label: 'Community guidelines', text: 'Your behaviour or messages on the platform do not follow our community guidelines.' },
      { label: 'Conduct with doctors', text: 'We found inappropriate behaviour or communication with a doctor or another user.' },
      { label: 'Repeated violations', text: 'You have broken our policies repeatedly, despite earlier warnings.' },
      { label: 'Misuse of booking', text: 'Appointments or other services were misused from your account.' },
    ],
    remove: [
      { label: 'Serious violations', text: 'Serious violations of our terms of service require us to remove your account.' },
      { label: 'Fraud', text: 'We found fraudulent activity or a false identity on your account.' },
      { label: 'Repeated misconduct', text: 'Misconduct continued on your account despite several warnings and suspensions.' },
      { label: 'Asked to leave', text: 'You asked us to delete your account and the data that belongs to it.' },
    ],
  },
};
