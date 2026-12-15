import React from 'react';
import { Search } from 'lucide-react';
import { BrandEmblem } from './BrandEmblem';
import {
  CAR_MODELS,
  CarModelId,
  NAV_ITEMS,
  SectionId,
} from '../data/carModels';

interface TopBarProps {
  modelId: CarModelId;
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  onOpenSearch: () => void;
  onReplayIntro: () => void;
  showContent: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  modelId,
  activeSection,
  onSelectSection,
  onOpenSearch,
  onReplayIntro,
  showContent,
}) => {
  const brandWordmark = CAR_MODELS[modelId].brandWordmark;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-6 px-6 md:px-10 h-20 transition-opacity duration-700 ${
        showContent ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Zone 1: Brand Emblem + Wordmark */}
      <button
        type="button"
        onClick={onReplayIntro}
        title={`Replay ${brandWordmark} emblem animation`}
        className="flex flex-col items-center gap-0.5 shrink-0 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141414]"
      >
        <BrandEmblem
          modelId={modelId}
          className="w-9 h-10 transition-transform duration-200 group-hover:scale-105"
        />
        <span className="font-display text-[8px] font-bold tracking-[0.28em] text-[#141414] whitespace-nowrap">
          {brandWordmark}
        </span>
      </button>

      {/* Zone 2: Primary Navigation Links */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex items-center gap-7 xl:gap-9"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`relative py-2 text-[13px] font-medium tracking-[0.01em] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141414] ${
                isActive
                  ? 'text-[#141414] font-semibold'
                  : 'text-[#8C8C8C] hover:text-[#141414]'
              }`}
            >
              {item.label}
              <span
                className={`absolute left-0 right-0 bottom-0.5 h-[2px] bg-[#D7BA5B] transition-transform duration-300 origin-left ${
                  isActive ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Mobile / Compact Nav Select */}
      <div className="flex lg:hidden items-center gap-2 overflow-x-auto max-w-[60vw] py-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#141414] border-b-2 border-[#D7BA5B]'
                  : 'text-[#8C8C8C]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Zone 3: Top-Right Search Square Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search models and specifications"
          className="w-12 h-12 md:w-14 md:h-14 -mr-6 md:-mr-10 -mt-6 md:-mt-6 bg-[#141414] text-white flex items-center justify-center hover:bg-[#2A2A2A] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D7BA5B]"
        >
          <Search className="w-4 h-4 stroke-[2]" />
        </button>
      </div>
    </header>
  );
};
