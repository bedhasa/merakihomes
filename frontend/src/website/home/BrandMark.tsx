import React from 'react';

export const BrandMark: React.FC<{ onNavy?: boolean; compact?: boolean }> = ({ compact = false }) => (
  <span className="flex min-w-0 items-center rounded-md bg-white px-1 py-0.5">
    <img
      src="/meraki-services-logo.png"
      alt="Meraki Services"
      className={`h-auto max-w-full object-contain ${compact ? 'w-[clamp(112px,38vw,148px)]' : 'w-[clamp(132px,44vw,196px)]'}`}
    />
  </span>
);
