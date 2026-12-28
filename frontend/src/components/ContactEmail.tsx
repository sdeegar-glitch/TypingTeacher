import { useSiteSettings } from '../lib/siteSettings';

export default function ContactEmail({ className }: { className: string }) {
  const { contactEmail } = useSiteSettings();
  return <a href={`mailto:${contactEmail}`} className={className}>{contactEmail}</a>;
}
