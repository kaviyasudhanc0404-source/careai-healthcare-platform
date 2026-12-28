import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { clearSession, getSavedUser, saveToken, saveUser } from '@/lib/session';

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
  /** Forget the session without leaving the page */
  endSession: () => void;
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
    setUser(getSavedUser());
    setIsLoading(false);
  }, []);

  /** Save the token + user for this browser tab and update the app state */
  const startSession = (token: string, sessionUser: User) => {
    saveToken(token);
    saveUser(sessionUser);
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

  const endSession = () => {
    clearSession();
    setUser(null);
  };

  const logout = () => {
    endSession();
    window.location.href = '/';
  };

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      saveUser(updatedUser);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      signup,
      loginWithGoogle,
      endSession,
      logout,
      updateUser,
      isLoading
    }}>
      {children}
    </AuthContext.Provider>
  );
};
