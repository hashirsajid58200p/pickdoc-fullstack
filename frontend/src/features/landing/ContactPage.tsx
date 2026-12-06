import { useState } from 'react';
import { toast } from 'sonner';
import { BlurFade } from '@/components/motion/BlurFade';
import { ClinicalSelect } from '@/components/motion/ClinicalSelect';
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
    toast.success('Support request received — our team responds within one business day');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="bg-[#FFFFFF]">
      <section className="bg-[#FFFFFF] border-b border-[rgba(11,31,68,0.06)] py-12 sm:py-16">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <BlurFade inView={false} className="max-w-[600px]">
            <h1 className="detent-display text-[40px] sm:text-[54px] text-[#0B1F44]">
              Patient support.
              <br />
              <span className="text-[#737C8C]">Here when you need a hand.</span>
            </h1>
            <p className="text-[15.5px] text-[#526071] mt-3 leading-7">
              Questions about a booking, clinic onboarding, or receipts? Send us a note.
            </p>
          </BlurFade>
        </div>
      </section>

      <section className="bg-[#F7F8FA] py-12 sm:py-16">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-[#FFFFFF] rounded-[20px] border border-[rgba(11,31,68,0.08)] p-6 sm:p-8">
            <h2 className="text-[19px] font-semibold text-[#0B1F44] mb-1">Send a message</h2>
            <p className="text-[13.5px] text-[#737C8C] mb-6">
              Include your appointment code (for example, APT-8K3M2P) if asking about an upcoming
              visit.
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
                <ClinicalSelect
                  id="contact-topic"
                  ariaLabel="Department"
                  value={topic}
                  onChange={setTopic}
                  options={[
                    { value: 'Patient booking assistance', label: 'Patient booking assistance' },
                    { value: 'Physician & clinic onboarding', label: 'Physician & clinic onboarding' },
                    { value: 'Billing & payment receipts', label: 'Billing & payment receipts' },
                    { value: 'Video visit & account support', label: 'Video visit & account support' },
                  ]}
                />
              </div>

              <div>
                <FieldLabel htmlFor="contact-msg" required>
                  How can we help
                </FieldLabel>
                <Textarea
                  id="contact-msg"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share details of how our support team can help..."
                  required
                  minLength={10}
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="h-11 px-6 rounded-full bg-[#0B1F44] hover:bg-[#132E5E] text-white text-[14px] font-medium inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(11,31,68,0.22),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all active:scale-[0.985] cursor-pointer"
                >
                  <span>Submit message</span>
                  <Icon name="ph:arrow-right" size={16} />
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-[20px] bg-[#0B1F44] text-white p-7 space-y-5">
              <h2 className="text-[17px] font-semibold">Direct support desk</h2>
              <div className="space-y-4 text-[14px]">
                <div className="flex items-start gap-3.5">
                  <Icon
                    name="ph:envelope-simple"
                    size={18}
                    className="text-white/75 mt-0.5 shrink-0"
                  />
                  <div>
                    <p className="text-[12px] text-white/60">Email</p>
                    <p className="text-[14.5px] mt-0.5">{BRAND.supportEmail}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <Icon name="ph:phone" size={18} className="text-white/75 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[12px] text-white/60">Phone</p>
                    <p className="text-[14.5px] tabular-nums mt-0.5">{BRAND.supportPhone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <Icon name="ph:clock" size={18} className="text-white/75 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[12px] text-white/60">Support hours</p>
                    <p className="text-[14.5px] tabular-nums mt-0.5">{BRAND.clinicHours}</p>
                  </div>
                </div>
              </div>
            </div>

            <ImagePlaceholder slotId="contact-clinic" className="rounded-[20px] w-full" />
          </div>
        </div>
      </section>
    </div>
  );
}
