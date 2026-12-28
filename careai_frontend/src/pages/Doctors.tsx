import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import DoctorDirectory from '@/components/doctors/DoctorDirectory';
import { PageHeader } from '@/components/kit';

const Doctors: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  /** Profiles and booking are part of the patient portal */
  const open = ({ id }: { id: string }) => {
    if (!user) navigate('/login');
    else if (user.role === 'patient') navigate(`/patient/doctor-profile/${id}`);
    else toast.info('Profiles and booking are available to patients');
  };

  return (
    <div className="container-page py-8 sm:py-14">
      <PageHeader title="Find your doctor" description="Every doctor here was approved by our team. Filled days are the ones they work." />
      <DoctorDirectory onView={open} onBook={open} />
    </div>
  );
};

export default Doctors;
