export interface OffsetData {
  offset: string;
  verified: boolean;
  lowestCs?: string;
  highestCs?: string;
  knownCs: string[];
}

export const INITIAL_OFFSETS: Record<string, OffsetData> = {
  "9112252202": { offset: "892113172268", verified: true, knownCs: [] },
  "9112252204": { offset: "892113162644", verified: true, knownCs: [] },
  "9112252205": { offset: "892113162644", verified: true, knownCs: [] },
  "9112252206": { offset: "892113162644", verified: true, knownCs: [] },
  "9112250513": { offset: "72010469018", verified: true, knownCs: [] },
  "9124221006": { offset: "721181900642", verified: true, knownCs: [] },
  "9123141113": { offset: "721083511882", verified: true, knownCs: [] }
};

const STORAGE_KEY = 'utility_ledger_pro_offsets';

export const loadOffsets = (): Record<string, OffsetData> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      // Migrate old data if necessary
      const parsed = JSON.parse(stored);
      const migrated: Record<string, OffsetData> = {};
      
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'string') {
          migrated[key] = { offset: value, verified: false, knownCs: [] };
        } else {
          migrated[key] = value as OffsetData;
        }
      }
      return migrated;
    }
  } catch (e) {
    console.error('Failed to load offsets from localStorage', e);
  }
  return { ...INITIAL_OFFSETS };
};

export const saveOffsets = (offsets: Record<string, OffsetData>) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(offsets));
  } catch (e) {
    console.error('Failed to save offsets to localStorage', e);
  }
};

export const exportOffsets = (offsets: Record<string, OffsetData>) => {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(offsets, null, 2));
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute("href", dataStr);
  downloadAnchorNode.setAttribute("download", "utility_ledger_backup.json");
  document.body.appendChild(downloadAnchorNode); 
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
};
