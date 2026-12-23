import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { Heart, User, LogOut, Stethoscope, Menu, X, ChevronDown, Microscope } from 'lucide-react';
import SkinDiseasePredictionModal from './SkinDiseasePredictionModal';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAnalyzeDropdownOpen, setIsAnalyzeDropdownOpen] = useState(false);
  const [isSkinPredictionModalOpen, setIsSkinPredictionModalOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="bg-card/80 backdrop-blur-md border-b border-border sticky top-0 z-50"
    >
      <div className="container-medical">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 group">
            <div className="bg-gradient-hero p-2 rounded-xl group-hover:scale-110 transition-bounce">
              <Heart className="h-6 w-6 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-hero bg-clip-text text-transparent">
              CareAI
            </span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-8">
            <Link 
              to="/about" 
              className="text-muted-foreground hover:text-primary transition-medical"
            >
              About
            </Link>
            <Link 
              to="/doctors" 
              className="text-muted-foreground hover:text-primary transition-medical"
            >
              Doctors
            </Link>
            <Link 
              to="/contact" 
              className="text-muted-foreground hover:text-primary transition-medical"
            >
              Contact
            </Link>

            {/* Analyze Dropdown */}
            <div className="relative group">
              <button 
                className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-medical group"
                onMouseEnter={() => setIsAnalyzeDropdownOpen(true)}
                onMouseLeave={() => setIsAnalyzeDropdownOpen(false)}
              >
                Analyze
                <ChevronDown className="h-4 w-4 transition-transform group-hover:rotate-180" />
              </button>

              {/* Dropdown Menu */}
              {isAnalyzeDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onMouseEnter={() => setIsAnalyzeDropdownOpen(true)}
                  onMouseLeave={() => setIsAnalyzeDropdownOpen(false)}
                  className="absolute left-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-lg p-2 z-50"
                >
                  <button
                    onClick={() => {
                      setIsSkinPredictionModalOpen(true);
                      setIsAnalyzeDropdownOpen(false);
                    }}
                    className="w-full flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-medical text-left"
                  >
                    <div className="bg-gradient-hero p-2 rounded-lg mt-0.5">
                      <Microscope className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">Skin Disease Prediction</p>
                      <p className="text-xs text-muted-foreground">AI-powered analysis of skin conditions</p>
                    </div>
                  </button>
                </motion.div>
              )}
            </div>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center space-x-3">
            {user ? (
              <div className="hidden md:flex items-center space-x-3">
                <Link
                  to={user.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'}
                  className="flex items-center space-x-2 p-2 rounded-xl hover:bg-muted transition-medical"
                >
                  {user.role === 'doctor' ? (
                    <Stethoscope className="h-4 w-4 text-primary" />
                  ) : (
                    <User className="h-4 w-4 text-primary" />
                  )}
                  <span className="text-sm font-medium">{user.name}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="hidden md:flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/login')}
                  className="text-primary hover:text-primary-hover"
                >
                  Login
                </Button>
                <Button
                  variant="medical"
                  size="sm"
                  onClick={() => navigate('/signup')}
                >
                  Get Started
                </Button>
              </div>
            )}
            
            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-border bg-card/95 backdrop-blur-md"
          >
            <div className="px-4 py-6 space-y-4">
              {/* Navigation Links */}
              <div className="space-y-3">
                <Link 
                  to="/about" 
                  className="block text-muted-foreground hover:text-primary transition-medical py-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  About
                </Link>
                <Link 
                  to="/doctors" 
                  className="block text-muted-foreground hover:text-primary transition-medical py-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Doctors
                </Link>
                <Link 
                  to="/contact" 
                  className="block text-muted-foreground hover:text-primary transition-medical py-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Contact
                </Link>
                <button
                  onClick={() => {
                    setIsSkinPredictionModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full flex items-start gap-3 p-3 rounded-lg hover:bg-muted transition-medical text-left border border-border mt-2"
                >
                  <div className="bg-gradient-hero p-2 rounded-lg mt-0.5">
                    <Microscope className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground text-sm">Skin Disease Prediction</p>
                    <p className="text-xs text-muted-foreground">AI-powered skin analysis</p>
                  </div>
                </button>
              </div>

              {/* Auth Buttons */}
              <div className="pt-4 border-t border-border">
                {user ? (
                  <div className="space-y-3">
                    <Link
                      to={user.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'}
                      className="flex items-center space-x-2 p-3 rounded-xl hover:bg-muted transition-medical"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {user.role === 'doctor' ? (
                        <Stethoscope className="h-4 w-4 text-primary" />
                      ) : (
                        <User className="h-4 w-4 text-primary" />
                      )}
                      <span className="text-sm font-medium">{user.name}</span>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        handleLogout();
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full justify-start text-muted-foreground hover:text-destructive"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Logout
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigate('/login');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full justify-start text-primary hover:text-primary-hover"
                    >
                      Login
                    </Button>
                    <Button
                      variant="medical"
                      size="sm"
                      onClick={() => {
                        navigate('/signup');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full"
                    >
                      Get Started
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Skin Disease Prediction Modal */}
      <SkinDiseasePredictionModal 
        isOpen={isSkinPredictionModalOpen} 
        onClose={() => setIsSkinPredictionModalOpen(false)} 
      />
    </motion.nav>
  );
};

export default Navbar;