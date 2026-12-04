import React from 'react';
import { CatalogueService } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { HeroSection } from './HeroSection';
import { CategoryGrid } from './CategoryGrid';
import { WhyChooseUs } from './WhyChooseUs';
import { WhoWeAre } from './WhoWeAre';
import { OurValues } from './OurValues';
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
      {/* Hero: full-width background video (poster-only on small screens, Save-Data, 2G and reduced motion). */}
      <HeroSection onBookNow={() => onBookNow()} onExploreServices={onExploreServices} />

      {/* 1. Why Meraki */}
      <WhyChooseUs />

      {/* 2. Service categories */}
      <CategoryGrid services={services} servicesState={servicesState} onCategory={onCategory} />

      {/* 3. Who we are and existing trust metrics */}
      <WhoWeAre
        image={groupByCategory(services)[0]?.category.image || undefined}
        onAboutClick={onAboutClick}
      />

      {/* 4. Our values */}
      <OurValues />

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
