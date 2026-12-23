import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';
import ReviewSystem from '@/components/ReviewSystem';
import {
  MessageSquare,
  Users,
  Camera,
  Shield,
  ArrowRight,
  Brain,
  Stethoscope,
  Heart,
} from 'lucide-react';
import heroImage from '@/assets/hero-medical-ai.jpg';

const Landing: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const features = [
    {
      icon: Brain,
      title: "AI Symptom Chatbot",
      description: "Describe your symptoms and get AI-powered health insights and condition predictions."
    },
    {
      icon: Users,
      title: "Verified Doctors",
      description: "Connect with qualified doctors from our trusted platform for professional consultations."
    },
    {
      icon: Camera,
      title: "Skin Disease Prediction",
      description: "Upload skin photos for instant AI analysis and dermatological insights."
    },
    {
      icon: Shield,
      title: "Secure & Private",
      description: "Your health data is encrypted and protected with enterprise-grade security."
    }
  ];


  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative py-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-hero opacity-5"></div>
        <div className="container-medical relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7 }}
              className="space-y-8"
            >
              <div className="space-y-4">
                <motion.h1 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-4xl md:text-6xl font-bold leading-tight"
                >
                  AI-Powered{' '}
                  <span className="bg-gradient-hero bg-clip-text text-transparent">
                    Symptom Checker
                  </span>{' '}
                  with Skin Disease Prediction
                </motion.h1>
                
                <motion.p 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-lg text-muted-foreground max-w-2xl"
                >
                  Check your symptoms with AI, connect with trusted doctors on our platform, 
                  and upload skin images for instant predictions. Your health, simplified.
                </motion.p>
              </div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="flex flex-col sm:flex-row gap-4"
              >
                <Button 
                  variant="medical" 
                  size="lg"
                  onClick={() => {
                    if (user) {
                      // Route based on user role
                      if (user.role === 'patient') {
                        navigate('/patient/symptom-checker');
                      } else if (user.role === 'doctor') {
                        navigate('/doctor/symptom-checker');
                      } else if (user.role === 'admin') {
                        navigate('/admin/dashboard');
                      }
                    } else {
                      navigate('/login');
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <MessageSquare className="h-5 w-5" />
                  {user?.role === 'doctor' ? 'Clinical AI Assistant' : user?.role === 'admin' ? 'Go to Dashboard' : 'Start Symptom Check'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                
                <Button 
                  variant="medical-outline" 
                  size="lg"
                  onClick={() => {
                    if (user) {
                      // Route based on user role
                      if (user.role === 'patient') {
                        navigate('/patient/doctors');
                      } else if (user.role === 'doctor') {
                        navigate('/doctor/patients');
                      } else if (user.role === 'admin') {
                        navigate('/admin/doctors');
                      }
                    } else {
                      navigate('/login');
                    }
                  }}
                >
                  {user?.role === 'doctor' ? 'View Patients' : user?.role === 'admin' ? 'Manage Doctors' : 'Consult a Doctor'}
                </Button>
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="relative"
            >
              <motion.div
                animate={{
                  y: [0, -15, 0],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="relative rounded-3xl overflow-hidden shadow-medical-strong"
              >
                <img 
                  src={heroImage} 
                  alt="AI Healthcare Technology" 
                  className="w-full h-auto"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent"></div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="container-medical">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Complete Healthcare Solution
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need for intelligent healthcare management and expert consultations
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="medical-card h-full hover:scale-105 cursor-pointer">
                  <CardContent className="p-6 text-center">
                    <div className="bg-gradient-hero p-3 rounded-xl w-fit mx-auto mb-4">
                      <feature.icon className="h-6 w-6 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                    <p className="text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-gradient-subtle">
        <div className="container-medical">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-lg text-muted-foreground">Simple steps to better health</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              {
                step: "1",
                title: "Describe Symptoms",
                description: "Chat with our AI about your symptoms and health concerns",
                icon: MessageSquare
              },
              {
                step: "2", 
                title: "Get AI Analysis",
                description: "Receive intelligent predictions and personalized health insights",
                icon: Brain
              },
              {
                step: "3",
                title: "Connect with Doctor",
                description: "Book consultations with verified doctors from our platform",
                icon: Stethoscope
              }
            ].map((step, index) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.2 }}
                className="text-center"
              >
                <div className="relative mb-6">
                  <div className="bg-gradient-hero p-4 rounded-full w-20 h-20 mx-auto flex items-center justify-center">
                    <step.icon className="h-8 w-8 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 bg-accent text-white text-sm font-bold w-8 h-8 rounded-full flex items-center justify-center">
                    {step.step}
                  </div>
                </div>
                <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
                <p className="text-muted-foreground">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <ReviewSystem />

      {/* CTA Section */}
      <section className="py-20 bg-gradient-hero relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-secondary/20"></div>
        <div className="container-medical relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center text-white"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Take Control of Your Health?
            </h2>
            <p className="text-lg mb-8 opacity-90 max-w-2xl mx-auto">
              Join thousands of users who trust CareAI for intelligent health insights and expert medical consultations.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                variant="medical-outline" 
                size="lg"
                onClick={() => navigate('/signup')}
                className="bg-white/10 border-white text-white hover:bg-white hover:text-primary"
              >
                Get Started Free
              </Button>
              <Button 
                variant="ghost" 
                size="lg"
                onClick={() => {
                  if (user) {
                    // Route based on user role
                    if (user.role === 'patient') {
                      navigate('/patient/symptom-checker');
                    } else if (user.role === 'doctor') {
                      navigate('/doctor/symptom-checker');
                    } else if (user.role === 'admin') {
                      navigate('/admin/dashboard');
                    }
                  } else {
                    navigate('/login');
                  }
                }}
                className="text-white hover:bg-white/20"
              >
                {user?.role === 'doctor' ? 'Clinical AI Assistant' : user?.role === 'admin' ? 'Go to Dashboard' : 'Try Symptom Checker'}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-12">
        <div className="container-medical">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="bg-gradient-hero p-2 rounded-xl">
                  <Heart className="h-5 w-5 text-white" />
                </div>
                <span className="text-lg font-bold">CareAI</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Intelligent healthcare solutions powered by AI for better patient outcomes.
              </p>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold">Product</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Symptom Checker</p>
                <p>Skin Prediction</p>
                <p>Doctor Network</p>
                <p>Health Insights</p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold">Company</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>About Us</p>
                <p>Careers</p>
                <p>Press</p>
                <p>Contact</p>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold">Legal</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Privacy Policy</p>
                <p>Terms of Service</p>
                <p>Cookie Policy</p>
                <p>HIPAA Compliance</p>
              </div>
            </div>
          </div>

          <div className="border-t border-border mt-8 pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2024 CareAI. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;