import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileCode2,
  FolderUp,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CAR_MODELS, CarModelId } from '../data/carModels';
import {
  filesToStoredModelFiles,
  StoredCustomModel,
  StoredModelFile,
} from '../utils/customModelStorage';
import {
  inspectGltfDependencies,
  validateModelEntryFile,
} from '../three/customModelLoader';

interface CustomModelModalProps {
  open: boolean;
  targetModelId: CarModelId;
  activeCustomModel: StoredCustomModel | null;
  isSavedInCode?: boolean;
  statusInfo?: {
    source: 'builtin' | 'code' | 'uploaded';
    fileName?: string;
    error?: string;
  };
  onClose: () => void;
  onApplyCustomModel: (
    modelId: CarModelId,
    record: StoredCustomModel
  ) => Promise<void>;
  onResetCustomModel: (modelId: CarModelId) => Promise<void>;
  onChangeYaw: (modelId: CarModelId, yawDeg: number) => void;
  onSyncToCode?: (modelId: CarModelId) => Promise<boolean>;
}

function pickEntryFile(files: StoredModelFile[]): StoredModelFile | undefined {
  return (
    files.find((f) => /\.glb$/i.test(f.name)) ||
    files.find((f) => /\.gltf$/i.test(f.name))
  );
}

async function computeMissingDeps(
  files: StoredModelFile[],
  targetModelId: CarModelId
): Promise<string[]> {
  const entry = pickEntryFile(files);
  if (!entry || /\.glb$/i.test(entry.name)) {
    return [];
  }

  const info = await inspectGltfDependencies(entry);
  const presentNames = new Set(
    files.map((f) => {
      const lower = f.name.toLowerCase();
      return lower.split('/').pop() || lower;
    })
  );
  const hasAnyBin = files.some((f) => /\.bin$/i.test(f.name));

  return info.requiredUris.filter((uri) => {
    const base = uri.split('/').pop()?.toLowerCase() || uri.toLowerCase();
    if (base.endsWith('.bin') && hasAnyBin) return false;
    if (
      targetModelId === 'mustang-65' &&
      /^image[0-6]\.(png|jpg|jpeg)$/i.test(base)
    ) {
      return false;
    }
    return !presentNames.has(base);
  });
}

export const CustomModelModal: React.FC<CustomModelModalProps> = ({
  open,
  targetModelId,
  activeCustomModel,
  isSavedInCode = false,
  statusInfo,
  onClose,
  onApplyCustomModel,
  onResetCustomModel,
  onChangeYaw,
  onSyncToCode,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stagedFiles, setStagedFiles] = useState<StoredModelFile[]>([]);
  const [missingDeps, setMissingDeps] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const modelConfig = CAR_MODELS[targetModelId];

  useEffect(() => {
    if (!open) return;
    setStagedFiles(activeCustomModel?.files || []);
    setLocalError(null);
  }, [open, targetModelId, activeCustomModel]);

  useEffect(() => {
    let active = true;
    computeMissingDeps(stagedFiles, targetModelId).then((missing) => {
      if (active) setMissingDeps(missing);
    });
    return () => {
      active = false;
    };
  }, [stagedFiles, targetModelId]);

  if (!open) return null;

  const entryFile = pickEntryFile(stagedFiles);
  const binFiles = stagedFiles.filter((f) => /\.bin$/i.test(f.name));
  const textureFiles = stagedFiles.filter((f) =>
    /\.(png|jpg|jpeg|webp)$/i.test(f.name)
  );

  const applyFiles = async (filesToApply: StoredModelFile[]) => {
    const chosenEntry = pickEntryFile(filesToApply);
    if (!chosenEntry) {
      setLocalError('Please attach a .glb or .gltf file.');
      return;
    }

    const validationError = await validateModelEntryFile(chosenEntry);
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setSaving(true);
    setLocalError(null);
    try {
      const record: StoredCustomModel = {
        modelId: targetModelId,
        entryFileName: chosenEntry.name,
        files: filesToApply,
        yawOffsetDeg: activeCustomModel?.yawOffsetDeg ?? 0,
        updatedAt: Date.now(),
      };
      await onApplyCustomModel(targetModelId, record);
      onClose();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to load 3D model'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFilesSelected = async (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setLocalError(null);
    const converted = await filesToStoredModelFiles(Array.from(incoming));
    const hasNewModelEntry = converted.some((f) =>
      /\.(glb|gltf)$/i.test(f.name)
    );

    let nextFiles: StoredModelFile[];
    if (hasNewModelEntry) {
      // Fresh model selection: replace stale previous .glb/.gltf/.bin files so the old model never persists
      nextFiles = converted;
    } else {
      // Companion files (e.g. buffer.bin or textures) added to current model
      const map = new Map<string, StoredModelFile>();
      for (const f of stagedFiles) map.set(f.name.toLowerCase(), f);
      for (const f of converted) map.set(f.name.toLowerCase(), f);
      nextFiles = Array.from(map.values());
    }

    setStagedFiles(nextFiles);

    const chosenEntry = pickEntryFile(nextFiles);
    if (!chosenEntry) return;

    const validationError = await validateModelEntryFile(chosenEntry);
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    const missing = await computeMissingDeps(nextFiles, targetModelId);
    setMissingDeps(missing);

    // Auto-apply immediately when a valid .glb is selected or a complete .gltf bundle has no missing deps
    const isGlb = /\.glb$/i.test(chosenEntry.name);
    if (isGlb || missing.length === 0) {
      await applyFiles(nextFiles);
    }
  };

  const handleRemoveFile = (fileName: string) => {
    setStagedFiles((prev) => prev.filter((f) => f.name !== fileName));
  };

  const handleApply = async () => {
    await applyFiles(stagedFiles);
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await onResetCustomModel(targetModelId);
      setStagedFiles([]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const currentYaw = activeCustomModel?.yawOffsetDeg ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Attach 3D model for ${modelConfig.shortName}`}
    >
      <div
        className="w-full max-w-xl bg-white shadow-2xl border border-black/10 p-6 md:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#7A7A7A]">
              Auto-Replace 3D Model · {modelConfig.shortName}
            </p>
            <h2 className="font-display text-xl font-bold text-[#141414] mt-1">
              Attach .glb / .gltf &amp; buffer.bin
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model upload modal"
            className="w-8 h-8 flex items-center justify-center text-[#7A7A7A] hover:text-[#141414] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Status */}
        <div className="mt-4 p-3 bg-[#F6F5F0] border border-black/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-[#333333]">
            Active source:{' '}
            <span className="font-semibold text-[#141414]">
              {statusInfo?.source === 'uploaded'
                ? isSavedInCode
                  ? `Saved in code & browser (${statusInfo.fileName})`
                  : `Browser cache (${statusInfo.fileName})`
                : statusInfo?.source === 'code'
                ? `Default code model (${statusInfo.fileName})`
                : 'Built-in procedural 3D'}
            </span>
          </div>
          {activeCustomModel && !isSavedInCode && onSyncToCode ? (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSyncToCode(targetModelId);
                } finally {
                  setSaving(false);
                }
              }}
              className="px-2.5 py-1 bg-[#141414] text-white text-[11px] font-medium hover:bg-[#2A2A2A] cursor-pointer disabled:opacity-50"
            >
              Save as code default
            </button>
          ) : (
            <span className="font-mono text-[11px] text-[#7A7A7A]">
              src/assets/models/{targetModelId}/
            </span>
          )}
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-4 border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
            dragOver
              ? 'border-[#141414] bg-[#FAF7EE]'
              : 'border-black/20 hover:border-black/45 bg-[#FAFAFA]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <FolderUp className="w-7 h-7 mx-auto text-[#141414] stroke-[1.75]" />
          <p className="mt-2.5 text-sm font-semibold text-[#141414]">
            Drag and drop files here or click to browse
          </p>
          <p className="mt-1 text-xs text-[#7A7A7A]">
            Select a <span className="font-mono">.glb</span> or{' '}
            <span className="font-mono">.gltf + buffer.bin</span> pair (plus textures if needed)
          </p>
        </div>

        {/* Attached Files Summary */}
        {stagedFiles.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#555555]">
              <span>Attached files ({stagedFiles.length}):</span>
              <button
                type="button"
                onClick={() => setStagedFiles([])}
                className="text-xs text-[#7A7A7A] hover:text-[#141414] cursor-pointer"
              >
                Clear list
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto border border-black/10 divide-y divide-black/5 bg-white text-xs">
              {stagedFiles.map((f) => (
                <div
                  key={f.name}
                  className="px-3 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="font-mono text-[#141414] truncate flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    {f.name}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#8C8C8C] tabular-nums">
                      {(f.buffer.byteLength / 1024).toFixed(0)} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(f.name)}
                      aria-label={`Remove ${f.name}`}
                      className="text-[#999999] hover:text-[#141414] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#666666]">
              <span>
                Model: {entryFile ? entryFile.name : 'not selected'}
              </span>
              <span>·</span>
              <span>Binary buffers (.bin): {binFiles.length}</span>
              <span>·</span>
              <span>Textures: {textureFiles.length}</span>
            </div>
          </div>
        )}

        {/* Missing Dependency Prompt (e.g. buffer.bin needed for .gltf) */}
        {missingDeps.length > 0 && (
          <div className="mt-3 p-3 bg-amber-50 border border-amber-300 text-xs text-amber-900">
            <div className="font-semibold">
              Additional files required for .gltf:
            </div>
            <div className="mt-1 font-mono text-[11px]">
              {missingDeps.join(', ')}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2 px-2.5 py-1 bg-amber-900 text-white text-[11px] font-medium hover:bg-amber-800 cursor-pointer"
            >
              Attach buffer.bin / textures
            </button>
          </div>
        )}

        {(localError || statusInfo?.error) && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 text-xs text-red-800">
            {localError || statusInfo?.error}
          </div>
        )}

        {/* Orientation Calibration for active custom model */}
        {activeCustomModel && (
          <div className="mt-4 pt-3 border-t border-black/10 flex items-center justify-between gap-3">
            <span className="text-xs text-[#555555]">
              Studio orientation ({currentYaw}°):
            </span>
            <button
              type="button"
              onClick={() => onChangeYaw(targetModelId, (currentYaw + 90) % 360)}
              className="px-3 py-1.5 border border-black/15 text-xs font-medium text-[#141414] hover:bg-[#F3F3F1] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate 90°</span>
            </button>
          </div>
        )}

        {/* Code Auto-Replace Note */}
        <div className="mt-4 flex items-start gap-2 text-[11px] text-[#7A7A7A]">
          <FileCode2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Files are automatically saved to browser storage and to{' '}
            <span className="font-mono text-[#141414]">
              src/assets/models/{targetModelId}/
            </span>{' '}
            for auto-replacement on startup.
          </span>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {(activeCustomModel || statusInfo?.source === 'code') ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="px-3.5 py-2 border border-black/15 text-xs font-medium text-[#141414] hover:bg-[#F3F3F1] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to built-in 3D</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#555555] hover:text-[#141414] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!entryFile || saving}
              onClick={handleApply}
              className="px-4 py-2 bg-[#141414] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#2A2A2A] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {saving ? 'Applying...' : 'Apply & Auto-Replace'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
