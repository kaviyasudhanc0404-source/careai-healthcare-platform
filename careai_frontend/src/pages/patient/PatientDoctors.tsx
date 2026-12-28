import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DoctorDirectory from '@/components/doctors/DoctorDirectory';
import type { Doctor } from '@/components/doctors/doctor';
import BookingDialog from '@/components/patient/BookingDialog';
import { PageHeader } from '@/components/kit';

const PatientDoctors: React.FC = () => {
  const navigate = useNavigate();
  const [booking, setBooking] = useState<Doctor | null>(null);
  return (
    <>
      <PageHeader title="Find a doctor" description="Pick a day to see who works then. Filled days are the ones they work." />
      <DoctorDirectory onView={({ id }) => navigate(`/patient/doctor-profile/${id}`)} onBook={setBooking} />
      {booking && <BookingDialog isOpen onClose={() => setBooking(null)} doctor={booking} />}
    </>
  );
};

export default PatientDoctors;
