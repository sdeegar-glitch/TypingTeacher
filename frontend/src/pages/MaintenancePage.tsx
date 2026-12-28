import ContactEmail from '../components/ContactEmail';

export default function MaintenancePage() {
  return (
    <main className="flex flex-col items-center gap-3 px-6 py-32 text-center">
      <h1 className="text-2xl font-black text-brand-text">We'll be right back</h1>
      <p className="text-brand-text-muted">FastTypingLab is down for maintenance. Please try again shortly.</p>
      <ContactEmail className="text-brand-primary font-semibold hover:underline" />
    </main>
  );
}
