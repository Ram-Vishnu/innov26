import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import extractionSlideImg from '../assets/echo-slide-extraction.svg';
import syncSlideImg from '../assets/echo-slide-sync.svg';
import companionSlideImg from '../assets/echo-auth-illustration.svg';
import './DashboardHeroCarousel.css';

const slides = [
  {
    id: 'collaboration',
    label: 'Team discussion meeting',
    image:
      'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: extractionSlideImg,
    alt: 'Team discussing project milestones around a conference table',
  },
  {
    id: 'alignment',
    label: 'Action extraction collaboration',
    image:
      'https://images.unsplash.com/photo-1758873268745-dd2cf0d677b5?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: syncSlideImg,
    alt: 'Colleagues collaborating on tasks with a laptop in a modern office',
  },
  {
    id: 'planning',
    label: 'Meeting planning workspace',
    image:
      'https://images.unsplash.com/photo-1769794371055-54436b54577e?auto=format&fit=crop&w=1200&q=85',
    fallbackImage: companionSlideImg,
    alt: 'Organized planning workspace with laptop and project notes',
  },
];

export default function DashboardHeroCarousel() {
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

  return (
    <div
      className="dash-hero-carousel"
      aria-label="ECHO Meeting Intelligence Carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="dash-carousel-viewport">
        <div
          className="dash-carousel-track"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {slides.map((slide) => (
            <div key={slide.id} className="dash-carousel-slide">
              <img
                src={slide.image}
                alt={slide.alt}
                className="dash-carousel-img"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = slide.fallbackImage;
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="dash-carousel-scrim" aria-hidden="true" />

      <button
        type="button"
        className="dash-carousel-arrow dash-carousel-arrow--prev"
        onClick={handlePrev}
        aria-label="Previous slide"
      >
        <ChevronLeft size={18} />
      </button>

      <button
        type="button"
        className="dash-carousel-arrow dash-carousel-arrow--next"
        onClick={handleNext}
        aria-label="Next slide"
      >
        <ChevronRight size={18} />
      </button>

      <div className="dash-carousel-dots" role="tablist" aria-label="Select slide">
        {slides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            aria-label={`Show ${slide.label}`}
            className={`dash-carousel-dot ${idx === activeIndex ? 'is-active' : ''}`}
            onClick={() => setActiveIndex(idx)}
          />
        ))}
      </div>
    </div>
  );
}
