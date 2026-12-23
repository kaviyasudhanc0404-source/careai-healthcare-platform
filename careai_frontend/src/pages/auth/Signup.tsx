import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { Heart, Mail, Lock, User, Stethoscope, ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import GoogleAuthButton from '@/components/GoogleAuthButton';
import { usePublicSettings, describePasswordRules } from '@/hooks/usePublicSettings';
import { z } from 'zod';

// Validation Schema with specific rules
const signupSchema = z.object({
  username: z.string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must not exceed 20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscore")
    .refine((val) => !val.includes(' '), "Username cannot contain spaces"),
  email: z.string()
    .min(1, "Email is required")
    .email("Invalid email format")
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,}@[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Email must be valid (e.g., name@example.com, minimum 3 characters before @)"
    )
    .refine(
      (val) => {
        const localPart = val.split('@')[0];
        return localPart && localPart.length >= 3;
      },
      "Email must have at least 3 characters before @"
    ),
  password: z.string().min(1, "Password is required"),
  confirmPassword: z.string(),
  role: z.enum(['patient', 'doctor'])
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const Signup: React.FC = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'patient' as 'patient' | 'doctor',
    specialization: '',
    experience: '',
    fee: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const { signup, isLoading } = useAuth();
  const navigate = useNavigate();
  const settings = usePublicSettings();

  // Password rules set by the admin (Admin -> Settings -> Password rules)
  const rules = settings?.passwordRules;
  const pwd = formData.password;
  const passwordChecks = rules
    ? [
        { label: `At least ${rules.minLength} characters`, ok: pwd.length >= rules.minLength },
        rules.requireUppercase && { label: 'An uppercase letter', ok: /[A-Z]/.test(pwd) },
        rules.requireNumbers && { label: 'A number', ok: /\d/.test(pwd) },
        rules.requireSymbols && { label: 'A symbol (e.g. @ # $ !)', ok: /[^A-Za-z0-9]/.test(pwd) },
      ].filter(Boolean) as { label: string; ok: boolean }[]
    : [];
  const registrationOpen = {
    patient: settings?.allowUserRegistration ?? true,
    doctor: settings?.allowDoctorRegistration ?? true,
  };

  // Enhanced password strength calculation
  const getPasswordStrength = (pwd: string): { level: number; label: string; color: string } => {
    if (!pwd) return { level: 0, label: '', color: '' };
    
    // 🔴 Weak: <6 chars OR only letters OR only numbers
    if (pwd.length < 6) {
      return { level: 1, label: 'Weak', color: 'bg-red-500' };
    }
    
    const hasLetters = /[a-zA-Z]/.test(pwd);
    const hasNumbers = /\d/.test(pwd);
    const hasUppercase = /[A-Z]/.test(pwd);
    const hasLowercase = /[a-z]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
    
    // Only letters OR only numbers = Weak
    if ((hasLetters && !hasNumbers && !hasSpecial) || (!hasLetters && hasNumbers && !hasSpecial)) {
      return { level: 1, label: 'Weak', color: 'bg-red-500' };
    }
    
    // 🟢 Strong: ≥8 chars + uppercase + lowercase + numbers + special
    if (pwd.length >= 8 && hasUppercase && hasLowercase && hasNumbers && hasSpecial) {
      return { level: 3, label: 'Strong', color: 'bg-green-500' };
    }
    
    // 🟡 Medium: ≥6 chars + letters + numbers
    if (pwd.length >= 6 && hasLetters && hasNumbers) {
      return { level: 2, label: 'Medium', color: 'bg-yellow-500' };
    }
    
    // Default to Weak
    return { level: 1, label: 'Weak', color: 'bg-red-500' };
  };

  const passwordStrength = getPasswordStrength(formData.password);

  const handleInputChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate with Zod
    try {
      signupSchema.parse(formData);
      setErrors({});
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        error.errors.forEach(err => {
          if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
        });
        setErrors(fieldErrors);
        
        // Show toast with validation errors
        const firstError = error.errors[0];
        toast.error("Validation Failed", { description: firstError.message });
        return;
      }
    }
    
    if (!registrationOpen[formData.role]) {
      toast.error("Registration closed", { description: `${formData.role === 'doctor' ? 'Doctor' : 'Patient'} registration is currently closed.` });
      return;
    }
    if (rules && passwordChecks.some((c) => !c.ok)) {
      const message = `Password must contain ${describePasswordRules(rules)}`;
      setErrors({ password: message });
      toast.error("Weak password", { description: message });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrors({ confirmPassword: "Passwords don't match" });
      toast.error("Password mismatch", { description: "Please ensure both passwords match." });
      return;
    }

    try {
      const userData = {
        name: formData.username,
        email: formData.email,
        username: formData.username,
        password: formData.password,
        role: formData.role,
        ...(formData.role === 'doctor' && {
          specialization: formData.specialization,
          experience: parseInt(formData.experience) || 0,
          fee: parseInt(formData.fee) || 0,
        })
      };

      await signup(userData);
      
      toast.success("Account created!", { description: "Welcome to CareAI. Your account has been created successfully." });
      
      // Redirect based on role
      if (formData.role === 'doctor') {
        navigate('/doctor/dashboard');
      } else {
        navigate('/patient/dashboard');
      }
    } catch (error: any) {
      console.error('Signup error:', error);
      
      const errorTitle = "Signup Failed";
      const errorDescription = error?.message || "Please try again with different information.";
      toast.error(errorTitle, { description: errorDescription, duration: 5000 });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle flex items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Back Button */}
        <div className="mb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </div>

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center space-x-2 group">
            <div className="bg-gradient-hero p-3 rounded-xl group-hover:scale-110 transition-bounce">
              <Heart className="h-8 w-8 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-hero bg-clip-text text-transparent">
              CareAI
            </span>
          </Link>
        </div>

        <Card className="medical-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Create Account</CardTitle>
            <CardDescription>Join CareAI and start your health journey</CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Role Selection */}
              <div className="space-y-2">
                <Label htmlFor="role">I am a</Label>
                <Select 
                  value={formData.role} 
                  onValueChange={(value: 'patient' | 'doctor') => 
                    setFormData(prev => ({ ...prev, role: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="patient" disabled={!registrationOpen.patient}>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Patient{!registrationOpen.patient && ' (registration closed)'}
                      </div>
                    </SelectItem>
                    <SelectItem value="doctor" disabled={!registrationOpen.doctor}>
                      <div className="flex items-center gap-2">
                        <Stethoscope className="h-4 w-4" />
                        Healthcare Provider{!registrationOpen.doctor && ' (registration closed)'}
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Username */}
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    autoFocus
                    id="username"
                    placeholder="Choose a username (3-20 chars, letters/numbers/_)"
                    value={formData.username}
                    onChange={handleInputChange('username')}
                    className={`pl-10 ${errors.username ? 'border-destructive' : ''}`}
                    required
                  />
                </div>
                <div className="flex items-start gap-1 text-xs">
                  {!errors.username && formData.username && (
                    <CheckCircle2 className="h-3 w-3 text-green-500 mt-0.5" />
                  )}
                  {errors.username && (
                    <XCircle className="h-3 w-3 text-destructive mt-0.5" />
                  )}
                  <p className={errors.username ? "text-destructive" : "text-muted-foreground"}>
                    {errors.username || "3-20 characters, letters, numbers, underscore only"}
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="john.doe@example.com (min 3 chars before @)"
                    value={formData.email}
                    onChange={handleInputChange('email')}
                    className={`pl-10 ${errors.email ? 'border-destructive' : ''}`}
                    required
                  />
                </div>
                {errors.email && (
                  <div className="flex items-start gap-1 text-xs text-destructive">
                    <XCircle className="h-3 w-3 mt-0.5" />
                    <p>{errors.email}</p>
                  </div>
                )}
                {!errors.email && formData.email && (
                  <p className="text-xs text-muted-foreground">
                    ✓ Examples: john.doe@gmail.com, user123@example.com
                  </p>
                )}
              </div>

              {/* Doctor-specific fields */}
              {formData.role === 'doctor' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="specialization">Specialization</Label>
                    <Select 
                      value={formData.specialization} 
                      onValueChange={(value) => 
                        setFormData(prev => ({ ...prev, specialization: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select specialization" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="General Medicine">General Medicine</SelectItem>
                        <SelectItem value="Anesthesiology">Anesthesiology</SelectItem>
                        <SelectItem value="Cardiology">Cardiology</SelectItem>
                        <SelectItem value="Dermatology">Dermatology</SelectItem>
                        <SelectItem value="Emergency Medicine">Emergency Medicine</SelectItem>
                        <SelectItem value="Endocrinology">Endocrinology</SelectItem>
                        <SelectItem value="Family Medicine">Family Medicine</SelectItem>
                        <SelectItem value="Gastroenterology">Gastroenterology</SelectItem>
                        <SelectItem value="Geriatrics">Geriatrics</SelectItem>
                        <SelectItem value="Hematology">Hematology</SelectItem>
                        <SelectItem value="Infectious Disease">Infectious Disease</SelectItem>
                        <SelectItem value="Internal Medicine">Internal Medicine</SelectItem>
                        <SelectItem value="Nephrology">Nephrology</SelectItem>
                        <SelectItem value="Neurology">Neurology</SelectItem>
                        <SelectItem value="Neurosurgery">Neurosurgery</SelectItem>
                        <SelectItem value="Obstetrics and Gynecology">Obstetrics and Gynecology</SelectItem>
                        <SelectItem value="Oncology">Oncology</SelectItem>
                        <SelectItem value="Ophthalmology">Ophthalmology</SelectItem>
                        <SelectItem value="Orthopedics">Orthopedics</SelectItem>
                        <SelectItem value="Otolaryngology (ENT)">Otolaryngology (ENT)</SelectItem>
                        <SelectItem value="Pathology">Pathology</SelectItem>
                        <SelectItem value="Pediatrics">Pediatrics</SelectItem>
                        <SelectItem value="Physical Medicine and Rehabilitation">Physical Medicine and Rehabilitation</SelectItem>
                        <SelectItem value="Plastic Surgery">Plastic Surgery</SelectItem>
                        <SelectItem value="Psychiatry">Psychiatry</SelectItem>
                        <SelectItem value="Pulmonology">Pulmonology</SelectItem>
                        <SelectItem value="Radiology">Radiology</SelectItem>
                        <SelectItem value="Rheumatology">Rheumatology</SelectItem>
                        <SelectItem value="Sports Medicine">Sports Medicine</SelectItem>
                        <SelectItem value="Surgery">Surgery</SelectItem>
                        <SelectItem value="Urology">Urology</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="experience">Experience (years)</Label>
                      <Input
                        id="experience"
                        type="number"
                        placeholder="5"
                        min="0"
                        max="50"
                        value={formData.experience}
                        onChange={handleInputChange('experience')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fee">Consultation Fee ($)</Label>
                      <Input
                        id="fee"
                        type="number"
                        placeholder="100"
                        min="0"
                        value={formData.fee}
                        onChange={handleInputChange('fee')}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="Create strong password"
                    value={formData.password}
                    onChange={handleInputChange('password')}
                    className={`pl-10 ${errors.password ? 'border-destructive' : ''}`}
                    required
                  />
                </div>
                {formData.password && (
                  <div className="space-y-2">
                    {/* Password Strength Bar */}
                    <div className="flex gap-1">
                      {[1, 2, 3].map(i => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded transition-all duration-300 ${
                            passwordStrength.level >= i
                              ? passwordStrength.color
                              : 'bg-muted'
                          }`}
                        />
                      ))}
                    </div>
                    {/* Strength Label */}
                    <div className="flex items-center justify-between">
                      <p className={`text-xs font-medium ${
                        passwordStrength.level === 3 ? 'text-green-600' :
                        passwordStrength.level === 2 ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>
                        {passwordStrength.label} Password
                      </p>
                    </div>
                    {/* Password Requirements (from Admin -> Settings) */}
                    {passwordChecks.length > 0 && (
                      <div className="space-y-1 text-xs">
                        <p className="font-medium text-muted-foreground">Requirements:</p>
                        {passwordChecks.map((check) => (
                          <div key={check.label} className="flex items-center gap-1">
                            {check.ok ? (
                              <CheckCircle2 className="h-3 w-3 text-green-500" />
                            ) : (
                              <XCircle className="h-3 w-3 text-muted-foreground" />
                            )}
                            <span className={check.ok ? 'text-green-600' : 'text-muted-foreground'}>{check.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {errors.password && (
                  <div className="flex items-start gap-1 text-xs text-destructive">
                    <XCircle className="h-3 w-3 mt-0.5" />
                    <p>{errors.password}</p>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Confirm password"
                    value={formData.confirmPassword}
                    onChange={handleInputChange('confirmPassword')}
                    className={`pl-10 ${errors.confirmPassword ? 'border-destructive' : ''}`}
                    required
                  />
                </div>
                {formData.confirmPassword && formData.password === formData.confirmPassword && (
                  <div className="flex items-start gap-1 text-xs text-green-600">
                    <CheckCircle2 className="h-3 w-3 mt-0.5" />
                    <p>Passwords match</p>
                  </div>
                )}
                {errors.confirmPassword && (
                  <div className="flex items-start gap-1 text-xs text-destructive">
                    <XCircle className="h-3 w-3 mt-0.5" />
                    <p>{errors.confirmPassword}</p>
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <Button 
                type="submit" 
                variant="medical" 
                size="lg" 
                className="w-full mt-6"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary-foreground border-t-transparent"></div>
                    Creating account...
                  </div>
                ) : (
                  'Create Account'
                )}
              </Button>
            </form>

            {/* Divider */}
            <div className="my-6 flex items-center gap-4">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Or continue with</span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
            </div>

            {/* Google Sign Up */}
            <GoogleAuthButton role={formData.role} mode="signup" />

            {/* Login Link */}
            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link 
                  to="/login" 
                  className="text-primary hover:text-primary-hover font-medium transition-medical"
                >
                  Sign in here
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default Signup;