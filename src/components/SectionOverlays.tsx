import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cloud,
  Fuel,
  Lightbulb,
  Upload,
  Wind,
} from 'lucide-react';
import {
  BodyVariantId,
  CAR_MODELS,
  CarModelId,
  SectionId,
} from '../data/carModels';

interface SectionOverlaysProps {
  modelId: CarModelId;
  onSelectModel: (id: CarModelId) => void;
  onOpenAttachModel: (id: CarModelId) => void;
  customModelSources: Record<CarModelId, 'builtin' | 'code' | 'uploaded'>;
  section: SectionId;
  onSelectSection: (section: SectionId) => void;
  bodyVariant: BodyVariantId;
  onSelectBodyVariant: (variant: BodyVariantId) => void;
  paintId: string;
  onSelectPaint: (id: string) => void;
  activeHotspotId: string;
  onSelectHotspot: (id: string) => void;
  isOrbitMode: boolean;
  onExitOrbit: () => void;
  spoilerOpen: boolean;
  onToggleSpoiler: () => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  showContent: boolean;
}

export const SectionOverlays: React.FC<SectionOverlaysProps> = ({
  modelId,
  onSelectModel,
  onOpenAttachModel,
  customModelSources,
  section,
  onSelectSection,
  bodyVariant,
  onSelectBodyVariant,
  paintId,
  onSelectPaint,
  activeHotspotId,
  onSelectHotspot,
  isOrbitMode,
  onExitOrbit,
  spoilerOpen,
  onToggleSpoiler,
  lightsOn,
  onToggleLights,
  showContent,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activePillarId, setActivePillarId] = useState<string | null>(null);
  const [activeSpecTab, setActiveSpecTab] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const model = CAR_MODELS[modelId];
  const activeVariantData =
    model.bodyVariants.find((v) => v.id === bodyVariant) ||
    model.bodyVariants[0];
  const activeHotspot =
    model.detailHotspots.find((h) => h.id === activeHotspotId) ||
    model.detailHotspots[0];

  // Reset pillar/spec tab cleanly when model changes
  useEffect(() => {
    setActivePillarId(null);
    setActiveSpecTab(0);
  }, [modelId]);

  useEffect(() => {
    if (!showContent || !stageRef.current) return;
    const targets = stageRef.current.querySelectorAll('[data-stagger]');
    if (!targets.length) return;

    const tween = gsap.fromTo(
      targets,
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
      }
    );

    return () => {
      tween.kill();
    };
  }, [section, modelId, showContent]);

  if (!showContent) return null;

  return (
    <>
      {/* Persistent Model Switcher with Attach 3D Button on BOTH Car Models */}
      <div
        className="fixed bottom-5 right-6 md:right-10 z-30 flex items-center gap-1.5 bg-white border border-black/10 shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-1"
        role="group"
        aria-label="Select vehicle model and attach GLB/GLTF"
      >
        {(Object.keys(CAR_MODELS) as CarModelId[]).map((id) => {
          const item = CAR_MODELS[id];
          const isActive = modelId === id;
          const isCustom = customModelSources[id] !== 'builtin';
          return (
            <div key={id} className="flex items-center">
              <button
                type="button"
                onClick={() => onSelectModel(id)}
                className={`px-3 py-1.5 text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#141414] ${
                  isActive
                    ? 'bg-[#141414] text-white'
                    : 'text-[#555555] hover:text-[#141414]'
                }`}
              >
                {item.shortName}
              </button>
              <button
                type="button"
                onClick={() => onOpenAttachModel(id)}
                title={`Attach .glb / .gltf / buffer.bin for ${item.shortName}`}
                aria-label={`Attach 3D model file for ${item.shortName}`}
                className={`px-2 py-1.5 border-l transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#141414] ${
                  isCustom
                    ? 'bg-[#D7BA5B] text-[#141414] border-black/15 hover:bg-[#C9AA45]'
                    : isActive
                    ? 'bg-[#262626] text-white/90 border-white/15 hover:bg-[#3A3A3A]'
                    : 'bg-[#F5F5F3] text-[#555555] border-black/10 hover:text-[#141414] hover:bg-[#EAEAE6]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* When user enables 360° interactive mode, keep center 100% clear */}
      {isOrbitMode ? (
        <div className="fixed inset-x-0 bottom-5 z-20 flex justify-center pointer-events-none px-4">
          <div className="pointer-events-auto bg-white border border-black/10 shadow-lg px-5 py-2.5 flex items-center gap-4">
            <span className="text-xs font-medium text-[#141414]">
              360° orbit mode — drag to inspect
            </span>
            <button
              type="button"
              onClick={onExitOrbit}
              className="px-3 py-1 bg-[#141414] text-white text-xs font-medium hover:bg-[#2A2A2A] transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to presentation
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={stageRef}
          className="fixed inset-0 z-10 pointer-events-none select-none"
        >
          {/* ==================== SLIDE 01: HOME ==================== */}
          {section === 'home' && (
            <div className="relative w-full h-full flex flex-col justify-between pt-20 pb-8 md:pb-12 px-14 md:px-24">
              <div
                aria-hidden="true"
                className="fixed top-0 bottom-0 left-[27%] md:left-[28.5%] w-[20%] md:w-[14.5%] -z-10 transition-colors duration-700"
                style={{ backgroundColor: model.ribbonColor }}
              />

              <div className="mt-4 md:mt-6 max-w-5xl mx-auto w-full text-left pl-0 md:pl-10">
                <h1
                  data-stagger
                  className="font-display font-black uppercase text-[clamp(2.2rem,5.2vw,4.6rem)] leading-[0.98] tracking-[0.02em] text-[#1A1A1A] text-balance"
                >
                  {model.heroTitle}
                </h1>
                <p
                  data-stagger
                  className="mt-2 md:mt-2.5 text-base md:text-xl font-medium text-[#2A2A2A] tabular-nums"
                >
                  {model.heroSubtitle}
                </p>
              </div>

              <div data-stagger className="flex justify-center pb-1">
                <button
                  type="button"
                  onClick={() => onSelectSection('dynamics')}
                  className="pointer-events-auto group bg-white text-[#141414] px-8 py-3.5 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.09)] border border-black/5 text-sm font-medium flex items-center gap-3 hover:bg-[#141414] hover:text-white transition-colors duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141414]"
                >
                  <span>Learn more</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 02: DYNAMICS ==================== */}
          {section === 'dynamics' && (
            <div className="relative w-full h-full flex flex-col justify-between pt-20 pb-16 px-14 md:px-24">
              <div
                aria-hidden="true"
                className="fixed top-0 bottom-0 right-[22%] w-[10%] opacity-35 -z-10 transition-colors duration-700"
                style={{ backgroundColor: model.ribbonColor }}
              />

              <div className="flex-1 flex items-center justify-end">
                <div className="w-full max-w-[330px] md:mr-8 lg:mr-14 space-y-4">
                  <h2
                    data-stagger
                    className="font-display font-bold text-2xl md:text-[28px] text-[#141414] tracking-tight"
                  >
                    {model.dynamicsTitle}
                  </h2>

                  <div data-stagger className="space-y-3.5">
                    <div>
                      <div className="font-display text-xl md:text-2xl font-semibold text-[#141414] tabular-nums">
                        {model.dynamicsMetrics.power}
                      </div>
                      <div className="text-[11px] text-[#7A7A7A]">
                        {model.dynamicsMetrics.powerLabel}
                      </div>
                    </div>

                    <div>
                      <div className="font-display text-xl md:text-2xl font-semibold text-[#141414] tabular-nums">
                        {model.dynamicsMetrics.accel}
                      </div>
                      <div className="text-[11px] text-[#7A7A7A]">
                        {model.dynamicsMetrics.accelLabel}
                      </div>
                    </div>

                    <div>
                      <div className="font-display text-xl md:text-2xl font-semibold text-[#141414] tabular-nums">
                        {model.dynamicsMetrics.topSpeed}
                      </div>
                      <div className="text-[11px] text-[#7A7A7A]">
                        {model.dynamicsMetrics.topSpeedLabel}
                      </div>
                    </div>
                  </div>

                  <div
                    data-stagger
                    className="pt-2 flex items-start gap-7 text-[#141414]"
                  >
                    <div className="flex items-start gap-2">
                      <Fuel className="w-4 h-4 text-[#7A7A7A] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold tabular-nums">
                          {model.dynamicsMetrics.consumption}
                        </div>
                        <div className="text-[10px] text-[#8C8C8C]">
                          {model.dynamicsMetrics.consumptionUnit}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Cloud className="w-4 h-4 text-[#7A7A7A] mt-0.5 shrink-0" />
                      <div>
                        <div className="text-sm font-semibold tabular-nums">
                          {model.dynamicsMetrics.emissions}
                        </div>
                        <div className="text-[10px] text-[#8C8C8C]">
                          {model.dynamicsMetrics.emissionsUnit}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div data-stagger className="max-w-5xl mx-auto w-full">
                {activePillarId && (
                  <div className="mb-3 p-3.5 bg-white border border-black/10 shadow-sm pointer-events-auto flex items-start justify-between gap-4">
                    <p className="text-xs md:text-sm text-[#2A2A2A] leading-relaxed">
                      {
                        model.dynamicsPillars.find(
                          (p) => p.id === activePillarId
                        )?.detail
                      }
                    </p>
                    <button
                      type="button"
                      onClick={() => setActivePillarId(null)}
                      className="text-xs text-[#7A7A7A] hover:text-[#141414] shrink-0 cursor-pointer"
                    >
                      Hide
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-8 items-start">
                  {model.dynamicsPillars.map((pillar, idx) => {
                    const isSelected = activePillarId === pillar.id;
                    return (
                      <button
                        key={pillar.id}
                        type="button"
                        onClick={() =>
                          setActivePillarId(isSelected ? null : pillar.id)
                        }
                        className={`pointer-events-auto text-left group transition-colors cursor-pointer ${
                          idx === 1
                            ? 'md:pl-6 md:border-l md:border-[#D7BA5B]'
                            : ''
                        } ${
                          idx === 2
                            ? 'md:pl-6 md:border-l md:border-black/10'
                            : ''
                        }`}
                      >
                        <p
                          className={`text-xs md:text-[13px] leading-snug transition-colors ${
                            isSelected
                              ? 'text-[#141414] font-semibold'
                              : 'text-[#2A2A2A] group-hover:text-[#141414]'
                          }`}
                        >
                          {pillar.title}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 03: EXTERIOR ==================== */}
          {section === 'exterior' && (
            <div className="relative w-full h-full flex flex-col justify-center px-14 md:px-24 pt-16">
              <div
                aria-hidden="true"
                className="fixed inset-x-0 top-[14%] flex justify-center -z-10 pointer-events-none overflow-hidden"
              >
                <span className="font-display font-black text-[clamp(4.5rem,13vw,12rem)] tracking-[0.22em] text-black/[0.045] leading-none whitespace-nowrap">
                  {model.backdropWord}
                </span>
              </div>

              <div className="max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 space-y-6">
                  <div data-stagger>
                    <h2 className="font-display font-bold text-lg md:text-xl leading-snug text-[#141414]">
                      {model.exteriorLeft.title1}
                    </h2>
                    <p className="mt-2 text-xs text-[#666666] leading-relaxed">
                      {model.exteriorLeft.subtitle1}
                    </p>
                  </div>

                  <div data-stagger>
                    <h3 className="font-display font-bold text-lg md:text-xl leading-snug text-[#141414]">
                      {model.exteriorLeft.title2}
                    </h3>
                    <p className="mt-2.5 text-xs text-[#666666] leading-relaxed">
                      {model.exteriorLeft.body2}
                    </p>
                  </div>
                </div>

                <div className="hidden md:block md:col-span-4" />

                <div className="md:col-span-4 md:pl-8">
                  <div data-stagger>
                    <p className="text-[11px] text-[#7A7A7A]">
                      Body Variants
                    </p>
                    <h2 className="font-display font-bold text-xl md:text-2xl text-[#141414] mt-0.5">
                      {activeVariantData.headline}
                    </h2>
                  </div>

                  <div data-stagger className="mt-4 space-y-3">
                    {model.bodyVariants.map((variant) => {
                      const isActive = bodyVariant === variant.id;
                      return (
                        <div key={variant.id}>
                          <button
                            type="button"
                            onClick={() => onSelectBodyVariant(variant.id)}
                            className={`pointer-events-auto flex items-center gap-2.5 text-sm md:text-base transition-colors cursor-pointer ${
                              isActive
                                ? 'font-bold text-[#141414]'
                                : 'font-medium text-[#555555] hover:text-[#141414]'
                            }`}
                          >
                            <span
                              className={`text-xs ${
                                isActive ? 'text-[#141414]' : 'text-[#8C8C8C]'
                              }`}
                              aria-hidden="true"
                            >
                              •
                            </span>
                            <span>{variant.label}</span>
                          </button>

                          {isActive && (
                            <p className="mt-2 pl-4 text-xs text-[#666666] leading-relaxed max-w-xs">
                              {variant.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 04: DETAILS ==================== */}
          {section === 'details' && (
            <div className="relative w-full h-full flex flex-col justify-between pt-24 pb-16 md:pb-6 px-14 md:px-24">
              <div
                data-stagger
                className="max-w-xs bg-white/95 border border-black/10 p-5 shadow-sm pointer-events-auto"
              >
                <div className="text-[11px] text-[#8C8C8C]">
                  {activeHotspot.subtitle}
                </div>
                <h2 className="font-display font-bold text-lg text-[#141414] mt-1">
                  {activeHotspot.title}
                </h2>
                <p className="mt-2 text-xs text-[#555555] leading-relaxed">
                  {activeHotspot.description}
                </p>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setDockCollapsed((c) => !c)}
                  className="pointer-events-auto mb-1.5 px-3 py-1 bg-white/95 border border-black/10 text-[11px] font-medium text-[#555555] hover:text-[#141414] flex items-center gap-1 cursor-pointer"
                >
                  {dockCollapsed ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Show panel</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Hide panel</span>
                    </>
                  )}
                </button>

                {!dockCollapsed && (
                  <div className="pointer-events-auto bg-white/95 border border-black/10 shadow-lg px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 max-w-[78vw]">
                    {model.detailHotspots.map((spot) => {
                      const active = spot.id === activeHotspotId;
                      return (
                        <button
                          key={spot.id}
                          type="button"
                          onClick={() => onSelectHotspot(spot.id)}
                          className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#141414] text-white'
                              : 'bg-[#F3F3F1] text-[#333333] hover:bg-[#E7E5DE]'
                          }`}
                        >
                          {spot.title}
                        </button>
                      );
                    })}
                    {modelId === 'porsche-911' && (
                      <>
                        <span className="hidden sm:inline-block w-px h-5 bg-black/10 mx-1" />
                        <button
                          type="button"
                          onClick={onToggleSpoiler}
                          className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                            spoilerOpen
                              ? 'bg-[#D7BA5B] text-[#141414]'
                              : 'bg-[#F3F3F1] text-[#333333] hover:bg-[#E7E5DE]'
                          }`}
                        >
                          <Wind className="w-3.5 h-3.5" />
                          <span>Spoiler</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={onToggleLights}
                      className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                        lightsOn
                          ? 'bg-[#D7BA5B] text-[#141414]'
                          : 'bg-[#F3F3F1] text-[#333333] hover:bg-[#E7E5DE]'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>Lights</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== SLIDE 05: SPECS ==================== */}
          {section === 'specs' && (
            <div className="relative w-full h-full flex items-center px-14 md:px-24 pt-16">
              <div
                data-stagger
                className="pointer-events-auto w-full max-w-md bg-white/95 border border-black/10 shadow-sm p-6"
              >
                <p className="text-xs text-[#8C8C8C]">Technical Data</p>
                <h2 className="font-display font-bold text-2xl text-[#141414] mt-1">
                  {model.dynamicsTitle}
                </h2>

                <div className="mt-4 flex flex-wrap gap-1.5 border-b border-black/10 pb-3">
                  {model.techSpecs.map((group, idx) => (
                    <button
                      key={group.category}
                      type="button"
                      onClick={() => setActiveSpecTab(idx)}
                      className={`px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        activeSpecTab === idx
                          ? 'bg-[#141414] text-white'
                          : 'text-[#666666] hover:text-[#141414] bg-[#F3F3F1]'
                      }`}
                    >
                      {group.category}
                    </button>
                  ))}
                </div>

                <dl className="mt-4 divide-y divide-black/10">
                  {model.techSpecs[activeSpecTab].items.map((row) => (
                    <div
                      key={row.label}
                      className="py-2.5 flex items-baseline justify-between gap-4 text-xs"
                    >
                      <dt className="text-[#666666]">{row.label}</dt>
                      <dd className="font-semibold text-[#141414] text-right tabular-nums">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 06: GALLERY & CONFIGURATOR ==================== */}
          {section === 'gallery' && (
            <div className="relative w-full h-full flex flex-col justify-between pt-24 pb-16 md:pb-6 px-14 md:px-24">
              <div data-stagger className="max-w-md">
                <p className="text-xs text-[#8C8C8C]">Personalization Studio</p>
                <h2 className="font-display font-bold text-2xl text-[#141414] mt-0.5">
                  {model.paintFinishes.find((p) => p.id === paintId)?.name} ·{' '}
                  {activeVariantData.label}
                </h2>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setDockCollapsed((c) => !c)}
                  className="pointer-events-auto mb-1.5 px-3 py-1 bg-white/95 border border-black/10 text-[11px] font-medium text-[#555555] hover:text-[#141414] flex items-center gap-1 cursor-pointer"
                >
                  {dockCollapsed ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Show configurator</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Hide configurator</span>
                    </>
                  )}
                </button>

                {!dockCollapsed && (
                  <div className="pointer-events-auto bg-white/95 border border-black/10 shadow-lg px-5 py-3 flex flex-wrap items-center justify-center gap-4 max-w-[78vw]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] text-[#7A7A7A] whitespace-nowrap">
                        Exterior Paint
                      </span>
                      <div className="flex items-center gap-2">
                        {model.paintFinishes.map((finish) => {
                          const active = finish.id === paintId;
                          return (
                            <button
                              key={finish.id}
                              type="button"
                              onClick={() => onSelectPaint(finish.id)}
                              title={finish.name}
                              aria-label={finish.name}
                              className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                                active
                                  ? 'scale-115 ring-2 ring-[#141414] ring-offset-2 border-black/30'
                                  : 'border-black/20 hover:scale-105'
                              }`}
                              style={{ backgroundColor: finish.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <span className="hidden md:inline-block w-px h-5 bg-black/10" />

                    <div className="flex items-center gap-1.5">
                      {model.bodyVariants.map((v) => {
                        const active = v.id === bodyVariant;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => onSelectBodyVariant(v.id)}
                            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#141414] text-white'
                                : 'bg-[#F3F3F1] text-[#333333] hover:bg-[#E7E5DE]'
                            }`}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
