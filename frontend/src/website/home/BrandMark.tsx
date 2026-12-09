import React from 'react';

export const BrandMark: React.FC<{ onNavy?: boolean; compact?: boolean }> = ({ onNavy = false, compact = false }) => (
  <span className="flex min-w-0 items-center gap-2">
    <img
      src="/meraki-skyline-logo.png"
      alt=""
      aria-hidden="true"
      className={`shrink-0 object-contain ${compact ? 'h-8 w-9 sm:h-9 sm:w-10' : 'h-10 w-11 min-[380px]:h-11 min-[380px]:w-12 sm:h-[60px] sm:w-[64px]'}`}
    />
    <span className="min-w-0">
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <span
          className={`${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-[14px]'} font-black tracking-[0.1px] ${onNavy ? 'text-white' : 'text-[#142B4A]'}`}
        >
          MERAKI
        </span>
        <span className={`${compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-[14px]'} font-black tracking-[0.1px] text-[#B27A13]`}>HOMES</span>
        <span className="h-[5px] w-[5px] rounded-full bg-[#8B5E00]" />
      </span>
      <span className={`hidden whitespace-nowrap text-[8px] min-[380px]:block sm:text-[9px] ${onNavy ? 'text-white/70' : 'text-slate-500'}`}>
        Home Services, Made Easy.
      </span>
    </span>
  </span>
);
