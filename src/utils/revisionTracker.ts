import type {
  DesignRevisionChange,
  DesignRevisionEntry,
  SimParams,
} from '../types/engineering';
import { DEFAULT_PARAMS } from '../engine/physics';
import { applySeriesModelPreset } from '../data/towerSeriesData';

export const PARAMS_STORAGE_KEY = 'cw_params_v2';
export const REVISION_LOG_STORAGE_KEY = 'cw_revision_log_v2';
const LEGACY_PARAMS_KEY = 'cw_params_v1';
const LEGACY_REVISION_KEY = 'cw_revision_log_v1';

interface ParamMeta {
  labelId: string;
  labelEn: string;
  unit?: string;
  decimals?: number;
}

const TRACKED_PARAM_META: Partial<Record<keyof SimParams, ParamMeta>> = {
  towerWidth: { labelId: 'Lebar Menara (W)', labelEn: 'Tower Width (W)', unit: 'm', decimals: 2 },
  towerHeight: { labelId: 'Tinggi Casing (H)', labelEn: 'Casing Height (H)', unit: 'm', decimals: 2 },
  fillHeight: { labelId: 'Tinggi Fill Media', labelEn: 'Fill Media Height', unit: 'm', decimals: 2 },
  fillType: { labelId: 'Tipe Fill Media', labelEn: 'Fill Media Type' },
  fanDiameter: { labelId: 'Diameter Fan', labelEn: 'Fan Diameter', unit: 'm', decimals: 2 },
  fanBlades: { labelId: 'Jumlah Bilah Fan', labelEn: 'Fan Blades', decimals: 0 },
  bladePitchDeg: { labelId: 'Sudut Pitch Bilah', labelEn: 'Blade Pitch Angle', unit: '°', decimals: 1 },
  fanRatedRpm: { labelId: 'RPM Nominal Fan', labelEn: 'Fan Rated RPM', unit: 'RPM', decimals: 0 },
  vfdPercent: { labelId: 'Kecepatan VFD Fan', labelEn: 'Fan VFD Speed', unit: '%', decimals: 1 },
  louverAngleDeg: { labelId: 'Sudut Louver Masuk', labelEn: 'Inlet Louver Angle', unit: '°', decimals: 0 },
  casingThicknessMm: { labelId: 'Tebal Casing FRP', labelEn: 'FRP Casing Thickness', unit: 'mm', decimals: 1 },
  barrierAttenDb: { labelId: 'Atenuasi Akustik', labelEn: 'Acoustic Barrier Atten.', unit: 'dB', decimals: 1 },
  waterFlowM3h: { labelId: 'Debit Air Sirkulasi', labelEn: 'Water Flow Rate', unit: 'm³/h', decimals: 1 },
  tHot: { labelId: 'Suhu Air Panas (T_hot)', labelEn: 'Hot Water Temp (T_hot)', unit: '°C', decimals: 1 },
  tColdTarget: { labelId: 'Target Air Dingin', labelEn: 'Cold Water Target', unit: '°C', decimals: 1 },
  tDryBulb: { labelId: 'Suhu Dry Bulb', labelEn: 'Dry Bulb Temp', unit: '°C', decimals: 1 },
  tWetBulb: { labelId: 'Suhu Wet Bulb', labelEn: 'Wet Bulb Temp', unit: '°C', decimals: 1 },
  cyclesOfConc: { labelId: 'Siklus Konsentrasi (CoC)', labelEn: 'Cycles of Concentration', decimals: 2 },
  useAcidControl: { labelId: 'Kontrol pH Asam', labelEn: 'Acid pH Control' },
  targetPhAcid: { labelId: 'Target pH Asam', labelEn: 'Acid Target pH', decimals: 2 },
  useMolybdate: { labelId: 'Inhibitor Molybdate', labelEn: 'Molybdate Inhibitor' },
  windSpeedMs: { labelId: 'Kecepatan Angin', labelEn: 'Wind Speed', unit: 'm/s', decimals: 1 },
  seismicZone: { labelId: 'Zona Seismik (Ss)', labelEn: 'Seismic Zone (Ss)', unit: 'g', decimals: 2 },
  observerDistM: { labelId: 'Jarak Pengamat Bising', labelEn: 'Noise Observer Dist.', unit: 'm', decimals: 0 },
  biocideProgram: { labelId: 'Program Biosida', labelEn: 'Biocide Program' },
  elevationM: { labelId: 'Elevasi Lokasi', labelEn: 'Site Elevation', unit: 'm', decimals: 0 },
};

const FILL_LABELS: Record<string, string> = {
  film_pvc: 'PVC Film',
  splash_grid: 'Splash Grid',
  high_eff: 'High-Eff Film',
};

export function formatParamValue(key: keyof SimParams, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'ON' : 'OFF';
  if (key === 'fillType' && typeof value === 'string') return FILL_LABELS[value] ?? value;
  const meta = TRACKED_PARAM_META[key];
  if (typeof value === 'number') {
    const dec = meta?.decimals ?? (Number.isInteger(value) ? 0 : 2);
    const numStr = value.toFixed(dec).replace(/\.00$/, '');
    return meta?.unit ? `${numStr} ${meta.unit}` : numStr;
  }
  return value === undefined || value === null ? '-' : String(value);
}

/** Generate sequential ISO drawing revision code: 0 -> REV A, 1 -> REV B, ..., 26 -> REV AA */
export function getNextRevCode(existingCount: number): string {
  const index = existingCount + 1; // REV A is baseline (0)
  let n = index;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `REV ${letters}`;
}

export function getBaselineParamsForModel(modelId?: string): SimParams {
  const preset = applySeriesModelPreset(modelId ?? DEFAULT_PARAMS.seriesModelId ?? 'XF-250');
  return { ...DEFAULT_PARAMS, ...preset };
}

export function computeParamDiffs(
  before: SimParams,
  after: SimParams,
  keys?: (keyof SimParams)[],
): DesignRevisionChange[] {
  const targetKeys =
    keys ?? (Object.keys(TRACKED_PARAM_META) as (keyof SimParams)[]);
  const changes: DesignRevisionChange[] = [];

  for (const key of targetKeys) {
    const b = before[key];
    const a = after[key];
    if (b === a) continue;
    if (typeof b === 'number' && typeof a === 'number' && Math.abs(b - a) < 1e-6) continue;
    const meta = TRACKED_PARAM_META[key];
    changes.push({
      key,
      labelId: meta?.labelId ?? String(key),
      labelEn: meta?.labelEn ?? String(key),
      before: formatParamValue(key, b),
      after: formatParamValue(key, a),
    });
  }
  return changes;
}

export function loadStoredParams(): Partial<SimParams> | null {
  if (typeof window === 'undefined') return null;
  try {
    window.localStorage.removeItem(LEGACY_PARAMS_KEY);
    const raw = window.localStorage.getItem(PARAMS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Partial<SimParams>) : null;
  } catch {
    return null;
  }
}

export function saveStoredParams(params: SimParams): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PARAMS_STORAGE_KEY, JSON.stringify(params));
  } catch {
    // Ignore storage errors inside restricted iframes
  }
}

export function loadStoredRevisions(): DesignRevisionEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    window.localStorage.removeItem(LEGACY_REVISION_KEY);
    const raw = window.localStorage.getItem(REVISION_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as DesignRevisionEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredRevisions(entries: DesignRevisionEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REVISION_LOG_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage errors inside restricted iframes
  }
}

export function clearDesignStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_PARAMS_KEY);
    window.localStorage.removeItem(LEGACY_REVISION_KEY);
    window.localStorage.removeItem(PARAMS_STORAGE_KEY);
    window.localStorage.removeItem(REVISION_LOG_STORAGE_KEY);
  } catch {
    // Ignore storage errors inside restricted iframes
  }
}
