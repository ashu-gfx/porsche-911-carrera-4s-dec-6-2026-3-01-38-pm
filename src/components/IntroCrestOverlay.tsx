import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { BrandEmblem } from './BrandEmblem';
import { CAR_MODELS, CarModelId } from '../data/carModels';

interface IntroCrestOverlayProps {
  modelId: CarModelId;
  mode: 'intro' | 'outro' | 'hidden';
  onIntroComplete: () => void;
  onCloseOutro: () => void;
}

export const IntroCrestOverlay: React.FC<IntroCrestOverlayProps> = ({
  modelId,
  mode,
  onIntroComplete,
  onCloseOutro,
}) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const crestWrapRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const onIntroCompleteRef = useRef(onIntroComplete);
  onIntroCompleteRef.current = onIntroComplete;

  useEffect(() => {
    if (mode === 'hidden') return;
    const backdrop = backdropRef.current;
    const crestWrap = crestWrapRef.current;
    const wordmark = wordmarkRef.current;
    if (!backdrop || !crestWrap || !wordmark) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (mode === 'intro') {
      if (prefersReduced) {
        onIntroCompleteRef.current();
        return;
      }

      gsap.set(backdrop, { opacity: 1, pointerEvents: 'auto' });
      gsap.set(crestWrap, { scale: 1, x: 0, y: 0, opacity: 1 });
      gsap.set(wordmark, { opacity: 0, y: 10 });

      const targetX = -(window.innerWidth / 2 - 44);
      const targetY = -(window.innerHeight / 2 - 36);

      const tl = gsap.timeline({
        onComplete: () => {
          onIntroCompleteRef.current();
        },
      });

      tl.to(crestWrap, { scale: 1.04, duration: 0.45, ease: 'power2.out' })
        .to(crestWrap, {
          x: targetX,
          y: targetY,
          scale: 0.23,
          duration: 0.85,
          ease: 'power3.inOut',
        })
        .to(
          backdrop,
          { opacity: 0, duration: 0.45, ease: 'power2.out' },
          '-=0.35'
        );

      return () => {
        tl.kill();
      };
    }

    if (mode === 'outro') {
      gsap.set(backdrop, { opacity: 0, pointerEvents: 'auto' });
      gsap.set(crestWrap, { x: 0, y: -16, scale: 0.92, opacity: 0 });
      gsap.set(wordmark, { opacity: 0, y: 12 });

      const tl = gsap.timeline();
      tl.to(backdrop, { opacity: 1, duration: 0.45, ease: 'power2.out' })
        .to(
          crestWrap,
          { opacity: 1, scale: 1, y: -18, duration: 0.55, ease: 'power3.out' },
          '-=0.2'
        )
        .to(
          wordmark,
          { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
          '-=0.25'
        );

      return () => {
        tl.kill();
      };
    }
  }, [mode]);

  if (mode === 'hidden') return null;

  return (
    <div
      ref={backdropRef}
      onClick={mode === 'outro' ? onCloseOutro : undefined}
      className={`fixed inset-0 z-50 bg-[#F2F2F2] flex flex-col items-center justify-center ${
        mode === 'outro' ? 'cursor-pointer' : 'pointer-events-auto'
      }`}
    >
      <div ref={crestWrapRef} className="will-change-transform">
        <BrandEmblem
          modelId={modelId}
          className="w-36 h-48 md:w-44 md:h-56 drop-shadow-[0_14px_28px_rgba(0,0,0,0.08)]"
        />
      </div>
      <div
        ref={wordmarkRef}
        className="mt-4 flex flex-col items-center gap-3 text-center"
      >
        <span className="font-display text-xl md:text-2xl font-bold tracking-[0.42em] text-[#9A9CA0] pl-[0.42em]">
          {CAR_MODELS[modelId].brandWordmark}
        </span>
        {mode === 'outro' && (
          <span className="text-xs text-[#7A7A7A]">
            Click anywhere to return to the 3D presentation
          </span>
        )}
      </div>
    </div>
  );
};
