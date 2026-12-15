import { CarModelId } from '../data/carModels';

export interface StoredModelFile {
  name: string;
  type: string;
  buffer: ArrayBuffer;
}

export interface StoredCustomModel {
  modelId: CarModelId;
  entryFileName: string;
  files: StoredModelFile[];
  yawOffsetDeg: number;
  updatedAt: number;
}

const DB_NAME = 'car_showcase_custom_models_v1';
const STORE_NAME = 'models';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'modelId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomModelToDB(
  record: StoredCustomModel
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadCustomModelFromDB(
  modelId: CarModelId
): Promise<StoredCustomModel | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(modelId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredCustomModel) || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteCustomModelFromDB(
  modelId: CarModelId
): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(modelId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function filesToStoredModelFiles(
  fileList: File[]
): Promise<StoredModelFile[]> {
  return Promise.all(
    fileList.map(async (f) => ({
      name: (f.webkitRelativePath || f.name).replace(/^\/+/, ''),
      type: f.type || 'application/octet-stream',
      buffer: await f.arrayBuffer(),
    }))
  );
}

export interface DiskModelStatus {
  entryFileName: string | null;
  yawOffsetDeg: number;
  files: { name: string; size: number }[];
  updatedAt: number;
}

export async function fetchDiskModelStatus(): Promise<
  Record<CarModelId, DiskModelStatus> | null
> {
  try {
    const res = await fetch('/api/model-sync/status');
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as Record<CarModelId, DiskModelStatus>;
  } catch {
    return null;
  }
}

export function doesDiskMatchRecord(
  disk: DiskModelStatus | undefined,
  record: StoredCustomModel
): boolean {
  if (!disk || !disk.entryFileName) return false;
  const entryBase = record.entryFileName.split('/').pop() || record.entryFileName;
  if (disk.entryFileName.toLowerCase() !== entryBase.toLowerCase()) return false;
  if (disk.yawOffsetDeg !== record.yawOffsetDeg) return false;

  const diskMap = new Map(
    disk.files.map((f) => [f.name.toLowerCase(), f.size])
  );
  for (const f of record.files) {
    const base = (f.name.split('/').pop() || f.name).toLowerCase();
    if (diskMap.get(base) !== f.buffer.byteLength) return false;
  }
  return true;
}

const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB raw binary chunks (always safe under Cloud Run 32 MiB cap)

export async function syncModelToCodeDisk(
  record: StoredCustomModel
): Promise<boolean> {
  try {
    const beginRes = await fetch('/api/model-sync/begin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelId: record.modelId,
        entryFileName:
          record.entryFileName.split('/').pop() || record.entryFileName,
        yawOffsetDeg: record.yawOffsetDeg,
        updatedAt: record.updatedAt,
      }),
    });
    if (!beginRes.ok) return false;

    for (const file of record.files) {
      const baseName = file.name.split('/').pop() || file.name;
      const total = file.buffer.byteLength;
      if (total === 0) {
        const res = await fetch('/api/model-sync/chunk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-model-id': record.modelId,
            'x-file-name': encodeURIComponent(baseName),
            'x-append': '0',
          },
          body: new Uint8Array(0),
        });
        if (!res.ok) return false;
        continue;
      }

      for (let offset = 0; offset < total; offset += CHUNK_SIZE) {
        const slice = file.buffer.slice(
          offset,
          Math.min(offset + CHUNK_SIZE, total)
        );
        const res = await fetch('/api/model-sync/chunk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-model-id': record.modelId,
            'x-file-name': encodeURIComponent(baseName),
            'x-append': offset > 0 ? '1' : '0',
          },
          body: slice,
        });
        if (!res.ok) return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

export async function syncYawToCodeDisk(
  modelId: CarModelId,
  yawOffsetDeg: number
): Promise<boolean> {
  try {
    const res = await fetch('/api/model-sync/meta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId, yawOffsetDeg }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
