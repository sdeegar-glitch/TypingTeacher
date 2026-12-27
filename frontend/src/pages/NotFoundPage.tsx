import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

export default function NotFoundPage() {
  return (
    <div className="bg-brand-bg text-brand-text py-6 px-4">
      <Seo title="Page Not Found | FastTypingLab" description="This page does not exist on FastTypingLab." noindex />
      <div className="max-w-xl mx-auto text-center">
        <h1 className="text-3xl font-black mb-3">Page not found</h1>
        <p className="text-brand-muted mb-5">The address may be mistyped, or the page has moved.</p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link to="/tests/" className="bg-brand-primary hover:bg-brand-secondary text-white px-6 py-3 rounded-xl font-bold transition-all">
            Take a Typing Test
          </Link>
          <Link to="/all-pages/" className="bg-brand-surface border border-brand-border px-6 py-3 rounded-xl font-bold hover:bg-brand-surface-2 transition-all">
            Browse all pages
          </Link>
        </div>
      </div>
    </div>
  );
}
