import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Users, Shield, Zap } from 'lucide-react';

const About: React.FC = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: Heart,
      title: 'AI-Powered Healthcare',
      description: 'Advanced AI technology to provide accurate symptom analysis and health insights.'
    },
    {
      icon: Users,
      title: 'Expert Doctors',
      description: 'Connect with qualified healthcare professionals from our verified network.'
    },
    {
      icon: Shield,
      title: 'Secure & Private',
      description: 'Your health data is protected with enterprise-grade security measures.'
    },
    {
      icon: Zap,
      title: 'Instant Results',
      description: 'Get immediate health insights and doctor recommendations powered by AI.'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="container-medical py-8">
        <Button
          variant="ghost"
          onClick={() => navigate('/')}
          className="flex items-center space-x-2 mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
            About <span className="bg-gradient-hero bg-clip-text text-transparent">CareAI</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Revolutionizing healthcare with AI-powered symptom checking, skin disease prediction, 
            and seamless doctor consultations.
          </p>
        </motion.div>

        {/* Mission Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-16"
        >
          <Card className="medical-card">
            <CardContent className="p-8 md:p-12">
              <h2 className="text-3xl font-bold text-center mb-8">Our Mission</h2>
              <p className="text-lg text-muted-foreground text-center leading-relaxed">
                At CareAI, we believe healthcare should be accessible, intelligent, and personal. 
                Our mission is to bridge the gap between patients and healthcare providers using 
                cutting-edge AI technology, making quality healthcare guidance available 24/7 
                to everyone, everywhere.
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Features Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16"
        >
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Card key={index} className="medical-card hover:shadow-medical-medium transition-medical">
                <CardContent className="p-6 text-center">
                  <div className="bg-gradient-primary p-3 rounded-xl w-fit mx-auto mb-4">
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            );
          })}
        </motion.div>

        {/* Team Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl font-bold mb-8">Why Choose CareAI?</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <div className="text-4xl font-bold text-primary">24/7</div>
              <h3 className="text-xl font-semibold">Always Available</h3>
              <p className="text-muted-foreground">
                Get health insights and doctor recommendations anytime, anywhere.
              </p>
            </div>
            <div className="space-y-4">
              <div className="text-4xl font-bold text-secondary">500+</div>
              <h3 className="text-xl font-semibold">Verified Doctors</h3>
              <p className="text-muted-foreground">
                Connect with qualified healthcare professionals in our network.
              </p>
            </div>
            <div className="space-y-4">
              <div className="text-4xl font-bold text-accent">95%</div>
              <h3 className="text-xl font-semibold">Accuracy Rate</h3>
              <p className="text-muted-foreground">
                High precision AI models for reliable health assessments.
              </p>
            </div>
          </div>
        </motion.div>

        {/* CTA Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-center"
        >
          <Card className="medical-card bg-gradient-primary text-white">
            <CardContent className="p-12">
              <h2 className="text-3xl font-bold mb-4">Ready to Get Started?</h2>
              <p className="text-lg mb-8 opacity-90">
                Join thousands of users who trust CareAI for their healthcare needs.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  variant="secondary" 
                  size="lg"
                  onClick={() => navigate('/signup')}
                >
                  Sign Up Today
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-primary"
                  onClick={() => navigate('/features')}
                >
                  Learn More
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default About;