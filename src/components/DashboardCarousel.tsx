import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, ChevronLeft, ChevronRight, HeartPulse, Users } from 'lucide-react';

const AUTO_ADVANCE_MS = 6000;

const SLIDES = [
  {
    gradient: 'from-blue-600 to-blue-800',
    icon: HeartPulse,
    titleKey: 'dashboard.carousel.slide1Title',
    subtitleKey: 'dashboard.carousel.slide1Subtitle',
  },
  {
    gradient: 'from-indigo-600 to-indigo-800',
    icon: Users,
    titleKey: 'dashboard.carousel.slide2Title',
    subtitleKey: 'dashboard.carousel.slide2Subtitle',
  },
  {
    gradient: 'from-sky-600 to-sky-800',
    icon: BarChart3,
    titleKey: 'dashboard.carousel.slide3Title',
    subtitleKey: 'dashboard.carousel.slide3Subtitle',
  },
];

export default function DashboardCarousel() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  function scrollToIndex(index: number) {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({ left: index * container.clientWidth, behavior: 'smooth' });
  }

  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = setInterval(() => {
      scrollToIndex((activeIndex + 1) % SLIDES.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [activeIndex, paused]);

  function handleScroll() {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    setActiveIndex(Math.round(container.scrollLeft / container.clientWidth));
  }

  return (
    <div
      className="relative w-full overflow-hidden shadow-md"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex h-[420px] sm:h-[520px] lg:h-[620px] snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((slide) => {
          const Icon = slide.icon;
          return (
            <div
              key={slide.titleKey}
              className={`flex h-full w-full shrink-0 snap-center items-center justify-center gap-8 bg-gradient-to-br ${slide.gradient} px-8 sm:px-16`}
            >
              <Icon className="h-16 w-16 shrink-0 text-white/90 sm:h-24 sm:w-24" />
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold text-white sm:text-4xl">{t(slide.titleKey)}</h2>
                <p className="mt-2 text-base text-white/80 sm:text-lg">{t(slide.subtitleKey)}</p>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => scrollToIndex((activeIndex - 1 + SLIDES.length) % SLIDES.length)}
        aria-label={t('dashboard.carousel.previous')}
        className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50 transition-colors focus:outline-none focus:ring-2 focus:ring-white"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={() => scrollToIndex((activeIndex + 1) % SLIDES.length)}
        aria-label={t('dashboard.carousel.next')}
        className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50 transition-colors focus:outline-none focus:ring-2 focus:ring-white"
      >
        <ChevronRight className="h-6 w-6" />
      </button>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.titleKey}
            type="button"
            onClick={() => scrollToIndex(i)}
            aria-label={t('dashboard.carousel.goToSlide', { number: i + 1 })}
            className={`h-2 w-2 rounded-full transition-colors ${
              i === activeIndex ? 'bg-white' : 'bg-white/40 hover:bg-white/70'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
