import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MessageSquare,
  Camera,
  Users,
  Calendar,
  Shield,
  Zap,
  Brain,
  Stethoscope,
  Clock,
  CheckCircle
} from 'lucide-react';

const Features: React.FC = () => {
  const navigate = useNavigate();

  const mainFeatures = [
    {
      icon: MessageSquare,
      title: 'AI Symptom Checker',
      description: 'Describe your symptoms and get AI-powered health insights with doctor recommendations.',
      features: ['Natural language processing', 'Symptom analysis', 'Doctor matching', '24/7 availability'],
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    },
    {
      icon: Camera,
      title: 'Skin Disease Prediction',
      description: 'Upload skin images for instant AI-powered dermatological analysis and recommendations.',
      features: ['Image analysis', 'Disease prediction', 'Severity assessment', 'Dermatologist referrals'],
      color: 'text-secondary',
      bgColor: 'bg-secondary/10'
    },
    {
      icon: Users,
      title: 'Doctor Network',
      description: 'Connect with verified healthcare professionals from our curated network.',
      features: ['Verified doctors', 'Specialty matching', 'Real-time availability', 'Secure consultations'],
      color: 'text-accent',
      bgColor: 'bg-accent/10'
    }
  ];

  const additionalFeatures = [
    {
      icon: Calendar,
      title: 'Smart Scheduling',
      description: 'Book appointments with recommended doctors based on your symptoms and preferences.'
    },
    {
      icon: Shield,
      title: 'Privacy Protection',
      description: 'Your health data is encrypted and protected with enterprise-grade security.'
    },
    {
      icon: Brain,
      title: 'AI Learning',
      description: 'Our AI continuously learns and improves to provide better health insights.'
    },
    {
      icon: Stethoscope,
      title: 'Expert Reviews',
      description: 'All AI recommendations are validated by medical professionals.'
    },
    {
      icon: Clock,
      title: 'Instant Results',
      description: 'Get immediate health insights and recommendations within seconds.'
    },
    {
      icon: Zap,
      title: 'Emergency Detection',
      description: 'Automatic detection of urgent symptoms with immediate medical guidance.'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="container-medical py-8">
        {/* Header */}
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
            Powerful <span className="bg-gradient-hero bg-clip-text text-transparent">Features</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Discover how CareAI's advanced features revolutionize healthcare accessibility 
            and provide intelligent health solutions.
          </p>
        </motion.div>

        {/* Main Features */}
        <div className="space-y-12 mb-16">
          {mainFeatures.map((feature, index) => {
            const Icon = feature.icon;
            const isEven = index % 2 === 0;

            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: isEven ? -50 : 50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="medical-card overflow-hidden">
                  <div className={`grid md:grid-cols-2 gap-8 ${isEven ? '' : 'md:grid-flow-dense'}`}>
                    <div className={`p-8 ${isEven ? '' : 'md:col-start-2'}`}>
                      <div className="flex items-center space-x-3 mb-4">
                        <div className={`p-3 rounded-xl ${feature.bgColor}`}>
                          <Icon className={`h-6 w-6 ${feature.color}`} />
                        </div>
                        <Badge variant="secondary">Core Feature</Badge>
                      </div>
                      <h3 className="text-2xl font-bold text-foreground mb-4">{feature.title}</h3>
                      <p className="text-muted-foreground mb-6 leading-relaxed">{feature.description}</p>
                      <div className="space-y-2">
                        {feature.features.map((item, idx) => (
                          <div key={idx} className="flex items-center space-x-2">
                            <CheckCircle className="h-4 w-4 text-success" />
                            <span className="text-sm text-muted-foreground">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className={`bg-gradient-to-br from-muted/50 to-muted/20 p-8 flex items-center justify-center ${isEven ? '' : 'md:col-start-1'}`}>
                      <div className="text-center">
                        <div className={`p-8 rounded-full ${feature.bgColor} inline-block mb-4`}>
                          <Icon className={`h-16 w-16 ${feature.color}`} />
                        </div>
                        <p className="text-sm text-muted-foreground">Try it now</p>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Additional Features Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mb-16"
        >
          <h2 className="text-3xl font-bold text-center mb-8">Additional Benefits</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {additionalFeatures.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Card key={index} className="medical-card hover:shadow-medical-medium transition-medical">
                  <CardContent className="p-6">
                    <div className="bg-gradient-primary p-3 rounded-xl w-fit mb-4">
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </motion.div>

        {/* How It Works */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mb-16"
        >
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="bg-gradient-primary p-6 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                <span className="text-2xl font-bold text-white">1</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Describe Symptoms</h3>
              <p className="text-muted-foreground">
                Use our AI chatbot or upload skin images to describe your health concerns.
              </p>
            </div>
            <div className="text-center">
              <div className="bg-gradient-secondary p-6 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                <span className="text-2xl font-bold text-white">2</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Get AI Analysis</h3>
              <p className="text-muted-foreground">
                Receive instant AI-powered health insights and personalized recommendations.
              </p>
            </div>
            <div className="text-center">
              <div className="bg-gradient-accent p-6 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                <span className="text-2xl font-bold text-white">3</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Connect with Doctors</h3>
              <p className="text-muted-foreground">
                Book appointments with recommended doctors from our verified network.
              </p>
            </div>
          </div>
        </motion.div>

        {/* CTA Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="text-center"
        >
          <Card className="medical-card bg-gradient-primary text-white">
            <CardContent className="p-12">
              <h2 className="text-3xl font-bold mb-4">Experience CareAI Today</h2>
              <p className="text-lg mb-8 opacity-90">
                Join thousands of users who trust our AI-powered healthcare solutions.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  variant="secondary" 
                  size="lg"
                  onClick={() => navigate('/signup')}
                >
                  Start Free Trial
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-primary"
                  onClick={() => navigate('/contact')}
                >
                  Contact Sales
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Features;