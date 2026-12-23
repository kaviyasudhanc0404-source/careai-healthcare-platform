import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';

interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  role: 'patient' | 'doctor' | 'admin';
  superAdmin?: boolean;
  avatar?: string;
  phone?: string;
  specialization?: string;
  experience?: number;
  rating?: number;
  fee?: number;
  createdAt?: string;
  dateOfBirth?: string;
  address?: string;
  bloodType?: string;
  allergies?: string;
  emergencyContact?: string;
  gender?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, role: 'patient' | 'doctor' | 'admin') => Promise<User>;
  signup: (userData: Partial<User> & { password: string }) => Promise<void>;
  loginWithGoogle: (idToken: string, role: 'patient' | 'doctor') => Promise<User>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session (tab-specific)
    const savedUser = sessionStorage.getItem('careai_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setIsLoading(false);
  }, []);

  /** Save the token + user for this browser tab and update the app state */
  const startSession = (token: string, sessionUser: User) => {
    sessionStorage.setItem('careai_token', token);
    sessionStorage.setItem('careai_user', JSON.stringify(sessionUser));
    setUser(sessionUser);
    return sessionUser;
  };

  /** Run an auth request with the loading flag on, then start the session */
  const authenticate = async (path: string, init: RequestInit): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>(path, { method: 'POST', ...init });
      return startSession(res.token, res.user);
    } finally {
      setIsLoading(false);
    }
  };

  // Admins may pick any role on the login form; everyone else must pick their own
  const login = (email: string, password: string, role: 'patient' | 'doctor' | 'admin') =>
    authenticate('/api/auth/login', { body: JSON.stringify({ email, password, role }) });

  const signup = async (userData: Partial<User> & { password: string }) => {
    await authenticate('/api/auth/signup', {
      body: JSON.stringify({
        name: userData.name,
        email: userData.email,
        username: userData.username || userData.name,
        password: userData.password,
        role: userData.role,
        specialization: userData.specialization,
        experience: userData.experience,
        fee: userData.fee,
      }),
    });
  };

  /** Google sign-in / sign-up with a Firebase ID token */
  const loginWithGoogle = (idToken: string, role: 'patient' | 'doctor') =>
    authenticate('/api/auth/google', {
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ role }),
    });

  const logout = () => {
    // Forget the last open AI chat sessions
    localStorage.removeItem('careai_current_session_id');
    localStorage.removeItem('careai_doctor_session_id');
    
    setUser(null);
    sessionStorage.removeItem('careai_user');
    sessionStorage.removeItem('careai_token');
    // Navigate to home page after logout
    window.location.href = '/';
  };

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      sessionStorage.setItem('careai_user', JSON.stringify(updatedUser));
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      signup,
      loginWithGoogle,
      logout,
      updateUser,
      isLoading
    }}>
      {children}
    </AuthContext.Provider>
  );
};