import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

type Role = 'patient' | 'doctor' | 'admin';

/** Renders the nested routes only for a signed-in user with one of these roles */
const RequireRole: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={`/${user.role}/dashboard`} replace />;
  return <Outlet />;
};

export default RequireRole;
