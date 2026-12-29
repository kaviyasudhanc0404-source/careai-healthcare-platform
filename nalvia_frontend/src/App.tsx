import { Suspense, lazy } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { BrandLoader } from "@/components/brand/Logo";
import { ConfirmHost } from "@/components/kit/confirm";
import NotificationDropdown from "@/components/NotificationDropdown";
import AdminNotificationBell from "@/components/admin/AdminNotificationBell";
import PortalShell from "@/components/shell/PortalShell";
import { useAdminNav, useDoctorNav, usePatientNav } from "@/components/shell/navigation";
import PublicLayout from "@/components/site/PublicLayout";
import ErrorBoundary from "@/components/ErrorBoundary";
import RequireRole from "@/components/RequireRole";
import Landing from "@/pages/Landing";

// Every other page is downloaded only when it is first opened
const Login = lazy(() => import("@/pages/auth/Login"));
const Signup = lazy(() => import("@/pages/auth/Signup"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));
const About = lazy(() => import("@/pages/About"));
const Features = lazy(() => import("@/pages/Features"));
const Doctors = lazy(() => import("@/pages/Doctors"));
const Contact = lazy(() => import("@/pages/Contact"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const PatientDashboard = lazy(() => import("@/pages/patient/PatientDashboard"));
const SymptomChecker = lazy(() => import("@/pages/patient/SymptomCheckerRAG"));
const PatientDoctors = lazy(() => import("@/pages/patient/PatientDoctors"));
const DoctorProfilePublic = lazy(() => import("@/pages/DoctorProfilePublic"));
const SkinPrediction = lazy(() => import("@/pages/patient/SkinPrediction"));
const PatientAppointments = lazy(() => import("@/pages/patient/PatientAppointments"));
const HealthLog = lazy(() => import("@/pages/patient/HealthLog"));
const MedicalDocuments = lazy(() => import("@/pages/patient/MedicalDocuments"));
const PatientProfile = lazy(() => import("@/pages/patient/PatientProfile"));

const DoctorDashboard = lazy(() => import("@/pages/doctor/DoctorDashboard"));
const DoctorProfile = lazy(() => import("@/pages/doctor/DoctorProfile"));
const DoctorAvailability = lazy(() => import("@/pages/doctor/DoctorAvailability"));
const PatientRequests = lazy(() => import("@/pages/doctor/PatientRequests"));
const DoctorAppointments = lazy(() => import("@/pages/doctor/DoctorAppointments"));
const ConsultationLogs = lazy(() => import("@/pages/doctor/ConsultationLogs"));
const DoctorRAGClinicalAssistant = lazy(() => import("@/pages/doctor/DoctorRAGClinicalAssistant"));

const VideoConsultationRoom = lazy(() => import("@/components/video/VideoConsultationRoom"));
const VideoConsultationSummary = lazy(() => import("@/components/video/VideoConsultationSummary"));

const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const DoctorManagement = lazy(() => import("@/pages/admin/DoctorManagement"));
const PatientManagement = lazy(() => import("@/pages/admin/PatientManagement"));
const AppointmentManagement = lazy(() => import("@/pages/admin/AppointmentManagement"));
const AdminRatings = lazy(() => import("@/pages/admin/AdminRatings"));
const NotificationCenter = lazy(() => import("@/pages/admin/NotificationCenter"));
const ReportsAnalytics = lazy(() => import("@/pages/admin/ReportsAnalytics"));
const AdminProfile = lazy(() => import("@/pages/admin/AdminProfile"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));
const AdminCreation = lazy(() => import("@/pages/admin/AdminCreation"));

const App = () => (
  <MotionConfig reducedMotion="user">
    <AuthProvider>
      <TooltipProvider>
        <Sonner />
        <ConfirmHost />
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<BrandLoader full />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<Landing />} />
                  <Route path="about" element={<About />} />
                  <Route path="features" element={<Features />} />
                  <Route path="doctors" element={<Doctors />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="login" element={<Login />} />
                <Route path="signup" element={<Signup />} />
                <Route path="forgot-password" element={<ForgotPassword />} />

                <Route element={<RequireRole roles={['patient']} />}>
                  <Route path="patient" element={<PortalShell useNav={usePatientNav} bell={<NotificationDropdown />} />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<PatientDashboard />} />
                    <Route path="symptom-checker" element={<SymptomChecker />} />
                    <Route path="doctors" element={<PatientDoctors />} />
                    <Route path="doctor-profile/:id" element={<DoctorProfilePublic />} />
                    <Route path="skin-prediction" element={<SkinPrediction />} />
                    <Route path="appointments" element={<PatientAppointments />} />
                    <Route path="health-log" element={<HealthLog />} />
                    <Route path="medical-documents" element={<MedicalDocuments />} />
                    <Route path="profile" element={<PatientProfile />} />
                  </Route>
                </Route>

                <Route element={<RequireRole roles={['doctor']} />}>
                  <Route path="doctor" element={<PortalShell useNav={useDoctorNav} bell={<NotificationDropdown />} />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DoctorDashboard />} />
                    <Route path="profile" element={<DoctorProfile />} />
                    <Route path="availability" element={<DoctorAvailability />} />
                    <Route path="patients" element={<PatientRequests />} />
                    <Route path="appointments" element={<DoctorAppointments />} />
                    <Route path="consultation-logs" element={<ConsultationLogs />} />
                    <Route path="symptom-checker" element={<DoctorRAGClinicalAssistant />} />
                  </Route>
                </Route>

                {/* Video consultation (patient or doctor of the appointment), full screen */}
                <Route element={<RequireRole roles={['patient', 'doctor']} />}>
                  <Route path="video-consultation/:appointmentId" element={<VideoConsultationRoom />} />
                  <Route path="video-consultation/summary/:appointmentId" element={<VideoConsultationSummary />} />
                </Route>

                <Route element={<RequireRole roles={['admin']} />}>
                  <Route path="admin" element={<PortalShell useNav={useAdminNav} bell={<AdminNotificationBell />} />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="doctors" element={<DoctorManagement />} />
                    <Route path="patients" element={<PatientManagement />} />
                    <Route path="appointments" element={<AppointmentManagement />} />
                    <Route path="ratings" element={<AdminRatings />} />
                    <Route path="notifications" element={<NotificationCenter />} />
                    <Route path="reports" element={<ReportsAnalytics />} />
                    <Route path="profile" element={<AdminProfile />} />
                    <Route path="settings" element={<AdminSettings />} />
                    <Route path="create-admin" element={<AdminCreation />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </MotionConfig>
);

export default App;
