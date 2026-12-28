import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, MessageCircle, Mail, Clock, CheckCircle2 } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import type { City, CustomerLocation, MbAppSettings, SupportTopic } from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDistanceLabel } from '../lib/delivery';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  settings: MbAppSettings;
  defaultCity: City;
  customerLocation?: CustomerLocation | null;
  onOpenLocationPicker?: () => void;
  userUid?: string | null;
  userName?: string | null;
  userEmail?: string | null;
}

const TOPICS: SupportTopic[] = [
  'Custom Cake',
  'Order Help',
  'Corporate Gifting',
  'Feedback',
  'General Inquiry',
];

export function ContactModal({
  open,
  onClose,
  settings,
  defaultCity,
  customerLocation,
  onOpenLocationPicker,
  userUid,
  userName,
  userEmail,
}: ContactModalProps) {
  const [name, setName] = useState(userName || '');
  const [email, setEmail] = useState(userEmail || '');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState<City>(defaultCity);
  const [topic, setTopic] = useState<SupportTopic>('Custom Cake');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cleanPhone = settings.phone.replace(/\s+/g, '');
  const rawWhatsapp = (settings.whatsapp || '').trim();
  const whatsappUrl =
    rawWhatsapp.startsWith('https://wa.me/') && !rawWhatsapp.includes('/message/')
      ? rawWhatsapp
      : `https://wa.me/918335881565?text=${encodeURIComponent(
          `Hello Mr. Baker! I'd like help with a bakery order in ${defaultCity}.`,
        )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim().slice(0, 120);
    const cleanEmail = email.trim().slice(0, 180);
    const cleanUserPhone = phone.trim().slice(0, 24);
    const cleanMessage = message.trim().slice(0, 1000);

    if (!cleanName || !cleanEmail || !cleanUserPhone || !cleanMessage) {
      setErrorMsg('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        userId: userUid || '',
        name: cleanName,
        email: cleanEmail,
        phone: cleanUserPhone,
        topic,
        city,
        message: cleanMessage,
        status: 'open',
        createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'mb_support_tickets'), payload);

      if (topic === 'Custom Cake') {
        const customCakePayload: Record<string, unknown> = {
          userId: userUid || '',
          name: cleanName,
          email: cleanEmail,
          phone: cleanUserPhone,
          city,
          message: cleanMessage,
          status: 'open',
          deliveryFee: customerLocation ? customerLocation.deliveryFee : 0,
          createdAt: serverTimestamp(),
        };
        if (customerLocation) {
          customCakePayload.customerLat = customerLocation.lat;
          customCakePayload.customerLng = customerLocation.lng;
          customCakePayload.deliveryDistanceKm = customerLocation.distanceKm;
        }
        await addDoc(collection(db, 'mb_custom_cake_requests'), customCakePayload);
      }

      setSubmitted(true);
      setMessage('');
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          topic === 'Custom Cake' ? 'mb_custom_cake_requests' : 'mb_support_tickets',
        );
      } catch {
        setErrorMsg('Could not submit your inquiry right now. Please try WhatsApp or call us directly.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Contact Mr. Baker"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3D6] flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#3A2016]">
                  Contact Us
                </h2>
                <p className="text-xs text-[#66483B]">
                  Custom cakes, order support &amp; corporate gifting
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close contact dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {/* Quick Contact Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={`tel:${cleanPhone}`}
                  className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF4EC] border border-[#EFE3D6] hover:border-[#C81D5E]/40 transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#C81D5E] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#66483B]">Call Mr. Baker</p>
                    <p className="text-sm font-semibold text-[#3A2016] tabular-nums truncate">
                      {settings.phone}
                    </p>
                  </div>
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF4EC] border border-[#EFE3D6] hover:border-[#1F7A3E]/40 transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#1F7A3E] text-white flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#66483B]">WhatsApp Quick Chat</p>
                    <p className="text-sm font-semibold text-[#3A2016] truncate">
                      Instant order help
                    </p>
                  </div>
                </a>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 text-xs text-[#66483B] pb-4 border-b border-[#EFE3D6]">
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex items-center gap-2 hover:text-[#C81D5E] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C81D5E]" />
                  <span>{settings.email}</span>
                </a>
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#D4A017]" />
                  <span>{settings.deliveryHours}</span>
                </span>
              </div>

              {/* Embedded Inquiry Form saved to mb_support_tickets */}
              {submitted ? (
                <div className="py-8 text-center">
                  <CheckCircle2 className="w-12 h-12 text-[#1F7A3E] mx-auto mb-3" />
                  <h3 className="font-display text-xl font-semibold text-[#3A2016]">
                    Inquiry received!
                  </h3>
                  <p className="mt-2 text-sm text-[#66483B] max-w-sm mx-auto">
                    Our Howrah &amp; Kolkata bakery team has logged your ticket and will respond shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-5 px-5 py-2 rounded-xl border border-[#C81D5E] text-[#C81D5E] text-sm font-semibold hover:bg-[#C81D5E] hover:text-white transition-colors cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h3 className="font-display text-lg font-semibold text-[#3A2016]">
                    Send an inquiry
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3A2016] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3A2016] mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={24}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXX XXXXX"
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3A2016] mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={180}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3A2016] mb-1">
                        Topic
                      </label>
                      <select
                        value={topic}
                        onChange={(e) => setTopic(e.target.value as SupportTopic)}
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                      >
                        {TOPICS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#3A2016]">
                      Delivery Area
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['Howrah', 'Kolkata'] as City[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCity(c)}
                          className={`px-4 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            city === c
                              ? 'bg-[#3A2016] text-white border-[#3A2016]'
                              : 'bg-white text-[#66483B] border-[#E5D5C4]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                      {topic === 'Custom Cake' && onOpenLocationPicker && (
                        <button
                          type="button"
                          onClick={onOpenLocationPicker}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#C81D5E]/40 text-[#C81D5E] hover:bg-[#FAF4EC] transition-colors cursor-pointer"
                        >
                          {customerLocation ? 'Update pinned location' : 'Detect location for fee'}
                        </button>
                      )}
                    </div>
                    {topic === 'Custom Cake' && customerLocation && (
                      <p className="text-[11px] font-medium text-[#1F7A3E]">
                        {formatDistanceLabel(customerLocation.distanceKm, customerLocation.deliveryFee)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3A2016] mb-1">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={1000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your celebration cake idea, order number, or bulk gifting request..."
                      className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#C81D5E] resize-none"
                    />
                  </div>

                  {errorMsg && (
                    <p className="text-xs font-medium text-[#A91B4E]">{errorMsg}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Sending inquiry...' : 'Submit Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
