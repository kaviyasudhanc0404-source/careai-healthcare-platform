import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Send, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { usePublicSettings } from '@/hooks/usePublicSettings';

const EMPTY_FORM = { name: '', email: '', subject: '', message: '' };

const Contact: React.FC = () => {
  const navigate = useNavigate();
  const settings = usePublicSettings();
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);

  // Contact details come from Admin -> Settings
  const contactInfo = [
    settings?.supportEmail && {
      icon: Mail,
      title: 'Email Us',
      value: settings.supportEmail,
      href: `mailto:${settings.supportEmail}`,
      description: "Send us an email and we'll respond as soon as possible",
    },
    settings?.supportPhone && {
      icon: Phone,
      title: 'Call Us',
      value: settings.supportPhone,
      href: `tel:${settings.supportPhone.replace(/\s+/g, '')}`,
      description: 'Talk to our support team',
    },
  ].filter(Boolean) as { icon: typeof Mail; title: string; value: string; href: string; description: string }[];

  const update = (field: keyof typeof EMPTY_FORM) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const response = await apiFetch<{ message: string }>('/api/site/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success(response.message);
      setForm(EMPTY_FORM);
    } catch (error: any) {
      toast.error(error.message || 'Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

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
            Get in <span className="bg-gradient-hero bg-clip-text text-transparent">Touch</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Have questions about CareAI? We're here to help. Reach out to our team 
            and we'll get back to you as soon as possible.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Contact Form */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="medical-card">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MessageCircle className="h-5 w-5 text-primary" />
                  <span>Send us a Message</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Your Name</label>
                    <Input placeholder="Your full name" value={form.name} onChange={update('name')} maxLength={100} required />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Email Address</label>
                    <Input type="email" placeholder="you@example.com" value={form.email} onChange={update('email')} required />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Subject</label>
                    <Input placeholder="How can we help you?" value={form.subject} onChange={update('subject')} maxLength={200} required />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">Message</label>
                    <Textarea
                      placeholder="Tell us more about your inquiry..."
                      rows={6}
                      value={form.message}
                      onChange={update('message')}
                      maxLength={5000}
                      required
                    />
                  </div>

                  <Button type="submit" variant="medical" size="lg" className="w-full" disabled={sending}>
                    <Send className="h-4 w-4 mr-2" />
                    {sending ? 'Sending...' : 'Send Message'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>

          {/* Contact Information */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            {contactInfo.length > 0 && (
              <Card className="medical-card">
                <CardHeader>
                  <CardTitle>Contact Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {contactInfo.map((info) => {
                    const Icon = info.icon;
                    return (
                      <div key={info.title} className="flex items-start space-x-4">
                        <div className="bg-gradient-primary p-3 rounded-xl">
                          <Icon className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-foreground mb-1">{info.title}</h3>
                          <a href={info.href} className="text-primary font-medium mb-1 block hover:underline">{info.value}</a>
                          <p className="text-sm text-muted-foreground">{info.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* FAQ Section */}
            <Card className="medical-card">
              <CardHeader>
                <CardTitle>Frequently Asked Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold text-foreground mb-2">
                    How accurate is the AI symptom checker?
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    It gives general guidance based on medical reference material. It is not a diagnosis, so always confirm with a doctor.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-2">
                    Is my health data secure?
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Your account is protected by login, your uploaded reports are stored in a private bucket, and only you and the doctors you consult can see your records.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-2">
                    How do I book an appointment?
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Simply use our symptom checker, get doctor recommendations, and book directly through the platform.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Emergency Notice */}
            <Card className="medical-card border-destructive bg-destructive/5">
              <CardContent className="p-6">
                <h3 className="font-semibold text-destructive mb-2">Medical Emergency?</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  If you're experiencing a medical emergency, call the emergency number 112 (India)
                  immediately or visit your nearest emergency room.
                </p>
                <Button variant="destructive" size="sm" asChild>
                  <a href="tel:112">Call 112</a>
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Additional Support */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-16 text-center"
        >
          <Card className="medical-card bg-gradient-primary text-white">
            <CardContent className="p-12">
              <h2 className="text-3xl font-bold mb-4">Need Immediate Help?</h2>
              <p className="text-lg mb-8 opacity-90">
                Our AI symptom checker is available 24/7 to provide instant health insights.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  variant="secondary" 
                  size="lg"
                  onClick={() => navigate('/signup')}
                >
                  Try Symptom Checker
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-primary"
                  onClick={() => navigate('/doctors')}
                >
                  Find a Doctor
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Contact;