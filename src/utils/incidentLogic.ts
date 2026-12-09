import type {
  IncidentAnalysisResult,
  IncidentCategory,
  IncidentPriority,
  IncidentRecord,
  IncidentStatus,
  UserPreferences,
} from '../types/incident';

export const INCIDENT_CATEGORIES: IncidentCategory[] = [
  'Natural Disaster',
  'Infrastructure',
  'Fire & Hazmat',
  'Medical',
  'Utility Outage',
  'Traffic & Transit',
  'Security & Public Safety',
  'Other',
];

export const INCIDENT_PRIORITIES: IncidentPriority[] = ['Critical', 'High', 'Medium', 'Low'];

export const INCIDENT_STATUSES: IncidentStatus[] = [
  'Under Review',
  'Action Planned',
  'Monitoring',
  'Resolved',
];

const VALID_CATEGORY_SET: ReadonlySet<string> = new Set(INCIDENT_CATEGORIES);
const VALID_PRIORITY_SET: ReadonlySet<string> = new Set(INCIDENT_PRIORITIES);
const VALID_STATUS_SET: ReadonlySet<string> = new Set(INCIDENT_STATUSES);
const FIRESTORE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function isValidIncidentCategory(val: unknown): val is IncidentCategory {
  return typeof val === 'string' && VALID_CATEGORY_SET.has(val);
}

export function isValidIncidentPriority(val: unknown): val is IncidentPriority {
  return typeof val === 'string' && VALID_PRIORITY_SET.has(val);
}

export function isValidIncidentStatus(val: unknown): val is IncidentStatus {
  return typeof val === 'string' && VALID_STATUS_SET.has(val);
}

export function isValidFirestoreId(id: unknown, minLen = 1, maxLen = 128): id is string {
  return (
    typeof id === 'string' &&
    id.length >= minLen &&
    id.length <= maxLen &&
    FIRESTORE_ID_PATTERN.test(id)
  );
}

export function isValidLatitude(lat: unknown): lat is number {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: unknown): lng is number {
  return typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

export function parseTimestampMs(isoString: unknown): number {
  if (typeof isoString === 'number') {
    return Number.isFinite(isoString) ? isoString : Number.NaN;
  }
  if (typeof isoString !== 'string') return Number.NaN;
  const trimmed = isoString.trim();
  if (!trimmed) return Number.NaN;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : Number.NaN;
}

export interface PriorityRuleSpec {
  level: IncidentPriority;
  criteria: string;
  targetResponseWindow: string;
}

export const PRIORITY_DEFINITIONS: Record<IncidentPriority, PriorityRuleSpec> = {
  Critical: {
    level: 'Critical',
    criteria:
      'Immediate threat to life, active structural collapse, energized downed lines, uncontained hazmat, or acute mass-casualty risk.',
    targetResponseWindow: 'Immediate manual escalation to official emergency services (e.g., 911)',
  },
  High: {
    level: 'High',
    criteria:
      'Significant safety hazard, blocked primary corridor, escalating fire/smoke risk, or widespread service disruption with active exposure.',
    targetResponseWindow: 'Rapid verification and safety perimeter guidance within 15–30 minutes',
  },
  Medium: {
    level: 'Medium',
    criteria:
      'Localized hazard or infrastructure disruption without immediate life safety threat; requires coordination and monitoring.',
    targetResponseWindow: 'Scheduled municipal or utility coordination and status follow-up',
  },
  Low: {
    level: 'Low',
    criteria:
      'Minor property or non-urgent maintenance concern, or hazard already contained/cleared with residual monitoring.',
    targetResponseWindow: 'Routine logging and verification for closure',
  },
};

export interface OfficialResourceItem {
  id: string;
  name: string;
  contact: string;
  scope: string;
  url: string;
}

export const OFFICIAL_RESOURCES_DIRECTORY: OfficialResourceItem[] = [
  {
    id: 'res-911',
    name: 'Local Emergency Services (Fire / Police / EMS)',
    contact: 'Dial 911 (US/Canada) or local emergency number (e.g., 112 / 999)',
    scope: 'Immediate life-safety threats, active fire, medical emergencies, or downed live wires',
    url: 'https://www.911.gov/',
  },
  {
    id: 'res-poison',
    name: 'Poison Control & Chemical Exposure',
    contact: '1-800-222-1222 (US) · 24/7 confidential guidance',
    scope: 'Suspected chemical fumes, hazardous spills, or toxic ingestion/inhalation',
    url: 'https://www.poison.org/',
  },
  {
    id: 'res-988',
    name: 'Suicide & Crisis Lifeline',
    contact: 'Call or text 988 (US/Canada)',
    scope: 'Acute behavioral health or emotional crisis support',
    url: 'https://988lifeline.org/',
  },
  {
    id: 'res-ready',
    name: 'Ready.gov & FEMA Hazard Preparedness',
    contact: 'ready.gov · 1-800-621-3362',
    scope: 'Flooding, severe storms, power outages, evacuation checklists',
    url: 'https://www.ready.gov/',
  },
  {
    id: 'res-redcross',
    name: 'American Red Cross Shelter & Relief',
    contact: '1-800-733-2767 · redcross.org',
    scope: 'Temporary shelter lookups, disaster relief, family reunification',
    url: 'https://www.redcross.org/',
  },
];

export interface ReportValidationInput {
  description: string;
  locationText: string;
  category: string;
  latitudeText?: string;
  longitudeText?: string;
  hasImage?: boolean;
  hasAudio?: boolean;
}

export interface CoordinateParseResult {
  hasCoordinates: boolean;
  latitude?: number;
  longitude?: number;
  error?: string;
}

export function parseOptionalCoordinates(
  latitudeText?: string,
  longitudeText?: string
): CoordinateParseResult {
  const latTrim = (latitudeText ?? '').trim();
  const lngTrim = (longitudeText ?? '').trim();

  if (!latTrim && !lngTrim) {
    return { hasCoordinates: false };
  }

  if (!latTrim || !lngTrim) {
    return {
      hasCoordinates: false,
      error: 'Provide both latitude and longitude, or leave both blank.',
    };
  }

  const lat = Number(latTrim);
  const lng = Number(lngTrim);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return {
      hasCoordinates: false,
      error: 'Latitude must be a valid number between -90 and 90.',
    };
  }

  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return {
      hasCoordinates: false,
      error: 'Longitude must be a valid number between -180 and 180.',
    };
  }

  return {
    hasCoordinates: true,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  };
}

export function validateReportInput(input: ReportValidationInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const desc = input.description.trim();
  const loc = input.locationText.trim();

  if (!desc && !input.hasImage && !input.hasAudio) {
    errors.description =
      'Provide an emergency description, or attach an image or audio recording to analyze.';
  } else if (desc && desc.length < 10 && !input.hasImage && !input.hasAudio) {
    errors.description =
      'Description must be at least 10 characters when no media attachment is provided.';
  } else if (desc.length > 5000) {
    errors.description = 'Description must not exceed 5,000 characters.';
  }

  if (!loc || loc.length < 2) {
    errors.locationText =
      'Location description is required (e.g., cross-streets, neighborhood, or facility).';
  } else if (loc.length > 300) {
    errors.locationText = 'Location description must not exceed 300 characters.';
  }

  if (!isValidIncidentCategory(input.category)) {
    errors.category = 'Select a valid incident category.';
  }

  const coordResult = parseOptionalCoordinates(input.latitudeText, input.longitudeText);
  if (coordResult.error) {
    errors.coordinates = coordResult.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface DashboardMetrics {
  total: number;
  criticalAndHigh: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  underReview: number;
  actionPlanned: number;
  monitoring: number;
  resolved: number;
  withCoordinates: number;
  demoCount: number;
  savedCount: number;
  categoryBreakdown: Array<{ category: IncidentCategory; count: number }>;
}

export function computeDashboardMetrics(incidents: IncidentRecord[]): DashboardMetrics {
  let criticalCount = 0;
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let underReview = 0;
  let actionPlanned = 0;
  let monitoring = 0;
  let resolved = 0;
  let withCoordinates = 0;
  let demoCount = 0;
  let savedCount = 0;

  const catMap = new Map<IncidentCategory, number>();
  for (const cat of INCIDENT_CATEGORIES) {
    catMap.set(cat, 0);
  }

  for (const inc of incidents) {
    if (inc.priority === 'Critical') criticalCount++;
    else if (inc.priority === 'High') highCount++;
    else if (inc.priority === 'Medium') mediumCount++;
    else lowCount++;

    if (inc.status === 'Under Review') underReview++;
    else if (inc.status === 'Action Planned') actionPlanned++;
    else if (inc.status === 'Monitoring') monitoring++;
    else resolved++;

    if (inc.hasCoordinates && isValidCoordinatePair(inc.latitude, inc.longitude)) {
      withCoordinates++;
    }

    if (inc.isDemo) demoCount++;
    else savedCount++;

    catMap.set(inc.category, (catMap.get(inc.category) ?? 0) + 1);
  }

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    total: incidents.length,
    criticalAndHigh: criticalCount + highCount,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
    underReview,
    actionPlanned,
    monitoring,
    resolved,
    withCoordinates,
    demoCount,
    savedCount,
    categoryBreakdown,
  };
}

export interface IncidentFilterOptions {
  search: string;
  priority: IncidentPriority | 'All';
  status: IncidentStatus | 'All';
  category: IncidentCategory | 'All';
  source: 'all' | 'demo' | 'saved';
}

function sortIncidentsNewestFirst(incidents: IncidentRecord[]): IncidentRecord[] {
  const keyed = incidents.map((inc) => {
    const rawTs = parseTimestampMs(inc.updatedAt);
    return {
      inc,
      ts: Number.isFinite(rawTs) ? rawTs : 0,
    };
  });
  keyed.sort((a, b) => b.ts - a.ts);
  return keyed.map((entry) => entry.inc);
}

export function getRecentIncidents(incidents: IncidentRecord[], limitCount = 5): IncidentRecord[] {
  const safeLimit = Math.max(0, Math.floor(limitCount));
  if (safeLimit === 0 || incidents.length === 0) return [];
  return sortIncidentsNewestFirst(incidents).slice(0, safeLimit);
}

export function filterAndSortIncidents(
  incidents: IncidentRecord[],
  filters: IncidentFilterOptions
): IncidentRecord[] {
  const q = filters.search.trim().toLowerCase();

  const matched = incidents.filter((inc) => {
    if (filters.source === 'demo' && !inc.isDemo) return false;
    if (filters.source === 'saved' && inc.isDemo) return false;
    if (filters.priority !== 'All' && inc.priority !== filters.priority) return false;
    if (filters.status !== 'All' && inc.status !== filters.status) return false;
    if (filters.category !== 'All' && inc.category !== filters.category) return false;

    if (q) {
      const fields = [
        inc.id,
        inc.title,
        inc.summary,
        inc.description,
        inc.locationText,
        inc.incidentType,
        inc.category,
        inc.coordinatorNotes,
      ];
      const matchesQuery = fields.some((field) => field.toLowerCase().includes(q));
      if (!matchesQuery) return false;
    }

    return true;
  });

  return sortIncidentsNewestFirst(matched);
}

export function isMapVisibleIncident(inc: IncidentRecord): boolean {
  return inc.hasCoordinates === true && isValidCoordinatePair(inc.latitude, inc.longitude);
}

export function getMapVisibleIncidents(incidents: IncidentRecord[]): IncidentRecord[] {
  return incidents.filter(isMapVisibleIncident);
}

export function partitionMapIncidents(incidents: IncidentRecord[]): {
  mapped: IncidentRecord[];
  unmapped: IncidentRecord[];
} {
  const mapped: IncidentRecord[] = [];
  const unmapped: IncidentRecord[] = [];
  for (const inc of incidents) {
    if (isMapVisibleIncident(inc)) {
      mapped.push(inc);
    } else {
      unmapped.push(inc);
    }
  }
  return { mapped, unmapped };
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const base = typeof val === 'string' ? val : fallback;
  const cleaned = base.trim() || fallback.trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function ensureRuleString(
  val: unknown,
  minLen: number,
  maxLen: number,
  fallback: string
): string {
  const candidate = clampString(val, maxLen, fallback);
  if (candidate.length >= minLen) return candidate;
  const paddedFallback = fallback.trim();
  return paddedFallback.length > maxLen ? paddedFallback.slice(0, maxLen) : paddedFallback;
}

function clampStringList(arr: unknown, maxItems: number, maxItemLen = 300): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => (typeof item === 'string' ? item : String(item ?? '')).trim())
    .filter((item) => item.length > 0)
    .slice(0, maxItems)
    .map((item) => (item.length > maxItemLen ? item.slice(0, maxItemLen) : item));
}

export function createIncidentId(prefix = 'INC'): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export function buildIncidentRecordFromAnalysis(params: {
  analysis: IncidentAnalysisResult;
  description: string;
  category: IncidentCategory;
  locationText: string;
  latitudeText?: string;
  longitudeText?: string;
  hasImageAttachment: boolean;
  imageUrl?: string;
  ownerId: string;
}): IncidentRecord {
  const coords = parseOptionalCoordinates(params.latitudeText, params.longitudeText);
  const now = new Date().toISOString();

  return {
    id: createIncidentId('INC'),
    ownerId: params.ownerId,
    title: ensureRuleString(params.analysis.title, 3, 160, 'Submitted Emergency Report'),
    description: ensureRuleString(params.description, 5, 5000, '[Media-only submission]'),
    category: isValidIncidentCategory(params.category) ? params.category : 'Other',
    priority: isValidIncidentPriority(params.analysis.priority)
      ? params.analysis.priority
      : 'Medium',
    priorityExplanation: ensureRuleString(
      params.analysis.priorityExplanation,
      5,
      1200,
      'Assigned based on available report details.'
    ),
    status: 'Under Review',
    locationText: ensureRuleString(params.locationText, 2, 300, 'Unspecified location'),
    hasCoordinates: coords.hasCoordinates,
    ...(coords.hasCoordinates && coords.latitude !== undefined && coords.longitude !== undefined
      ? { latitude: coords.latitude, longitude: coords.longitude }
      : {}),
    incidentType: ensureRuleString(params.analysis.incidentType, 2, 140, params.category),
    summary: ensureRuleString(
      params.analysis.summary,
      5,
      2000,
      params.description || 'Submitted media report.'
    ),
    potentialHazards: clampStringList(params.analysis.potentialHazards, 12),
    availableEvidence: clampStringList(params.analysis.availableEvidence, 12),
    missingInformation: clampStringList(params.analysis.missingInformation, 12),
    uncertainties: clampStringList(params.analysis.uncertainties, 12),
    recommendedActions: clampStringList(params.analysis.recommendedActions, 15),
    officialResources: clampStringList(params.analysis.officialResources, 10),
    coordinatorNotes: '',
    ...(params.analysis.audioTranscript
      ? { audioTranscript: clampString(params.analysis.audioTranscript, 4000) }
      : {}),
    ...(params.imageUrl ? { imageUrl: params.imageUrl } : {}),
    hasImageAttachment: params.hasImageAttachment,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeFirestorePayload(record: IncidentRecord, ownerId: string) {
  const cleanOwnerId = typeof ownerId === 'string' ? ownerId.trim() : '';
  if (!isValidFirestoreId(cleanOwnerId, 1, 128)) {
    throw new Error('Invalid owner ID for Firestore persistence.');
  }

  const cleanId = typeof record.id === 'string' ? record.id.trim() : '';
  if (!isValidFirestoreId(cleanId, 3, 64)) {
    throw new Error('Invalid incident ID for Firestore persistence.');
  }

  if (!isValidIncidentCategory(record.category)) {
    throw new Error('Invalid incident category for Firestore persistence.');
  }

  if (!isValidIncidentPriority(record.priority)) {
    throw new Error('Invalid incident priority for Firestore persistence.');
  }

  if (!isValidIncidentStatus(record.status)) {
    throw new Error('Invalid incident status for Firestore persistence.');
  }

  let hasCoords = false;
  let latitude: number | undefined;
  let longitude: number | undefined;

  if (record.hasCoordinates) {
    if (!isValidCoordinatePair(record.latitude, record.longitude)) {
      throw new Error(
        'Coordinates must be finite numbers within latitude [-90, 90] and longitude [-180, 180].'
      );
    }
    hasCoords = true;
    latitude = Number((record.latitude as number).toFixed(6));
    longitude = Number((record.longitude as number).toFixed(6));
  } else if (record.latitude !== undefined || record.longitude !== undefined) {
    // Strip stale or invalid coordinate fields whenever hasCoordinates is false
    if (
      (record.latitude !== undefined && !isValidLatitude(record.latitude)) ||
      (record.longitude !== undefined && !isValidLongitude(record.longitude))
    ) {
      throw new Error('Supplied coordinates are malformed or out of geographic range.');
    }
  }

  const cleanDescription = ensureRuleString(record.description, 5, 5000, 'No description provided');

  const base: Record<string, unknown> = {
    id: cleanId,
    ownerId: cleanOwnerId,
    title: ensureRuleString(record.title, 3, 160, 'Untitled Incident'),
    description: cleanDescription,
    category: record.category,
    priority: record.priority,
    priorityExplanation: ensureRuleString(
      record.priorityExplanation,
      5,
      1200,
      'Priority pending review'
    ),
    status: record.status,
    locationText: ensureRuleString(record.locationText, 2, 300, 'Unspecified location'),
    hasCoordinates: hasCoords,
    incidentType: ensureRuleString(record.incidentType, 2, 140, record.category),
    summary: ensureRuleString(record.summary, 5, 2000, cleanDescription),
    potentialHazards: clampStringList(record.potentialHazards, 12),
    availableEvidence: clampStringList(record.availableEvidence, 12),
    missingInformation: clampStringList(record.missingInformation, 12),
    uncertainties: clampStringList(record.uncertainties, 12),
    recommendedActions: clampStringList(record.recommendedActions, 15),
    officialResources: clampStringList(record.officialResources, 10),
    coordinatorNotes: clampString(record.coordinatorNotes, 3000, ''),
    hasImageAttachment: Boolean(record.hasImageAttachment),
    isDemo: false,
  };

  if (hasCoords && latitude !== undefined && longitude !== undefined) {
    base.latitude = latitude;
    base.longitude = longitude;
  }

  if (typeof record.audioTranscript === 'string' && record.audioTranscript.trim().length > 0) {
    base.audioTranscript = clampString(record.audioTranscript, 4000);
  }

  return base;
}

export type EditableIncidentFields = Partial<
  Pick<
    IncidentRecord,
    | 'title'
    | 'description'
    | 'category'
    | 'locationText'
    | 'hasCoordinates'
    | 'latitude'
    | 'longitude'
    | 'coordinatorNotes'
    | 'status'
    | 'priority'
    | 'priorityExplanation'
  >
>;

export function sanitizeFirestoreUpdatePayload(
  incidentId: string,
  updates: EditableIncidentFields
): Record<string, unknown> {
  const cleanId = typeof incidentId === 'string' ? incidentId.trim() : '';
  if (!isValidFirestoreId(cleanId, 3, 64)) {
    throw new Error('Invalid incident ID for update.');
  }

  const out: Record<string, unknown> = {};

  if (updates.title !== undefined) {
    const trimmed = updates.title.trim();
    if (trimmed.length < 3) {
      throw new Error('Headline must be at least 3 characters.');
    }
    out.title = clampString(trimmed, 160);
  }

  if (updates.description !== undefined) {
    const trimmed = updates.description.trim();
    if (trimmed.length < 5) {
      throw new Error('Description must be at least 5 characters.');
    }
    out.description = clampString(trimmed, 5000);
  }

  if (updates.category !== undefined) {
    if (!isValidIncidentCategory(updates.category)) {
      throw new Error('Invalid incident category.');
    }
    out.category = updates.category;
  }

  if (updates.priority !== undefined) {
    if (!isValidIncidentPriority(updates.priority)) {
      throw new Error('Invalid incident priority.');
    }
    out.priority = updates.priority;
  }

  if (updates.status !== undefined) {
    if (!isValidIncidentStatus(updates.status)) {
      throw new Error('Invalid incident status.');
    }
    out.status = updates.status;
  }

  if (updates.priorityExplanation !== undefined) {
    const trimmed = updates.priorityExplanation.trim();
    if (trimmed.length < 5) {
      throw new Error('Priority rationale must be at least 5 characters.');
    }
    out.priorityExplanation = clampString(trimmed, 1200);
  }

  if (updates.locationText !== undefined) {
    const trimmed = updates.locationText.trim();
    if (trimmed.length < 2) {
      throw new Error('Location must be at least 2 characters.');
    }
    out.locationText = clampString(trimmed, 300);
  }

  if (updates.coordinatorNotes !== undefined) {
    out.coordinatorNotes = clampString(updates.coordinatorNotes, 3000, '');
  }

  if (updates.hasCoordinates === false) {
    out.hasCoordinates = false;
  } else if (
    updates.hasCoordinates === true ||
    updates.latitude !== undefined ||
    updates.longitude !== undefined
  ) {
    if (!isValidCoordinatePair(updates.latitude, updates.longitude)) {
      throw new Error(
        'Both latitude [-90, 90] and longitude [-180, 180] must be valid finite numbers.'
      );
    }
    out.hasCoordinates = true;
    out.latitude = Number((updates.latitude as number).toFixed(6));
    out.longitude = Number((updates.longitude as number).toFixed(6));
  }

  return out;
}

export function sanitizeUserPreferencesInput(prefs: UserPreferences): UserPreferences {
  return {
    displayName: ensureRuleString(prefs.displayName, 1, 100, 'Coordinator'),
    defaultRegion: ensureRuleString(prefs.defaultRegion, 1, 80, 'United States'),
    showDemoData: Boolean(prefs.showDemoData),
    highlightUncertainties: Boolean(prefs.highlightUncertainties),
  };
}

export function normalizeFirestoreIncidentDoc(
  docId: string,
  data: Record<string, unknown>,
  fallbackUid: string,
  formatTimestamp: (val: unknown) => string = (val) => {
    const ms = parseTimestampMs(val);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
  }
): IncidentRecord {
  const validCoords = Boolean(
    data.hasCoordinates === true && isValidCoordinatePair(data.latitude, data.longitude)
  );

  return {
    id: isValidFirestoreId(data.id, 3, 64) ? data.id : docId,
    ownerId: isValidFirestoreId(data.ownerId, 1, 128) ? data.ownerId : fallbackUid,
    title: clampString(data.title, 160, 'Untitled Incident'),
    description: clampString(data.description, 5000, ''),
    category: isValidIncidentCategory(data.category) ? data.category : 'Other',
    priority: isValidIncidentPriority(data.priority) ? data.priority : 'Medium',
    priorityExplanation: clampString(data.priorityExplanation, 1200, ''),
    status: isValidIncidentStatus(data.status) ? data.status : 'Under Review',
    locationText: clampString(data.locationText, 300, 'Unspecified location'),
    hasCoordinates: validCoords,
    ...(validCoords
      ? {
          latitude: Number((data.latitude as number).toFixed(6)),
          longitude: Number((data.longitude as number).toFixed(6)),
        }
      : {}),
    incidentType: clampString(data.incidentType, 140, 'Reported Incident'),
    summary: clampString(data.summary, 2000, ''),
    potentialHazards: clampStringList(data.potentialHazards, 12),
    availableEvidence: clampStringList(data.availableEvidence, 12),
    missingInformation: clampStringList(data.missingInformation, 12),
    uncertainties: clampStringList(data.uncertainties, 12),
    recommendedActions: clampStringList(data.recommendedActions, 15),
    officialResources: clampStringList(data.officialResources, 10),
    coordinatorNotes: clampString(data.coordinatorNotes, 3000, ''),
    ...(typeof data.audioTranscript === 'string' && data.audioTranscript.trim().length > 0
      ? { audioTranscript: clampString(data.audioTranscript, 4000) }
      : {}),
    hasImageAttachment: Boolean(data.hasImageAttachment),
    isDemo: false,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

export interface TrendBucket {
  label: string;
  total: number;
  criticalHigh: number;
  resolved: number;
}

export function buildIncidentTrendSeries(
  incidents: IncidentRecord[],
  bucketCount = 6
): TrendBucket[] {
  const safeBuckets = Math.max(3, Math.min(12, bucketCount));
  if (incidents.length === 0) {
    return Array.from({ length: safeBuckets }, (_, idx) => ({
      label: `T-${safeBuckets - idx}`,
      total: 0,
      criticalHigh: 0,
      resolved: 0,
    }));
  }

  const parsed: Array<{ inc: IncidentRecord; ts: number }> = [];
  for (const inc of incidents) {
    const ts = parseTimestampMs(inc.createdAt || inc.updatedAt);
    if (Number.isFinite(ts)) {
      parsed.push({ inc, ts });
    }
  }

  if (parsed.length === 0) {
    return Array.from({ length: safeBuckets }, (_, idx) => ({
      label: `T-${safeBuckets - idx}`,
      total: 0,
      criticalHigh: 0,
      resolved: 0,
    }));
  }

  parsed.sort((a, b) => a.ts - b.ts);

  const minTs = parsed[0].ts;
  const maxTs = parsed[parsed.length - 1].ts;
  const span = Math.max(maxTs - minTs, 60 * 60 * 1000); // at least 1h window
  const step = span / safeBuckets;

  const buckets: TrendBucket[] = Array.from({ length: safeBuckets }, (_, i) => {
    const bucketEnd = new Date(minTs + step * (i + 1));
    const hrs = bucketEnd.getHours().toString().padStart(2, '0');
    const mins = bucketEnd.getMinutes().toString().padStart(2, '0');
    return {
      label: `${hrs}:${mins}`,
      total: 0,
      criticalHigh: 0,
      resolved: 0,
    };
  });

  for (const { inc, ts } of parsed) {
    const rawIndex = Math.floor(((ts - minTs) / span) * safeBuckets);
    const index = Math.min(safeBuckets - 1, Math.max(0, rawIndex));
    buckets[index].total += 1;
    if (inc.priority === 'Critical' || inc.priority === 'High') {
      buckets[index].criticalHigh += 1;
    }
    if (inc.status === 'Resolved') {
      buckets[index].resolved += 1;
    }
  }

  return buckets;
}

export interface SplitActionsResult {
  immediate: string[];
  followUp: string[];
}

const IMMEDIATE_ACTION_PATTERN =
  /\b(immediate|immediately|evacuate|911|emergency|perimeter|isolate|shut\s?off|clear|exit|medical|hazard|energized|shelter|rescue)\b/i;

export function splitRecommendedActions(actions: string[]): SplitActionsResult {
  const cleaned = actions.map((a) => a.trim()).filter((a) => a.length > 0);
  if (cleaned.length === 0) {
    return { immediate: [], followUp: [] };
  }

  const immediate: string[] = [];
  const followUp: string[] = [];

  for (const action of cleaned) {
    if (IMMEDIATE_ACTION_PATTERN.test(action)) {
      immediate.push(action);
    } else {
      followUp.push(action);
    }
  }

  // Ensure clear grouping even if none matched the heuristic keywords
  if (immediate.length === 0) {
    immediate.push(cleaned[0]);
    return { immediate, followUp: cleaned.slice(1) };
  }

  return { immediate, followUp };
}

export function formatCompactDate(isoString: string): string {
  const ms = parseTimestampMs(isoString);
  if (!Number.isFinite(ms)) return 'Unknown';
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFullDate(isoString: string): string {
  const ms = parseTimestampMs(isoString);
  if (!Number.isFinite(ms)) return 'Unknown';
  return new Date(ms).toLocaleString();
}

function extractFirstBalancedJsonObject(raw: string): string | null {
  const start = raw.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }

  return null;
}

function normalizePriorityValue(val: unknown): IncidentPriority {
  if (typeof val !== 'string') return 'Medium';
  const cleaned = val.trim().toLowerCase();
  if (cleaned === 'critical') return 'Critical';
  if (cleaned === 'high') return 'High';
  if (cleaned === 'medium') return 'Medium';
  if (cleaned === 'low') return 'Low';
  return 'Medium';
}

function coerceStringField(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

function coerceStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => coerceStringField(item))
      .filter((item) => item.length > 0);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

function unwrapCandidateObject(input: unknown): Record<string, unknown> | null {
  let current: unknown = input;
  for (let depth = 0; depth < 3; depth++) {
    if (Array.isArray(current)) {
      current = current.find((item) => item && typeof item === 'object') ?? null;
      continue;
    }
    if (current && typeof current === 'object') {
      const rec = current as Record<string, unknown>;
      // Unwrap accidental envelope objects like { analysis: { ... } } or { result: { ... } }
      const hasCoreField =
        'title' in rec ||
        'summary' in rec ||
        'incidentType' in rec ||
        'incident_type' in rec ||
        'priority' in rec;
      if (!hasCoreField) {
        if (rec.analysis && typeof rec.analysis === 'object') {
          current = rec.analysis;
          continue;
        }
        if (rec.result && typeof rec.result === 'object') {
          current = rec.result;
          continue;
        }
        if (rec.data && typeof rec.data === 'object') {
          current = rec.data;
          continue;
        }
      }
      return rec;
    }
    return null;
  }
  return current && typeof current === 'object' && !Array.isArray(current)
    ? (current as Record<string, unknown>)
    : null;
}

export interface AnalysisNormalizationFallback {
  category?: string;
  locationText?: string;
  audioTranscript?: string;
}

export function normalizeIncidentAnalysisResult(
  rawInput: unknown,
  fallback?: AnalysisNormalizationFallback
): IncidentAnalysisResult | null {
  const obj = unwrapCandidateObject(rawInput);
  if (!obj) return null;

  const titleRaw = coerceStringField(obj.title ?? obj.headline);
  const incidentTypeRaw = coerceStringField(
    obj.incidentType ?? obj.incident_type ?? obj.type ?? fallback?.category
  );
  const summaryRaw = coerceStringField(obj.summary ?? obj.overview ?? obj.description);
  const priority = normalizePriorityValue(obj.priority ?? obj.severity);
  const priorityExplanationRaw = coerceStringField(
    obj.priorityExplanation ?? obj.priority_explanation ?? obj.priorityRationale ?? obj.rationale
  );

  const potentialHazards = coerceStringArray(
    obj.potentialHazards ?? obj.potential_hazards ?? obj.hazards
  );
  const availableEvidence = coerceStringArray(
    obj.availableEvidence ?? obj.available_evidence ?? obj.evidence
  );
  const missingInformation = coerceStringArray(
    obj.missingInformation ?? obj.missing_information ?? obj.dataGaps ?? obj.gaps
  );
  const uncertainties = coerceStringArray(
    obj.uncertainties ?? obj.unverifiedDetails ?? obj.unverified_details
  );
  const recommendedActions = coerceStringArray(
    obj.recommendedActions ?? obj.recommended_actions ?? obj.actions ?? obj.nextSteps
  );
  const officialResources = coerceStringArray(
    obj.officialResources ?? obj.official_resources ?? obj.resources
  );
  const audioTranscript =
    coerceStringField(obj.audioTranscript ?? obj.audio_transcript ?? fallback?.audioTranscript) ||
    undefined;

  const hasSubstantiveContent = Boolean(
    titleRaw ||
      summaryRaw ||
      potentialHazards.length > 0 ||
      availableEvidence.length > 0 ||
      recommendedActions.length > 0 ||
      uncertainties.length > 0
  );

  if (!hasSubstantiveContent) {
    return null;
  }

  const incidentType = incidentTypeRaw || 'Reported Emergency Incident';
  const title =
    titleRaw ||
    (summaryRaw ? summaryRaw.slice(0, 110) : `${incidentType}${fallback?.locationText ? ` — ${fallback.locationText}` : ''}`);
  const summary =
    summaryRaw ||
    `${incidentType} reported${fallback?.locationText ? ` near ${fallback.locationText}` : ''}.`;
  const priorityExplanation =
    priorityExplanationRaw ||
    `Classified as ${priority} based on the submitted incident details and known hazards.`;

  return {
    title: clampString(title, 160),
    incidentType: clampString(incidentType, 140),
    summary: clampString(summary, 2000),
    priority,
    priorityExplanation: clampString(priorityExplanation, 1200),
    potentialHazards: clampStringList(potentialHazards, 12),
    availableEvidence: clampStringList(availableEvidence, 12),
    missingInformation: clampStringList(missingInformation, 12),
    uncertainties: clampStringList(uncertainties, 12),
    recommendedActions: clampStringList(recommendedActions, 15),
    officialResources: clampStringList(officialResources, 10),
    ...(audioTranscript ? { audioTranscript: clampString(audioTranscript, 4000) } : {}),
  };
}

export interface GeminiAnalysisParseOutcome {
  ok: boolean;
  analysis?: IncidentAnalysisResult;
  reason?: string;
}

export function parseAndNormalizeGeminiAnalysis(
  rawText: string,
  fallback?: AnalysisNormalizationFallback
): GeminiAnalysisParseOutcome {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    return { ok: false, reason: 'Empty model output.' };
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const withoutFences = fenceMatch
    ? fenceMatch[1].trim()
    : trimmed
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();

  const candidates = [withoutFences];
  const balancedObject = extractFirstBalancedJsonObject(withoutFences);
  if (balancedObject && balancedObject !== withoutFences) {
    candidates.push(balancedObject);
  }

  let parsedValue: unknown = undefined;
  let lastSyntaxError = '';

  for (const candidate of candidates) {
    try {
      parsedValue = JSON.parse(candidate);
      break;
    } catch (err) {
      lastSyntaxError = err instanceof Error ? err.message : 'Invalid JSON';
    }
  }

  if (parsedValue === undefined) {
    return {
      ok: false,
      reason: `Malformed JSON output from Gemini (${lastSyntaxError || 'parse failure'}).`,
    };
  }

  const normalized = normalizeIncidentAnalysisResult(parsedValue, fallback);
  if (!normalized) {
    return {
      ok: false,
      reason: 'Parsed JSON did not contain usable incident analysis fields.',
    };
  }

  return { ok: true, analysis: normalized };
}
