import React from 'react';
import { ArrowDown, ArrowUp, MapPin, Rotate3d, Share2 } from 'lucide-react';
import { NAV_ITEMS, SectionId } from '../data/carModels';

interface SideRailsProps {
  activeSection: SectionId;
  onPrev: () => void;
  onNext: () => void;
  isOrbitMode: boolean;
  onToggleOrbit: () => void;
  onOpenShowroom: () => void;
  onShare: (platform: string) => void;
  showContent: boolean;
}

export const SideRails: React.FC<SideRailsProps> = ({
  activeSection,
  onPrev,
  onNext,
  isOrbitMode,
  onToggleOrbit,
  onOpenShowroom,
  onShare,
  showContent,
}) => {
  const currentIdx = NAV_ITEMS.findIndex((item) => item.id === activeSection);
  const displayIdx = String(currentIdx + 1).padStart(2, '0');
  const totalLabel = currentIdx < 3 ? '03' : '06';
  const progressRatio =
    currentIdx < 3 ? currentIdx / 2 : currentIdx / (NAV_ITEMS.length - 1);

  return (
    <>
      {/* Left Vertical Pagination & Arrow Rail */}
      <aside
        className={`fixed left-4 md:left-7 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-5 transition-opacity duration-700 ${
          showContent ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-label="Slide navigation"
      >
        <div className="flex flex-col items-center gap-2.5 select-none">
          <span className="font-mono text-[11px] font-medium text-[#141414] tabular-nums">
            {displayIdx}
          </span>
          <div className="relative w-[2px] h-20 bg-black/15 overflow-hidden">
            <div
              className="absolute left-0 right-0 top-0 bg-[#D7BA5B] transition-all duration-500 ease-out"
              style={{
                height: '36%',
                transform: `translateY(${progressRatio * 175}%)`,
              }}
            />
          </div>
          <span className="font-mono text-[11px] text-[#8C8C8C] tabular-nums">
            {totalLabel}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2.5 mt-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous section"
            className="w-9 h-9 rounded-full bg-white text-[#141414] shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-black/5 flex items-center justify-center hover:bg-[#141414] hover:text-white transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next section"
            className="w-9 h-9 rounded-full bg-white text-[#141414] shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-black/5 flex items-center justify-center hover:bg-[#141414] hover:text-white transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Right Vertical Utility & 360° Rail */}
      <aside
        className={`fixed right-4 md:right-7 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-5 transition-opacity duration-700 ${
          showContent ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-label="Utilities and 360 view"
      >
        <button
          type="button"
          onClick={onOpenShowroom}
          aria-label="Showrooms"
          title="Showrooms"
          className="w-8 h-8 flex items-center justify-center text-[#555555] hover:text-[#141414] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#141414]"
        >
          <MapPin className="w-4 h-4 stroke-[1.75]" />
        </button>

        <div className="w-px h-14 bg-black/15" aria-hidden="true" />

        <div className="flex flex-col items-center gap-3.5 text-[#555555]">
          <button
            type="button"
            onClick={() => onShare('Facebook')}
            aria-label="Share on Facebook"
            className="w-7 h-7 flex items-center justify-center text-xs font-display font-bold hover:text-[#141414] transition-colors cursor-pointer"
          >
            f
          </button>
          <button
            type="button"
            onClick={() => onShare('X / Twitter')}
            aria-label="Share on X"
            className="w-7 h-7 flex items-center justify-center hover:text-[#141414] transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleOrbit}
          aria-pressed={isOrbitMode}
          aria-label="Interactive 360-degree view"
          title={isOrbitMode ? 'Return to presentation' : 'Enable 360° view'}
          className={`mt-2 px-2 py-2 rounded-lg flex flex-col items-center gap-0.5 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#141414] ${
            isOrbitMode
              ? 'bg-[#141414] text-white shadow-md'
              : 'text-[#141414] hover:bg-black/5'
          }`}
        >
          <Rotate3d className="w-4 h-4 stroke-[1.8]" />
          <span className="font-mono text-[10px] font-medium tracking-tight">
            360°
          </span>
        </button>
      </aside>
    </>
  );
};
