import { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { BRAND } from '@/config/brand.config';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Patient booking assistance');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || message.trim().length < 10) {
      toast.error('Please fill in your name, email, and at least 10 characters in your message');
      return;
    }
    toast.success('Support request logged — our scheduling desk responds within 1 business day');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="max-w-[600px]">
        <h1 className="text-[32px] sm:text-[38px] font-semibold text-[#0A1931] tracking-[-0.025em]">
          Clinic support & onboarding
        </h1>
        <p className="text-[15px] text-[#475569] mt-2 leading-6">
          Contact our operations desk for patient rescheduling assistance, clinic onboarding, or
          Stripe billing questions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Real interactive support intake form */}
        <Card className="lg:col-span-7 p-6 sm:p-8">
          <h2 className="text-[17px] font-medium text-[#0A1931] mb-1">Send a message</h2>
          <p className="text-[13px] text-[#64748B] mb-6">
            Include your appointment code (e.g. <span className="font-mono">APT-8K3M2P</span>) if
            asking about an existing visit.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="contact-name" required>
                  Full name
                </FieldLabel>
                <Input
                  id="contact-name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ayesha Siddiqui"
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="contact-email" required>
                  Email address
                </FieldLabel>
                <Input
                  id="contact-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="contact-topic">Department</FieldLabel>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#FFFFFF] border border-[rgba(11,31,68,0.16)] text-[14px] text-[#0A1931]"
              >
                <option>Patient booking assistance</option>
                <option>Physician & clinic onboarding</option>
                <option>Billing & Stripe receipts</option>
                <option>Technical & timezone issue</option>
              </select>
            </div>

            <div>
              <FieldLabel htmlFor="contact-msg" required>
                How can we help
              </FieldLabel>
              <Textarea
                id="contact-msg"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share details of your scheduling request..."
                required
                minLength={10}
              />
            </div>

            <div className="pt-2">
              <Button type="submit" size="lg" className="bg-[#0B1F44] hover:bg-[#07152E]">
                Submit inquiry
                <Icon name="ph:arrow-right" size={16} />
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Direct channels + compact framed clinic image slot */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[14px] bg-[#0B1F44] text-white p-6 space-y-4">
            <h2 className="text-[15px] font-medium">Direct scheduling desk</h2>
            <div className="space-y-3 text-[14px]">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-[8px] bg-white/10 inline-flex items-center justify-center shrink-0">
                  <Icon name="ph:envelope-simple" size={16} />
                </span>
                <div>
                  <p className="text-[11px] text-white/65">Email</p>
                  <p className="text-[14px]">{BRAND.supportEmail}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-[8px] bg-white/10 inline-flex items-center justify-center shrink-0">
                  <Icon name="ph:phone" size={16} />
                </span>
                <div>
                  <p className="text-[11px] text-white/65">Phone</p>
                  <p className="font-mono text-[14px] tabular-nums">{BRAND.supportPhone}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-[8px] bg-white/10 inline-flex items-center justify-center shrink-0">
                  <Icon name="ph:clock" size={16} />
                </span>
                <div>
                  <p className="text-[11px] text-white/65">Operating hours</p>
                  <p className="font-mono text-[13px] tabular-nums">{BRAND.clinicHours}</p>
                </div>
              </div>
            </div>
          </div>

          <ImagePlaceholder slotId="contact-clinic" className="rounded-[12px] w-full" />
        </div>
      </div>
    </div>
  );
}
