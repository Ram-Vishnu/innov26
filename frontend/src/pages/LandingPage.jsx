import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileSearch,
  FileText,
  GitBranch,
  ListChecks,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import LandingNavbar from '../components/LandingNavbar';
import HeroIllustration from '../components/HeroIllustration';
import UploadSection from '../components/UploadSection';
import EchoLogo from '../components/EchoLogo';
import './LandingPage.css';

const currentYear = new Date().getFullYear();

const howItWorksSteps = [
  {
    step: '01',
    title: 'Submit Transcript',
    description:
      'Paste or load your meeting transcript with a title to send it directly to ECHO for structured analysis.',
    icon: FileText,
  },
  {
    step: '02',
    title: 'AI Task Extraction',
    description:
      'Gemini identifies actionable tasks, urgency priorities, target deadlines, and matches registered developers.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Verify & Approve',
    description:
      'Review exact transcript evidence quotes and confidence scores, then approve, edit, or reject each task.',
    icon: ListChecks,
  },
  {
    step: '04',
    title: 'Sync to Jira & Calendar',
    description:
      'Approved tasks automatically create Jira issues and Google Calendar deadline events with reminders.',
    icon: CalendarClock,
  },
];

const keyFeatures = [
  {
    title: 'Gemini Task Extraction',
    description:
      'Turn unstructured meeting transcripts into clear, deduplicated action items with priorities and due dates.',
    icon: Sparkles,
    tone: 'teal',
  },
  {
    title: 'Evidence Verification',
    description:
      'Every extracted task includes an exact transcript quotation and confidence score for fast human validation.',
    icon: FileSearch,
    tone: 'coral',
  },
  {
    title: 'Smart Developer Assignment',
    description:
      'Automatically match tasks to registered team members by name, skills, and active workload.',
    icon: CheckCircle2,
    tone: 'peach',
  },
  {
    title: 'Jira Issue Creation',
    description:
      'Create tracked Jira tasks linked to meeting context and transcript evidence with one approval click.',
    icon: GitBranch,
    tone: 'teal',
  },
  {
    title: 'Google Calendar Deadlines',
    description:
      'Schedule calendar events for approved tasks with 24-hour email and 60-minute popup reminders.',
    icon: CalendarClock,
    tone: 'peach',
  },
  {
    title: 'Overdue & Progress Tracking',
    description:
      'Monitor pending approvals, completed items, overdue tasks, and per-provider sync logs in one view.',
    icon: ShieldCheck,
    tone: 'coral',
  },
];

const whyEchoPoints = [
  {
    title: 'Built for execution, not raw notes',
    description:
      'ECHO turns meeting discussions directly into verified, tracked tasks instead of leaving teams with static text.',
  },
  {
    title: 'Human-in-the-loop approval',
    description:
      'Inspect transcript evidence and edit deadlines or assignees before any task syncs to Jira or Calendar.',
  },
  {
    title: 'Independent, resilient tool sync',
    description:
      'Jira and Google Calendar integrations run independently with clear status tracking so nothing fails silently.',
  },
];

export default function LandingPage() {
  return (
    <div className="landing-page">
      <LandingNavbar />

      <main>
        {/* Hero Section — Layout & alignment following Reference Image 2 */}
        <section className="hero-section">
          <div className="echo-container hero-grid">
            <div className="hero-content">
              <div className="hero-badge">
                <span className="hero-badge-dot" aria-hidden="true" />
                <span>AI-Powered Meeting Intelligence &amp; Action Management</span>
              </div>

              <h1 className="hero-heading">
                Your AI Meeting Assistant.{' '}
                <span className="hero-heading-coral">
                  From meetings to meaningful action.
                </span>
              </h1>

              <p className="hero-description">
                One intelligent platform to process meeting transcripts, verify evidence, approve
                extracted tasks, and synchronize responsibilities with Jira and Google Calendar — all
                in one place.
              </p>

              <div className="hero-cta-row">
                <Link to="/dashboard" className="btn btn-primary">
                  <span>Get Started</span>
                  <ArrowRight size={17} />
                </Link>
                <a href="#how-it-works" className="btn btn-secondary">
                  <Compass size={17} />
                  <span>Explore ECHO</span>
                </a>
              </div>

              <p className="hero-subnote">Every meeting, remembered.</p>
            </div>

            <HeroIllustration />
          </div>
        </section>

        {/* Upload Section right after Hero */}
        <UploadSection />

        {/* 1. How ECHO Works */}
        <section className="landing-section" id="how-it-works">
          <div className="echo-container">
            <div className="section-header scroll-reveal">
              <span className="section-eyebrow">How ECHO Works</span>
              <h2 className="section-title">From meeting transcript to tracked execution</h2>
              <p className="section-subtitle">
                A structured four-step workflow turns every meeting transcript into verified tasks
                and synchronized deliverables.
              </p>
            </div>

            <div className="steps-grid">
              {howItWorksSteps.map(({ step, title, description, icon: Icon }, idx) => (
                <article
                  key={step}
                  className="step-card scroll-reveal"
                  style={{ '--reveal-delay': `${idx * 80}ms` }}
                >
                  <div className="step-top">
                    <div className="step-icon-box" aria-hidden="true">
                      <Icon size={20} />
                    </div>
                    <span className="step-number">{step}</span>
                  </div>
                  <h3 className="step-title">{title}</h3>
                  <p className="step-desc">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Key Features */}
        <section className="landing-section landing-section--tinted" id="features">
          <div className="echo-container">
            <div className="section-header scroll-reveal">
              <span className="section-eyebrow">Key Features</span>
              <h2 className="section-title">Everything your team needs after the call ends</h2>
              <p className="section-subtitle">
                Designed to eliminate manual follow-ups while keeping project tools and calendars
                reliably synchronized.
              </p>
            </div>

            <div className="features-grid">
              {keyFeatures.map(({ title, description, icon: Icon, tone }, idx) => (
                <article
                  key={title}
                  className="feature-card scroll-reveal"
                  style={{ '--reveal-delay': `${(idx % 3) * 80}ms` }}
                >
                  <div
                    className={`feature-icon ${tone !== 'teal' ? `feature-icon--${tone}` : ''}`}
                    aria-hidden="true"
                  >
                    <Icon size={21} />
                  </div>
                  <h3 className="feature-title">{title}</h3>
                  <p className="feature-desc">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Why Choose ECHO? */}
        <section className="landing-section" id="product">
          <div className="echo-container why-grid">
            <div className="scroll-reveal scroll-reveal--left">
              <span className="section-eyebrow">Why Choose ECHO?</span>
              <h2 className="section-title">Calm clarity across every meeting</h2>
              <p className="section-subtitle" style={{ marginBottom: '28px' }}>
                ECHO keeps teams focused on meaningful work instead of rewriting notes and updating
                task trackers by hand.
              </p>

              <div className="why-list">
                {whyEchoPoints.map((point) => (
                  <div key={point.title} className="why-item">
                    <CheckCircle2 size={20} className="why-item-icon" />
                    <div>
                      <h3 className="why-item-title">{point.title}</h3>
                      <p className="why-item-text">{point.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="why-highlight-card scroll-reveal scroll-reveal--right">
              <span className="why-highlight-badge">Built for Modern Teams</span>
              <h3 className="why-highlight-title">
                One conversation. Multiple actionable outcomes.
              </h3>
              <p className="why-highlight-desc">
                Connect your meeting transcripts with your engineering backlog and calendar so
                accountability happens automatically.
              </p>

              <div className="why-metrics">
                <div className="why-metric-box">
                  <div className="why-metric-val">Evidence</div>
                  <div className="why-metric-label">Exact quotes linked to every task</div>
                </div>
                <div className="why-metric-box">
                  <div className="why-metric-val">2-Way Sync</div>
                  <div className="why-metric-label">Jira issues &amp; Google Calendar events</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Call-to-action Section */}
        <section className="cta-section">
          <div className="echo-container">
            <div className="cta-banner scroll-reveal scroll-reveal--scale">
              <div>
                <h2 className="cta-banner-title">
                  Ready to turn every meeting into meaningful action?
                </h2>
                <p className="cta-banner-sub">
                  Open the ECHO workspace to process transcripts, approve extracted tasks, and track
                  Jira and Calendar synchronization in one place.
                </p>
              </div>
              <div className="cta-banner-actions">
                <Link to="/dashboard" className="btn btn-coral">
                  <span>Go to Dashboard</span>
                  <ArrowRight size={17} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 5. Footer */}
      <footer className="landing-footer">
        <div className="echo-container footer-inner">
          <EchoLogo to="/" size="sm" />
          <div className="footer-links">
            <a href="#product">Product</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <Link to="/dashboard">Dashboard</Link>
          </div>
          <p className="footer-copy">© {currentYear} ECHO. Every meeting, remembered.</p>
        </div>
      </footer>
    </div>
  );
}
