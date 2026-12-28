/** What a patient's profile should hold, with the names shown to the patient */
const FIELDS = {
  phone: 'Phone Number',
  dateOfBirth: 'Date of Birth',
  gender: 'Gender',
  address: 'Address',
  bloodType: 'Blood Type',
  allergies: 'Allergies',
  emergencyContact: 'Emergency Contact',
};
type ProfileField = keyof typeof FIELDS;
type PatientFields = Partial<Record<ProfileField, unknown>> | null | undefined;

const NEEDED: ProfileField[] = ['phone', 'dateOfBirth', 'gender', 'address'];
const WORTH_ASKING: ProfileField[] = [...NEEDED, 'bloodType'];

const isFilled = (user: PatientFields, field: ProfileField) => (user?.[field] ?? '') !== '';

/** Booking needs these */
export const isPatientProfileComplete = (user: PatientFields) => NEEDED.every((field) => isFilled(user, field));

/** Names of the empty fields worth asking for */
export const getMissingProfileFields = (user: PatientFields) => (user ? WORTH_ASKING.filter((field) => !isFilled(user, field)).map((field) => FIELDS[field]) : []);

export const getProfileCompletionPercentage = (user: PatientFields) => {
  const all = Object.keys(FIELDS) as ProfileField[];
  return Math.round((all.filter((field) => isFilled(user, field)).length / all.length) * 100);
};
