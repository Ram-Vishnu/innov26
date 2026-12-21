import { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Mic,
  Sparkles,
} from 'lucide-react';
import extractionSlideImg from '../assets/echo-slide-extraction.svg';
import syncSlideImg from '../assets/echo-slide-sync.svg';
import companionSlideImg from '../assets/echo-auth-illustration.svg';
import './HeroIllustration.css';

const slides = [
  {
    id: 'devices',
    badge: 'Web & Mobile Sync',
    title: 'Unified Dashboard & Mobile Companion',
    subtitle: 'Track meetings, approvals, and schedules across laptop and mobile.',
    type: 'devices',
  },
  {
    id: 'extraction',
    badge: 'Evidence Verification',
    title: 'Transcript-to-Task AI Extraction',
    subtitle: 'Every extracted action item links back to its exact transcript quote.',
    type: 'image',
    image:
      'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: extractionSlideImg,
    alt: 'Team reviewing project milestones in a meeting room',
  },
  {
    id: 'sync',
    badge: 'Jira & Google Calendar',
    title: 'One-Click Approval & Tool Sync',
    subtitle: 'Approved tasks automatically create Jira issues and Calendar reminders.',
    type: 'image',
    image:
      'https://images.unsplash.com/photo-1758873268745-dd2cf0d677b5?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: syncSlideImg,
    alt: 'Colleagues collaborating around a laptop on action items',
  },
  {
    id: 'companion',
    badge: 'AI Meeting Intelligence',
    title: 'From Conversation to Completion',
    subtitle: 'Keep teams aligned from meeting kick-off through final delivery.',
    type: 'image',
    image:
      'https://images.unsplash.com/photo-1769794371055-54436b54577e?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: companionSlideImg,
    alt: 'Organized planning desk with laptop and project notes',
  },
];

export default function HeroIllustration() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const currentSlide = slides[activeIndex];

  return (
    <div
      className="hero-visual-wrapper"
      aria-label="ECHO Platform Interactive Showcase"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="hero-visual-panel">
        {/* Slider Controls Header */}
        <div className="slider-top-bar">
          <span className="slider-tag">
            <span className="slider-tag-dot" aria-hidden="true" />
            <span>{currentSlide.badge}</span>
          </span>

          <div className="slider-arrows">
            <button
              type="button"
              className="slider-arrow-btn"
              onClick={handlePrev}
              aria-label="Previous slide"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="slider-arrow-btn"
              onClick={handleNext}
              aria-label="Next slide"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Dynamic Slider Track */}
        <div className="slider-viewport">
          <div
            className="slider-track"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {slides.map((slide) => (
              <div key={slide.id} className="slider-slide">
                {slide.type === 'devices' ? (
                  <div className="device-stage-slide">
                    <div className="device-stage">
                      {/* Laptop Mockup */}
                      <div className="laptop-mockup">
                        <div className="laptop-bezel">
                          <div className="laptop-camera-bar" aria-hidden="true">
                            <span className="laptop-camera-dot" />
                          </div>

                          <div className="laptop-screen">
                            <div className="mini-topbar">
                              <div className="mini-brand">
                                <span className="mini-brand-dot" aria-hidden="true" />
                                <span>ECHO</span>
                              </div>
                              <div className="mini-nav-pills" aria-hidden="true">
                                <span className="is-active">Dashboard</span>
                                <span>Meetings</span>
                                <span>Tasks</span>
                              </div>
                              <span className="mini-avatar" aria-hidden="true">
                                A
                              </span>
                            </div>

                            <div className="mini-dash-body">
                              <div className="mini-dash-header">
                                <span className="mini-dash-title">Meeting Intelligence</span>
                                <span className="mini-dash-badge">AI Synced</span>
                              </div>

                              <div className="mini-stats-row">
                                <div className="mini-stat-box mini-stat-box--teal">
                                  <div className="mini-stat-val">12</div>
                                  <div className="mini-stat-lbl">Meetings</div>
                                </div>
                                <div className="mini-stat-box mini-stat-box--peach">
                                  <div className="mini-stat-val">24</div>
                                  <div className="mini-stat-lbl">Action Items</div>
                                </div>
                                <div className="mini-stat-box">
                                  <div className="mini-stat-val">92%</div>
                                  <div className="mini-stat-lbl">Verified</div>
                                </div>
                              </div>

                              <div className="mini-content-grid">
                                <div className="mini-panel">
                                  <div className="mini-panel-title">
                                    <ListChecks size={11} />
                                    <span>Task Extraction</span>
                                  </div>
                                  <div className="mini-task-item">
                                    <div className="mini-task-left">
                                      <CheckCircle2 size={10} color="#136F63" />
                                      <span>Jira API webhook sync</span>
                                    </div>
                                    <span className="mini-task-tag">Arun</span>
                                  </div>
                                  <div className="mini-task-item">
                                    <div className="mini-task-left">
                                      <CheckCircle2 size={10} color="#136F63" />
                                      <span>Calendar deadline alert</span>
                                    </div>
                                    <span className="mini-task-tag">Bala</span>
                                  </div>
                                </div>

                                <div className="mini-panel">
                                  <div className="mini-panel-title">
                                    <BarChart3 size={11} />
                                    <span>Insights</span>
                                  </div>
                                  <div className="mini-bars" aria-hidden="true">
                                    <span className="mini-bar" style={{ height: '42%' }} />
                                    <span className="mini-bar" style={{ height: '70%' }} />
                                    <span className="mini-bar" style={{ height: '56%' }} />
                                    <span className="mini-bar is-coral" style={{ height: '94%' }} />
                                    <span className="mini-bar" style={{ height: '64%' }} />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="laptop-base" aria-hidden="true">
                          <div className="laptop-notch" />
                        </div>
                      </div>

                      {/* Mobile Mockup */}
                      <div className="mobile-mockup">
                        <div className="mobile-screen">
                          <div className="mobile-notch" aria-hidden="true" />
                          <div className="mobile-header">
                            <span className="mobile-header-brand">
                              <Sparkles size={10} />
                              ECHO
                            </span>
                            <span className="mobile-live-pill">
                              <span className="mobile-live-dot" aria-hidden="true" />
                              Live
                            </span>
                          </div>
                          <div className="mobile-body">
                            <div className="mobile-rec-card">
                              <div className="mobile-mic-btn" aria-hidden="true">
                                <Mic size={12} />
                              </div>
                              <div className="mobile-wave" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                                <span />
                                <span />
                              </div>
                            </div>
                            <div className="mobile-summary-card">
                              <div className="mobile-card-lbl">AI Summary</div>
                              <div className="mobile-card-text">
                                Sprint priorities aligned · 3 tasks verified
                              </div>
                            </div>
                            <div className="mobile-sync-pill">
                              <Calendar size={10} />
                              <span>Jira &amp; Calendar Synced</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="slider-image-frame">
                    <img
                      src={slide.image}
                      alt={slide.alt}
                      className="slider-image"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = slide.fallbackImage;
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer Caption + Dot Indicators */}
        <div className="slider-footer">
          <div>
            <div className="slider-caption-title">{currentSlide.title}</div>
            <div className="slider-caption-sub">{currentSlide.subtitle}</div>
          </div>

          <div className="slider-dots" role="tablist" aria-label="Select hero slide">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Show ${slide.title}`}
                className={`slider-dot ${idx === activeIndex ? 'is-active' : ''}`}
                onClick={() => setActiveIndex(idx)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
