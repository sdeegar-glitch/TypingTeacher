import { useEffect } from 'react';
import Seo from '../components/Seo';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Keyboard, MousePointer, Space, ChevronRight, Zap, GraduationCap, Clock, Users, Type, CaseSensitive, Code, Wrench, Sparkles, Headphones, Calculator, Hash, Languages } from 'lucide-react';
import PageHeader from '../components/PageHeader';

const TOOL_CARDS = [
  {
    icon: Sparkles,
    title: 'AI Typing Tutor',
    desc: 'Get a personalized improvement plan — the AI analyzes your WPM, accuracy and trend, then builds a step-by-step plan.',
    href: '/ai-tutor/',
    tag: 'New',
    color: 'text-brand-accent',
    bg: 'bg-brand-accent/10 border-brand-accent/20',
    tagColor: 'bg-brand-accent/10 text-brand-primary',
  },
  {
    icon: Headphones,
    title: 'Dictation Typing Test',
    desc: 'Steno transcription practice — a passage is read aloud at 60/80/100 WPM and you type what you hear. Scores your transcription WPM & accuracy.',
    href: '/dictation-typing-test/',
    tag: 'New',
    color: 'text-brand-secondary',
    bg: 'bg-brand-secondary/10 border-brand-secondary/20',
    tagColor: 'bg-brand-secondary/10 text-brand-secondary',
  },
  {
    icon: Code,
    title: 'Embed Typing Test',
    desc: 'Add a free typing speed test to your own website or blog — copy one line of code. Free embeddable WPM widget.',
    href: '/embed/',
    tag: 'Free',
    color: 'text-brand-cta',
    bg: 'bg-brand-cta/10 border-brand-cta/20',
    tagColor: 'bg-brand-cta/10 text-brand-secondary',
  },
  {
    icon: Calculator,
    title: 'WPM Calculator',
    desc: 'Calculate your typing speed from characters, time and errors. Shows gross WPM, net WPM and accuracy, with the formula explained.',
    href: '/wpm-calculator/',
    tag: 'Tool',
    color: 'text-brand-primary',
    bg: 'bg-brand-primary/10 border-brand-primary/20',
    tagColor: 'bg-brand-primary/10 text-brand-primary',
  },
  {
    icon: Keyboard,
    title: 'Keyboard Tester',
    desc: 'Test every key on your keyboard. Press keys to see if they register correctly.',
    href: '/keyboard-tester/',
    tag: 'Popular',
    color: 'text-brand-primary',
    bg: 'bg-brand-primary/10 border-brand-primary/20',
    tagColor: 'bg-brand-primary/10 text-brand-primary',
  },
  {
    icon: MousePointer,
    title: 'CPS Test',
    desc: 'Measure your mouse click speed in clicks per second. 10-second timed test.',
    href: '/cps-test/',
    tag: 'Gaming',
    color: 'text-rose-500',
    bg: 'bg-rose-500/10 border-rose-500/20',
    tagColor: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  {
    icon: Space,
    title: 'Spacebar Counter',
    desc: 'Test your spacebar pressing speed. How many times can you press it in 10 seconds?',
    href: '/spacebar-counter/',
    tag: 'Fun',
    color: 'text-brand-accent',
    bg: 'bg-brand-accent/10 border-brand-accent/20',
    tagColor: 'bg-brand-accent/10 text-brand-primary',
  },
  {
    icon: Zap,
    title: 'Speed Test',
    desc: 'Full typing speed test with WPM, accuracy, CPM. Article, words, and quote modes.',
    href: '/tests/',
    tag: 'Core',
    color: 'text-brand-secondary',
    bg: 'bg-brand-secondary/10 border-brand-secondary/20',
    tagColor: 'bg-brand-secondary/10 text-brand-secondary',
  },
  {
    icon: Type,
    title: 'Word Counter',
    desc: 'Count words, characters, sentences, paragraphs and estimate reading time instantly.',
    href: '/word-counter/',
    tag: 'New',
    color: 'text-teal-500',
    bg: 'bg-teal-500/10 border-teal-500/20',
    tagColor: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
  },
  {
    icon: Users,
    title: 'Multiplayer Race',
    desc: 'Head-to-head typing races against other players — in development.',
    href: '/race/',
    tag: 'Soon',
    color: 'text-amber-500',
    bg: 'bg-amber-500/10 border-amber-500/20',
    tagColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
  {
    icon: CaseSensitive,
    title: 'Case Converter',
    desc: 'Convert text between UPPER, lower, Title, camelCase, snake_case, and 6 more formats.',
    href: '/case-converter/',
    tag: 'New',
    color: 'text-violet-500',
    bg: 'bg-violet-500/10 border-violet-500/20',
    tagColor: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  {
    icon: Code,
    title: 'Coding Typing',
    desc: 'Type real JS, Python, TypeScript, SQL and CSS code snippets. Track WPM while coding.',
    href: '/coding-typing/',
    tag: 'Dev',
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10 border-emerald-500/20',
    tagColor: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  {
    icon: Languages,
    title: 'Kruti Dev ↔ Unicode',
    desc: 'Convert Hindi between Kruti Dev and Unicode (Mangal) instantly. Copy or download the result.',
    href: '/kruti-dev-to-unicode/',
    tag: 'Hindi',
    color: 'text-orange-500',
    bg: 'bg-orange-500/10 border-orange-500/20',
    tagColor: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
  },
  {
    icon: Hash,
    title: 'Typing Drills',
    desc: 'Number (10-key/KDPH), punctuation, top-200 words and custom-text drills with live WPM.',
    href: '/typing-drills/',
    tag: 'New',
    color: 'text-amber-500',
    bg: 'bg-amber-500/10 border-amber-500/20',
    tagColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
];

const EXAM_CARDS = [
  {
    title: 'SSC CHSL Typing Test',
    desc: '35 WPM target · 10 minutes · English',
    href: '/exam/ssc-chsl/',
    badge: 'SSC',
  },
  {
    title: 'SSC CGL DEST',
    desc: '40 WPM target · 15 minutes · English',
    href: '/exam/ssc-cgl/',
    badge: 'SSC',
  },
  {
    title: 'Hindi Typing Test',
    desc: '30 WPM target · 10 minutes · Remington',
    href: '/exam/hindi-typing/',
    badge: 'Hindi',
  },
  {
    title: 'Court Typing Test',
    desc: '40 WPM target · 10 minutes · Legal text',
    href: '/exam/court-typing/',
    badge: 'Court',
  },
];

export default function ToolsPage() {
  useEffect(() => {
    document.title = 'Keyboard Tools & Exam Typing Practice | FastTypingLab';
  }, []);

  return (
    <div className="bg-brand-bg text-brand-text py-4 sm:py-6 px-4 sm:px-6">
      <Seo
        title="Keyboard Tools & Typing Utilities | FastTypingLab"
        description="Free typing and keyboard tools — keyboard tester, CPS test, spacebar counter, word counter, case converter and coding typing practice."
      />
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <PageHeader
          icon={Wrench}
          title="Typing Tools & Utilities"
          subtitle="Free online tools for typing tests, keyboard diagnostics and exam prep. They run in your browser, no download needed."
        />

        {/* Tools Section */}
        <section className="mb-6">
          <h2 className="text-lg font-bold text-brand-text mb-3 flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-brand-primary" />
            Keyboard & Click Tools
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TOOL_CARDS.map((tool, i) => (
              <motion.div
                key={tool.href}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <Link
                  to={tool.href}
                  className="group flex items-start gap-3 p-3.5 bg-brand-surface border border-brand-border rounded-2xl hover:border-brand-primary/30 hover:shadow-lg hover:shadow-brand-primary/5 transition-all duration-300"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${tool.bg} group-hover:scale-105 transition-transform`}>
                    <tool.icon className={`w-5 h-5 ${tool.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-brand-text">{tool.title}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${tool.tagColor}`}>{tool.tag}</span>
                    </div>
                    <p className="text-brand-text-muted text-[13px] leading-snug line-clamp-3">{tool.desc}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-brand-muted group-hover:text-brand-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Exam Prep Section */}
        <section className="mb-6">
          <h2 className="text-lg font-bold text-brand-text mb-3 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-brand-secondary" />
            Government Exam Typing Practice
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {EXAM_CARDS.map((exam, i) => (
              <motion.div
                key={exam.href}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
              >
                <Link
                  to={exam.href}
                  className="group flex items-center gap-3 p-3.5 bg-brand-surface border border-brand-border rounded-2xl hover:border-brand-secondary/30 hover:shadow-md transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-brand-secondary/10 border border-brand-secondary/20 flex items-center justify-center shrink-0">
                    <span className="text-xs font-black text-brand-secondary">{exam.badge}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-brand-text">{exam.title}</h3>
                    <p className="text-brand-text-muted text-sm mt-0.5">{exam.desc}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-brand-muted group-hover:text-brand-secondary group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {/* In-depth guide */}
        <section className="mb-6 bg-brand-surface border border-brand-border rounded-2xl p-5">
          <h2 className="text-lg font-bold text-brand-text mb-3">About These Tools</h2>
          <div className="space-y-3 text-sm text-brand-text-muted leading-relaxed">
            <p>Alongside the typing tests themselves, FastTypingLab includes a set of small, focused utilities that typing practice — and exam preparation specifically — tends to need. A keyboard tester lets you check that every key on a physical or new keyboard actually registers correctly, useful before an important test session or exam. A CPS (clicks-per-second) test and spacebar counter measure click and key-press speed for a different kind of hand-speed practice.</p>
            <p>For Hindi typists, a Kruti Dev-to-Unicode converter (and the reverse) handles the common problem of text typed in one font layout needing to be readable or usable in the other — paste text in and get an instant, browser-only conversion with nothing uploaded anywhere.</p>
            <p>A word counter, case converter and code-typing practice mode round out the set for students, data-entry workers, programmers and anyone preparing for a government exam that specifies an exact character or key-depression count. Every tool runs entirely in your browser — nothing is uploaded to a server, and none of them require an account to use.</p>
          </div>
        </section>

        {/* Coming Soon */}
        <section>
          <h2 className="text-lg font-bold text-brand-text mb-3 flex items-center gap-2">
            <Clock className="w-5 h-5 text-brand-muted" />
            Coming Soon
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { title: 'Typing Trainer AI', desc: 'AI-generated drills targeting your weakest keys and common error patterns.' },
              { title: 'Typing History Export', desc: 'Export your full typing history as CSV or PDF for analysis.' },
            ].map(t => (
              <div key={t.title} className="p-4 bg-brand-surface border border-dashed border-brand-border rounded-2xl">
                <h3 className="font-bold text-brand-text mb-1">{t.title}</h3>
                <p className="text-brand-text-muted text-sm">{t.desc}</p>
                <span className="mt-2 inline-block text-[10px] bg-brand-surface-2 border border-brand-border px-2 py-0.5 rounded-full text-brand-muted font-semibold uppercase">Coming Soon</span>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
