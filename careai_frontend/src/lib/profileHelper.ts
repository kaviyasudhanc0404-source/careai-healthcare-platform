// Helper function to check if a user profile is complete
export const isPatientProfileComplete = (user: any): boolean => {
  if (!user) return false;
  
  // Required fields for a complete patient profile
  const requiredFields = [
    'phone',
    'dateOfBirth',
    'gender',
    'address',
  ];
  
  // Check if all required fields are filled
  return requiredFields.every(field => {
    const value = user[field];
    return value !== null && value !== undefined && value !== '';
  });
};

// Get list of missing profile fields
export const getMissingProfileFields = (user: any): string[] => {
  if (!user) return [];
  
  const fieldLabels: Record<string, string> = {
    phone: 'Phone Number',
    dateOfBirth: 'Date of Birth',
    gender: 'Gender',
    address: 'Address',
    bloodType: 'Blood Type',
  };
  
  const missing: string[] = [];
  
  Object.keys(fieldLabels).forEach(field => {
    const value = user[field];
    if (value === null || value === undefined || value === '') {
      missing.push(fieldLabels[field]);
    }
  });
  
  return missing;
};

// Calculate profile completion percentage
export const getProfileCompletionPercentage = (user: any): number => {
  if (!user) return 0;
  
  const allFields = ['phone', 'dateOfBirth', 'gender', 'address', 'bloodType', 'allergies', 'emergencyContact'];
  const filledFields = allFields.filter(field => {
    const value = user[field];
    return value !== null && value !== undefined && value !== '';
  });
  
  return Math.round((filledFields.length / allFields.length) * 100);
};
