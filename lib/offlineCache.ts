import type { AirSnapshot } from './schema';

const DB_NAME = 'airnest_offline_db';
const STORE_NAME = 'snapshots';
const KEY = 'latest_air';
const LS_KEY = 'airnest-latest-air-fallback';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineAirSnapshot(snapshot: AirSnapshot): Promise<void> {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback already saved in localStorage
  }
}

export async function loadOfflineAirSnapshot(): Promise<AirSnapshot | null> {
  try {
    const db = await openDb();
    const res = await new Promise<AirSnapshot | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as AirSnapshot | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (res) return res;
  } catch {
    // fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as AirSnapshot) : null;
  } catch {
    return null;
  }
}
