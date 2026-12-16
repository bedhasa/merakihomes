import React from 'react';

export const BrandMark: React.FC<{ onNavy?: boolean; compact?: boolean }> = ({ onNavy = false, compact = false }) => (
  <span className="flex min-w-0 items-center">
    <img
      src="/meraki-services-logo.png"
      alt="Meraki Services"
      className={`h-auto max-w-full object-contain ${compact ? 'w-[clamp(112px,38vw,148px)]' : 'w-[clamp(132px,44vw,196px)]'} ${onNavy ? 'brightness-0 invert' : ''}`}
    />
  </span>
);
