import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import slide1 from '../assets/dashboard/slide1.jpg';
import slide2 from '../assets/dashboard/slide2.jpg';
import slide3 from '../assets/dashboard/slide3.jpg';

const AUTO_ADVANCE_MS = 6000;

const SLIDES = [
  {
    image: slide1,
    titleKey: 'dashboard.carousel.slide1Title',
    subtitleKey: 'dashboard.carousel.slide1Subtitle',
  },
  {
    image: slide2,
    titleKey: 'dashboard.carousel.slide2Title',
    subtitleKey: 'dashboard.carousel.slide2Subtitle',
  },
  {
    image: slide3,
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
        className="flex h-64 sm:h-[420px] lg:h-[520px] xl:h-[620px] snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((slide) => (
          <div key={slide.titleKey} className="relative h-full w-full shrink-0 snap-center overflow-hidden">
            <img src={slide.image} alt={t(slide.titleKey)} className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="relative flex h-full items-end px-8 pb-10 sm:items-center sm:px-16 sm:pb-0">
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold text-white sm:text-4xl">{t(slide.titleKey)}</h2>
                <p className="mt-2 text-base text-white/90 sm:text-lg">{t(slide.subtitleKey)}</p>
              </div>
            </div>
          </div>
        ))}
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
