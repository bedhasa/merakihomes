import React from 'react';
import { CatalogueService } from '@shared/types';
import { HeroSection } from './HeroSection';
import { CategoryGrid } from './CategoryGrid';
import { WhyChooseUs } from './WhyChooseUs';
import { WhoWeAre } from './WhoWeAre';
import { HowItWorks } from './HowItWorks';
import { Testimonials } from './Testimonials';
import { FaqSection } from './FaqSection';
import { FinalCta } from './FinalCta';

interface HomePageProps {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  onBookNow: (serviceId?: string) => void;
  onExploreServices: () => void;
  onCategory: (categoryId: string) => void;
  onAboutClick: () => void;
  onContactClick: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  services,
  servicesState,
  onBookNow,
  onExploreServices,
  onCategory,
  onAboutClick,
  onContactClick,
}) => {
  return (
    <div className="w-full">
      {/* Hero: full-width background video with a still fallback for Save-Data, 2G and reduced motion. */}
      <HeroSection onBookNow={() => onBookNow()} onExploreServices={onExploreServices} />

      {/* 1. Service categories */}
      <CategoryGrid
        services={services}
        servicesState={servicesState}
        onCategory={onCategory}
        onExploreServices={onExploreServices}
      />

      {/* 2. Why Meraki */}
      <WhyChooseUs />

      {/* 3. Who we are and existing trust metrics */}
      <WhoWeAre onAboutClick={onAboutClick} />

      {/* Existing booking guidance */}
      <HowItWorks onBookNow={() => onBookNow()} />

      {/* 5. Customer testimonials */}
      <Testimonials />

      {/* Existing booking FAQs */}
      <FaqSection onContactClick={onContactClick} />

      {/* 6. Final call to action */}
      <FinalCta onBookNow={() => onBookNow()} onContactUs={onContactClick} />
    </div>
  );
};
