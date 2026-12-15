import { useCallback, useEffect, useRef, useState } from 'react';
import { PorscheScene } from './three/PorscheScene';
import { TopBar } from './components/TopBar';
import { SideRails } from './components/SideRails';
import { IntroCrestOverlay } from './components/IntroCrestOverlay';
import { SectionOverlays } from './components/SectionOverlays';
import { SearchModal, ShowroomModal } from './components/QuickModals';
import { CustomModelModal } from './components/CustomModelModal';
import {
  BodyVariantId,
  CAR_MODELS,
  CarModelId,
  NAV_ITEMS,
  SectionId,
} from './data/carModels';
import {
  deleteCustomModelFromDB,
  doesDiskMatchRecord,
  fetchDiskModelStatus,
  loadCustomModelFromDB,
  saveCustomModelToDB,
  StoredCustomModel,
  syncModelToCodeDisk,
  syncYawToCodeDisk,
} from './utils/customModelStorage';

export default function App() {
  const [crestMode, setCrestMode] = useState<'intro' | 'outro' | 'hidden'>('intro');
  const [introComplete, setIntroComplete] = useState(false);

  const [modelId, setModelId] = useState<CarModelId>('porsche-911');
  const [section, setSection] = useState<SectionId>('home');
  const [bodyVariant, setBodyVariant] = useState<BodyVariantId>('coupe');
  const [paintId, setPaintId] = useState<string>('gt-silver');
  const [activeHotspotId, setActiveHotspotId] = useState<string>(
    CAR_MODELS['porsche-911'].detailHotspots[0].id
  );
  const [isOrbitMode, setIsOrbitMode] = useState(false);
  const [spoilerOpen, setSpoilerOpen] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);

  const [customModels, setCustomModels] = useState<
    Record<CarModelId, StoredCustomModel | null>
  >({
    'porsche-911': null,
    'mustang-65': null,
  });

  const [customStatus, setCustomStatus] = useState<
    Record<
      CarModelId,
      { source: 'builtin' | 'code' | 'uploaded'; fileName?: string; error?: string }
    >
  >({
    'porsche-911': { source: 'builtin' },
    'mustang-65': { source: 'builtin' },
  });

  const [attachModalTarget, setAttachModalTarget] = useState<CarModelId | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showroomOpen, setShowroomOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [diskSynced, setDiskSynced] = useState<Record<CarModelId, boolean>>({
    'porsche-911': false,
    'mustang-65': false,
  });

  const wheelLockRef = useRef(0);

  // Restore saved custom models from IndexedDB and auto-sync them into src/assets/models/<id>/ so code downloads include them
  useEffect(() => {
    let active = true;
    Promise.all([
      loadCustomModelFromDB('porsche-911'),
      loadCustomModelFromDB('mustang-65'),
      fetchDiskModelStatus(),
    ]).then(async ([porscheSaved, mustangSaved, diskStatus]) => {
      if (!active) return;
      if (porscheSaved || mustangSaved) {
        setCustomModels({
          'porsche-911': porscheSaved,
          'mustang-65': mustangSaved,
        });
      }

      if (!diskStatus) return;

      const entries: [CarModelId, StoredCustomModel | null][] = [
        ['porsche-911', porscheSaved],
        ['mustang-65', mustangSaved],
      ];

      let newlySynced = 0;
      const nextDiskState: Record<CarModelId, boolean> = {
        'porsche-911': Boolean(diskStatus['porsche-911']?.entryFileName),
        'mustang-65': Boolean(diskStatus['mustang-65']?.entryFileName),
      };

      for (const [id, saved] of entries) {
        if (!saved) continue;
        if (!doesDiskMatchRecord(diskStatus[id], saved)) {
          const ok = await syncModelToCodeDisk(saved);
          if (ok) {
            newlySynced += 1;
            nextDiskState[id] = true;
          }
        } else {
          nextDiskState[id] = true;
        }
      }

      if (!active) return;
      setDiskSynced(nextDiskState);
      if (newlySynced > 0) {
        setToastMessage(
          `Saved ${newlySynced} visible 3D model${newlySynced > 1 ? 's' : ''} as default in codebase`
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectModel = useCallback(
    (nextId: CarModelId) => {
      if (nextId === modelId) return;
      const nextConfig = CAR_MODELS[nextId];
      setModelId(nextId);
      setBodyVariant(nextConfig.defaultVariant);
      setPaintId(nextConfig.defaultPaintId);
      setActiveHotspotId(nextConfig.detailHotspots[0].id);
      setSpoilerOpen(false);
    },
    [modelId]
  );

  const handleApplyCustomModel = useCallback(
    async (targetId: CarModelId, record: StoredCustomModel) => {
      await saveCustomModelToDB(record);

      setCustomModels((prev) => ({ ...prev, [targetId]: record }));
      if (modelId !== targetId) {
        const nextConfig = CAR_MODELS[targetId];
        setModelId(targetId);
        setBodyVariant(nextConfig.defaultVariant);
        setPaintId(nextConfig.defaultPaintId);
        setActiveHotspotId(nextConfig.detailHotspots[0].id);
      }
      setToastMessage(
        `Model ${record.entryFileName} applied for ${CAR_MODELS[targetId].shortName}`
      );

      // Stream raw binary chunks to src/assets/models/<targetId>/ so large files save as code defaults
      syncModelToCodeDisk(record).then((ok) => {
        if (ok) {
          setDiskSynced((prev) => ({ ...prev, [targetId]: true }));
        }
      });
    },
    [modelId]
  );

  const handleResetCustomModel = useCallback(async (targetId: CarModelId) => {
    await deleteCustomModelFromDB(targetId);
    try {
      await fetch('/api/clear-custom-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId: targetId }),
      });
    } catch {
      // Ignore in static build
    }
    setCustomModels((prev) => ({ ...prev, [targetId]: null }));
    setDiskSynced((prev) => ({ ...prev, [targetId]: false }));
    setToastMessage(
      `Restored built-in 3D model for ${CAR_MODELS[targetId].shortName}`
    );
  }, []);

  const handleChangeYaw = useCallback(async (targetId: CarModelId, yawDeg: number) => {
    setCustomModels((prev) => {
      const existing = prev[targetId];
      if (!existing) return prev;
      const updated = { ...existing, yawOffsetDeg: yawDeg };
      saveCustomModelToDB(updated).catch(() => {});
      return { ...prev, [targetId]: updated };
    });
    syncYawToCodeDisk(targetId, yawDeg).catch(() => {});
  }, []);

  const handleCustomStatus = useCallback(
    (
      id: CarModelId,
      status: { source: 'builtin' | 'code' | 'uploaded'; fileName?: string; error?: string }
    ) => {
      setCustomStatus((prev) => ({ ...prev, [id]: status }));
      if (status.error) {
        setToastMessage(`${CAR_MODELS[id].shortName}: ${status.error}`);
      }
    },
    []
  );

  const handleSelectSection = useCallback((nextSection: SectionId) => {
    setIsOrbitMode(false);
    setSection(nextSection);
  }, []);

  const stepSection = useCallback(
    (delta: number) => {
      const idx = NAV_ITEMS.findIndex((i) => i.id === section);
      const nextIdx = Math.max(0, Math.min(NAV_ITEMS.length - 1, idx + delta));
      if (nextIdx !== idx) {
        setIsOrbitMode(false);
        setSection(NAV_ITEMS[nextIdx].id);
      }
    },
    [section]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        searchOpen ||
        showroomOpen ||
        attachModalTarget !== null ||
        crestMode !== 'hidden'
      ) {
        if (e.key === 'Escape') {
          setSearchOpen(false);
          setShowroomOpen(false);
          setAttachModalTarget(null);
          if (crestMode === 'outro') setCrestMode('hidden');
        }
        return;
      }

      if (e.key === 'Escape' && isOrbitMode) {
        setIsOrbitMode(false);
        return;
      }
      if (isOrbitMode) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        stepSection(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        stepSection(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    crestMode,
    isOrbitMode,
    searchOpen,
    showroomOpen,
    attachModalTarget,
    stepSection,
  ]);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (
        isOrbitMode ||
        searchOpen ||
        showroomOpen ||
        attachModalTarget !== null ||
        crestMode !== 'hidden'
      ) {
        return;
      }
      if (Math.abs(e.deltaY) < 28) return;

      const now = Date.now();
      if (now - wheelLockRef.current < 850) return;
      wheelLockRef.current = now;

      stepSection(e.deltaY > 0 ? 1 : -1);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [
    crestMode,
    isOrbitMode,
    searchOpen,
    showroomOpen,
    attachModalTarget,
    stepSection,
  ]);

  const handleShare = useCallback(
    (platform: string) => {
      if (navigator.clipboard && window.location?.href) {
        navigator.clipboard.writeText(window.location.href).catch(() => {});
      }
      setToastMessage(
        `Link for ${CAR_MODELS[modelId].shortName} ready to share on ${platform}`
      );
    },
    [modelId]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const showUI = crestMode === 'hidden';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#F2F2F2]">
      {/* Dedicated WebGL 3D Viewport */}
      <PorscheScene
        modelId={modelId}
        section={section}
        bodyVariant={bodyVariant}
        paintId={paintId}
        activeHotspotId={activeHotspotId}
        isOrbitMode={isOrbitMode}
        spoilerOpen={spoilerOpen}
        lightsOn={lightsOn}
        introComplete={introComplete}
        customModels={customModels}
        onCustomModelStatus={handleCustomStatus}
      />

      {/* Persistent Top Bar & Navigation */}
      <TopBar
        modelId={modelId}
        activeSection={section}
        onSelectSection={handleSelectSection}
        onOpenSearch={() => setSearchOpen(true)}
        onReplayIntro={() => setCrestMode('outro')}
        showContent={showUI}
      />

      {/* Left Pagination Rail & Right Utility / 360° Rail */}
      <SideRails
        activeSection={section}
        onPrev={() => stepSection(-1)}
        onNext={() => stepSection(1)}
        isOrbitMode={isOrbitMode}
        onToggleOrbit={() => setIsOrbitMode((v) => !v)}
        onOpenShowroom={() => setShowroomOpen(true)}
        onShare={handleShare}
        showContent={showUI}
      />

      {/* Section Typography, Metrics, Model Switcher & Attach Buttons */}
      <SectionOverlays
        modelId={modelId}
        onSelectModel={handleSelectModel}
        onOpenAttachModel={(id) => setAttachModalTarget(id)}
        customModelSources={{
          'porsche-911': customStatus['porsche-911'].source,
          'mustang-65': customStatus['mustang-65'].source,
        }}
        section={section}
        onSelectSection={handleSelectSection}
        bodyVariant={bodyVariant}
        onSelectBodyVariant={setBodyVariant}
        paintId={paintId}
        onSelectPaint={setPaintId}
        activeHotspotId={activeHotspotId}
        onSelectHotspot={setActiveHotspotId}
        isOrbitMode={isOrbitMode}
        onExitOrbit={() => setIsOrbitMode(false)}
        spoilerOpen={spoilerOpen}
        onToggleSpoiler={() => setSpoilerOpen((s) => !s)}
        lightsOn={lightsOn}
        onToggleLights={() => setLightsOn((l) => !l)}
        showContent={showUI}
      />

      {/* Intro & Outro Brand Emblem Morph */}
      <IntroCrestOverlay
        modelId={modelId}
        mode={crestMode}
        onIntroComplete={() => {
          setCrestMode('hidden');
          setIntroComplete(true);
        }}
        onCloseOutro={() => setCrestMode('hidden')}
      />

      {/* Attach .glb / .gltf / buffer.bin Modal */}
      <CustomModelModal
        open={attachModalTarget !== null}
        targetModelId={attachModalTarget || modelId}
        activeCustomModel={
          attachModalTarget ? customModels[attachModalTarget] : null
        }
        isSavedInCode={
          attachModalTarget ? diskSynced[attachModalTarget] : false
        }
        statusInfo={
          attachModalTarget ? customStatus[attachModalTarget] : undefined
        }
        onClose={() => setAttachModalTarget(null)}
        onApplyCustomModel={handleApplyCustomModel}
        onResetCustomModel={handleResetCustomModel}
        onChangeYaw={handleChangeYaw}
        onSyncToCode={async (id) => {
          const rec = customModels[id];
          if (!rec) return false;
          const ok = await syncModelToCodeDisk(rec);
          if (ok) {
            setDiskSynced((prev) => ({ ...prev, [id]: true }));
            setToastMessage(
              `Saved ${rec.entryFileName} as default in src/assets/models/${id}/`
            );
          }
          return ok;
        }}
      />

      {/* Search & Showroom Modals */}
      <SearchModal
        open={searchOpen}
        modelId={modelId}
        onSelectModel={handleSelectModel}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleSelectSection}
        onSelectHotspot={setActiveHotspotId}
      />
      <ShowroomModal
        open={showroomOpen}
        onClose={() => setShowroomOpen(false)}
      />

      {/* Ephemeral Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 bg-[#141414] text-white text-xs px-4 py-2.5 shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
}
