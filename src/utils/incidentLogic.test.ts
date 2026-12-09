import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIncidentRecordFromAnalysis,
  buildIncidentTrendSeries,
  computeDashboardMetrics,
  filterAndSortIncidents,
  formatCompactDate,
  formatFullDate,
  getMapVisibleIncidents,
  getRecentIncidents,
  isValidCoordinatePair,
  isValidFirestoreId,
  isValidIncidentCategory,
  isValidIncidentPriority,
  isValidIncidentStatus,
  isValidLatitude,
  isValidLongitude,
  normalizeFirestoreIncidentDoc,
  normalizeIncidentAnalysisResult,
  parseAndNormalizeGeminiAnalysis,
  parseOptionalCoordinates,
  parseTimestampMs,
  partitionMapIncidents,
  sanitizeFirestorePayload,
  sanitizeFirestoreUpdatePayload,
  sanitizeUserPreferencesInput,
  splitRecommendedActions,
  validateReportInput,
} from './incidentLogic';
import { DEMO_INCIDENTS } from '../data/demoIncidents';
import type { IncidentRecord } from '../types/incident';

test('coordinate range and finite validation handles boundaries and non-finite inputs', () => {
  assert.equal(isValidLatitude(0), true);
  assert.equal(isValidLatitude(-90), true);
  assert.equal(isValidLatitude(90), true);
  assert.equal(isValidLatitude(-90.00001), false);
  assert.equal(isValidLatitude(90.00001), false);
  assert.equal(isValidLatitude(Number.NaN), false);
  assert.equal(isValidLatitude(Number.POSITIVE_INFINITY), false);
  assert.equal(isValidLatitude('37.77'), false);

  assert.equal(isValidLongitude(0), true);
  assert.equal(isValidLongitude(-180), true);
  assert.equal(isValidLongitude(180), true);
  assert.equal(isValidLongitude(-180.00001), false);
  assert.equal(isValidLongitude(180.00001), false);
  assert.equal(isValidLongitude(Number.NEGATIVE_INFINITY), false);

  assert.equal(isValidCoordinatePair(37.7749, -122.4194), true);
  assert.equal(isValidCoordinatePair(37.7749, undefined), false);
  assert.equal(isValidCoordinatePair(undefined, -122.4194), false);
});

test('parseOptionalCoordinates handles blank, partial, boundary, non-finite, and valid pairs', () => {
  assert.deepEqual(parseOptionalCoordinates('', ''), { hasCoordinates: false });
  assert.deepEqual(parseOptionalCoordinates('   ', undefined), { hasCoordinates: false });

  const partial = parseOptionalCoordinates('37.77', '');
  assert.equal(partial.hasCoordinates, false);
  assert.ok(partial.error);

  const partialLng = parseOptionalCoordinates('', '-122.4');
  assert.equal(partialLng.hasCoordinates, false);
  assert.ok(partialLng.error);

  const outOfRangeLat = parseOptionalCoordinates('95.0', '-122.4');
  assert.equal(outOfRangeLat.hasCoordinates, false);
  assert.ok(outOfRangeLat.error);

  const outOfRangeLng = parseOptionalCoordinates('37.77', '-181.2');
  assert.equal(outOfRangeLng.hasCoordinates, false);
  assert.ok(outOfRangeLng.error);

  const infinityCoord = parseOptionalCoordinates('Infinity', '-122.4');
  assert.equal(infinityCoord.hasCoordinates, false);
  assert.ok(infinityCoord.error);

  const exactEdges = parseOptionalCoordinates('-90', '180');
  assert.equal(exactEdges.hasCoordinates, true);
  assert.equal(exactEdges.latitude, -90);
  assert.equal(exactEdges.longitude, 180);

  const valid = parseOptionalCoordinates('37.7749291', '-122.4194155');
  assert.equal(valid.hasCoordinates, true);
  assert.equal(valid.latitude, 37.774929);
  assert.equal(valid.longitude, -122.419415);
  assert.equal(valid.error, undefined);
});

test('validateReportInput enforces boundary lengths, media-only rule, category, and coordinate rules', () => {
  const empty = validateReportInput({
    description: '',
    locationText: '',
    category: 'Invalid',
  });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.description);
  assert.ok(empty.errors.locationText);
  assert.ok(empty.errors.category);

  const tooShortDesc = validateReportInput({
    description: 'Too short',
    locationText: 'Oak & 5th St',
    category: 'Infrastructure',
  });
  assert.equal(tooShortDesc.valid, false);
  assert.ok(tooShortDesc.errors.description);

  const exactMinDesc = validateReportInput({
    description: '1234567890',
    locationText: 'AB',
    category: 'Infrastructure',
  });
  assert.equal(exactMinDesc.valid, true);

  const tooLongDesc = validateReportInput({
    description: 'X'.repeat(5001),
    locationText: 'Oak & 5th St',
    category: 'Infrastructure',
  });
  assert.equal(tooLongDesc.valid, false);
  assert.ok(tooLongDesc.errors.description);

  const tooLongLoc = validateReportInput({
    description: 'Flooding along main intersection.',
    locationText: 'L'.repeat(301),
    category: 'Natural Disaster',
  });
  assert.equal(tooLongLoc.valid, false);
  assert.ok(tooLongLoc.errors.locationText);

  const mediaOnly = validateReportInput({
    description: '',
    locationText: 'Oak & 5th St',
    category: 'Infrastructure',
    hasImage: true,
  });
  assert.equal(mediaOnly.valid, true);
  assert.deepEqual(mediaOnly.errors, {});

  const badCoords = validateReportInput({
    description: 'Water main break flooding intersection rapidly.',
    locationText: 'Oak & 5th St',
    category: 'Infrastructure',
    latitudeText: '37.77',
    longitudeText: 'not-a-number',
  });
  assert.equal(badCoords.valid, false);
  assert.ok(badCoords.errors.coordinates);
});

test('enum and Firestore ID runtime guards accept valid values and reject unsafe strings', () => {
  assert.equal(isValidIncidentCategory('Fire & Hazmat'), true);
  assert.equal(isValidIncidentCategory('Unknown Category'), false);
  assert.equal(isValidIncidentPriority('Critical'), true);
  assert.equal(isValidIncidentPriority('critical'), false);
  assert.equal(isValidIncidentStatus('Action Planned'), true);
  assert.equal(isValidIncidentStatus('Closed'), false);

  assert.equal(isValidFirestoreId('INC-ABC123', 3, 64), true);
  assert.equal(isValidFirestoreId('ab', 3, 64), false);
  assert.equal(isValidFirestoreId('../escape', 3, 64), false);
  assert.equal(isValidFirestoreId('bad id with spaces', 3, 64), false);
  assert.equal(isValidFirestoreId('A'.repeat(65), 3, 64), false);
});

test('date parsing and formatting degrade safely on malformed or missing dates', () => {
  assert.equal(Number.isNaN(parseTimestampMs('')), true);
  assert.equal(Number.isNaN(parseTimestampMs('not-a-date')), true);
  assert.equal(Number.isNaN(parseTimestampMs(null)), true);
  assert.equal(parseTimestampMs('2026-04-01T12:00:00.000Z'), Date.parse('2026-04-01T12:00:00.000Z'));

  assert.equal(formatCompactDate('invalid-date'), 'Unknown');
  assert.equal(formatFullDate(''), 'Unknown');
  assert.notEqual(formatFullDate('2026-04-01T12:00:00.000Z'), 'Unknown');

  const mixedDates: IncidentRecord[] = [
    { ...DEMO_INCIDENTS[0], id: 'INC-OLD', updatedAt: '2026-01-01T00:00:00.000Z' },
    { ...DEMO_INCIDENTS[1], id: 'INC-BAD', updatedAt: 'corrupted-date' },
    { ...DEMO_INCIDENTS[2], id: 'INC-NEW', updatedAt: '2026-05-01T00:00:00.000Z' },
  ];
  const recent = getRecentIncidents(mixedDates, 2);
  assert.equal(recent.length, 2);
  assert.equal(recent[0]?.id, 'INC-NEW');
  assert.equal(recent[1]?.id, 'INC-OLD');

  const malformedOnlySeries = buildIncidentTrendSeries(
    [{ ...DEMO_INCIDENTS[0], createdAt: 'invalid', updatedAt: 'invalid' }],
    4
  );
  assert.equal(malformedOnlySeries.length, 4);
  assert.equal(malformedOnlySeries[0]?.total, 0);
});

test('computeDashboardMetrics accurately aggregates priority, status, and coordinate counts', () => {
  const metrics = computeDashboardMetrics(DEMO_INCIDENTS);
  assert.equal(metrics.total, 6);
  assert.equal(metrics.criticalCount, 2);
  assert.equal(metrics.highCount, 2);
  assert.equal(metrics.criticalAndHigh, 4);
  assert.equal(metrics.underReview, 3);
  assert.equal(metrics.resolved, 1);
  assert.equal(metrics.withCoordinates, 5);
  assert.equal(metrics.demoCount, 6);
  assert.equal(metrics.savedCount, 0);
});

test('getMapVisibleIncidents and partitionMapIncidents filter out invalid or missing coordinates in one pass', () => {
  const extraBadRecords: IncidentRecord[] = [
    ...DEMO_INCIDENTS,
    {
      ...DEMO_INCIDENTS[0],
      id: 'INC-NAN',
      hasCoordinates: true,
      latitude: Number.NaN,
      longitude: -122.4,
    },
    {
      ...DEMO_INCIDENTS[0],
      id: 'INC-OOB',
      hasCoordinates: true,
      latitude: 95,
      longitude: -122.4,
    },
  ];
  const visible = getMapVisibleIncidents(extraBadRecords);
  const partitioned = partitionMapIncidents(extraBadRecords);

  assert.equal(visible.length, 5);
  assert.deepEqual(
    partitioned.mapped.map((i) => i.id),
    visible.map((i) => i.id)
  );
  assert.equal(partitioned.unmapped.length, 3);
  assert.equal(
    partitioned.unmapped.some((inc) => inc.id === 'DEMO-105'),
    true
  );
  assert.equal(
    partitioned.unmapped.some((inc) => inc.id === 'INC-NAN'),
    true
  );
  assert.equal(
    partitioned.unmapped.some((inc) => inc.id === 'INC-OOB'),
    true
  );
});

test('filterAndSortIncidents filters by search query, priority, status, source, and newest timestamp', () => {
  const criticalOnly = filterAndSortIncidents(DEMO_INCIDENTS, {
    search: '',
    priority: 'Critical',
    status: 'All',
    category: 'All',
    source: 'all',
  });
  assert.equal(criticalOnly.length, 2);

  const queryMatch = filterAndSortIncidents(DEMO_INCIDENTS, {
    search: 'underpass',
    priority: 'All',
    status: 'All',
    category: 'All',
    source: 'demo',
  });
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0]?.id, 'DEMO-102');

  const savedOnlyEmpty = filterAndSortIncidents(DEMO_INCIDENTS, {
    search: '',
    priority: 'All',
    status: 'All',
    category: 'All',
    source: 'saved',
  });
  assert.equal(savedOnlyEmpty.length, 0);
});

test('buildIncidentRecordFromAnalysis and sanitizeFirestorePayload enforce bounds, strip stale coords, and reject unsafe input', () => {
  const longTitle = 'A'.repeat(220);
  const record = buildIncidentRecordFromAnalysis({
    analysis: {
      title: longTitle,
      incidentType: 'Gas Leak',
      summary: 'Strong sulfur smell reported behind bakery.',
      priority: 'High',
      priorityExplanation: 'Potential combustible gas leak near active alley.',
      potentialHazards: Array.from({ length: 18 }, (_, i) => `Hazard ${i + 1}`),
      availableEvidence: ['Witness smelled gas'],
      missingInformation: ['Utility shutoff status'],
      uncertainties: ['Source valve damage unconfirmed'],
      recommendedActions: ['Evacuate downwind area immediately'],
      officialResources: ['Dial 911'],
    },
    description: 'Strong rotten-egg odor behind 740 Valencia St.',
    category: 'Fire & Hazmat',
    locationText: '740 Valencia St',
    latitudeText: '',
    longitudeText: '',
    hasImageAttachment: false,
    ownerId: 'user_123',
  });

  assert.equal(record.hasCoordinates, false);
  assert.equal(record.latitude, undefined);
  assert.equal(record.title.length, 160);
  assert.equal(record.potentialHazards.length, 12);

  const sanitized = sanitizeFirestorePayload(
    { ...record, latitude: 37.77, longitude: -122.41, isDemo: true },
    'user_123'
  );
  assert.equal('latitude' in sanitized, false);
  assert.equal('longitude' in sanitized, false);
  assert.equal(sanitized.isDemo, false);
  assert.equal(sanitized.ownerId, 'user_123');

  const validWithCoords = sanitizeFirestorePayload(
    {
      ...record,
      hasCoordinates: true,
      latitude: 37.7749123,
      longitude: -122.4194123,
    },
    'user_123'
  );
  assert.equal(validWithCoords.hasCoordinates, true);
  assert.equal(validWithCoords.latitude, 37.774912);
  assert.equal(validWithCoords.longitude, -122.419412);

  assert.throws(
    () =>
      sanitizeFirestorePayload(
        { ...record, id: '../bad-id', hasCoordinates: false },
        'user_123'
      ),
    /Invalid incident ID/
  );
  assert.throws(
    () => sanitizeFirestorePayload(record, 'bad owner!'),
    /Invalid owner ID/
  );
  assert.throws(
    () =>
      sanitizeFirestorePayload(
        { ...record, hasCoordinates: true, latitude: 120, longitude: -122.4 },
        'user_123'
      ),
    /Coordinates must be finite numbers/
  );
  assert.throws(
    () =>
      sanitizeFirestorePayload(
        { ...record, hasCoordinates: true, latitude: Number.NaN, longitude: -122.4 },
        'user_123'
      ),
    /Coordinates must be finite numbers/
  );
});

test('sanitizeFirestoreUpdatePayload, normalizeFirestoreIncidentDoc, and sanitizeUserPreferencesInput harden updates and reads', () => {
  const cleanUpdate = sanitizeFirestoreUpdatePayload('INC-101', {
    title: '  Updated Title  ',
    status: 'Monitoring',
    hasCoordinates: true,
    latitude: 37.7712349,
    longitude: -122.4112349,
  });
  assert.equal(cleanUpdate.title, 'Updated Title');
  assert.equal(cleanUpdate.status, 'Monitoring');
  assert.equal(cleanUpdate.latitude, 37.771235);
  assert.equal(cleanUpdate.longitude, -122.411235);

  const clearedCoordsUpdate = sanitizeFirestoreUpdatePayload('INC-101', {
    hasCoordinates: false,
    coordinatorNotes: 'Cleared GPS',
  });
  assert.equal(clearedCoordsUpdate.hasCoordinates, false);
  assert.equal('latitude' in clearedCoordsUpdate, false);

  assert.throws(
    () => sanitizeFirestoreUpdatePayload('INC-101', { title: 'Hi' }),
    /at least 3 characters/
  );
  assert.throws(
    () =>
      sanitizeFirestoreUpdatePayload('INC-101', {
        hasCoordinates: true,
        latitude: 37.77,
        longitude: 185,
      }),
    /latitude.*longitude/
  );

  const normalizedDoc = normalizeFirestoreIncidentDoc(
    'DOC-999',
    {
      title: 'Corrupted doc coords',
      category: 'InvalidCat',
      priority: 'InvalidPrio',
      status: 'InvalidStatus',
      hasCoordinates: true,
      latitude: 999,
      longitude: -122.4,
      isDemo: true,
    },
    'uid_fallback'
  );
  assert.equal(normalizedDoc.id, 'DOC-999');
  assert.equal(normalizedDoc.ownerId, 'uid_fallback');
  assert.equal(normalizedDoc.category, 'Other');
  assert.equal(normalizedDoc.priority, 'Medium');
  assert.equal(normalizedDoc.status, 'Under Review');
  assert.equal(normalizedDoc.hasCoordinates, false);
  assert.equal(normalizedDoc.latitude, undefined);
  assert.equal(normalizedDoc.isDemo, false);

  const cleanPrefs = sanitizeUserPreferencesInput({
    displayName: '   ',
    defaultRegion: 'B'.repeat(120),
    showDemoData: false,
    highlightUncertainties: true,
  });
  assert.equal(cleanPrefs.displayName, 'Coordinator');
  assert.equal(cleanPrefs.defaultRegion.length, 80);
  assert.equal(cleanPrefs.showDemoData, false);
});

test('buildIncidentTrendSeries preserves total incident count across buckets', () => {
  const series = buildIncidentTrendSeries(DEMO_INCIDENTS, 6);
  assert.equal(series.length, 6);
  const totalCounted = series.reduce((sum, bucket) => sum + bucket.total, 0);
  assert.equal(totalCounted, DEMO_INCIDENTS.length);

  const emptySeries = buildIncidentTrendSeries([], 5);
  assert.equal(emptySeries.length, 5);
  assert.equal(emptySeries[0]?.total, 0);
});

test('splitRecommendedActions separates immediate safety actions from follow-up items', () => {
  const split = splitRecommendedActions([
    'Maintain a strict 35-foot perimeter and call 911 immediately',
    'Log clearance with municipal parks desk after storm passes',
    'Coordinate with Public Works crew for grate inspection',
  ]);
  assert.equal(split.immediate.length, 1);
  assert.equal(split.followUp.length, 2);

  const fallbackSplit = splitRecommendedActions([
    'Inspect storm culvert tomorrow',
    'Document condition in logbook',
  ]);
  assert.equal(fallbackSplit.immediate.length, 1);
  assert.equal(fallbackSplit.followUp.length, 1);
});

test('parseAndNormalizeGeminiAnalysis accepts fenced prose, wrapped envelopes, snake_case, and partial payloads', () => {
  const fencedProse = `Here is the structured analysis:\n\`\`\`json\n{\n  "title": "Residential road flooding with two stranded vehicles",\n  "incidentType": "Urban Flooding",\n  "summary": "Heavy rainfall flooded a residential street leaving two vehicles stranded.",\n  "priority": "High",\n  "priorityExplanation": "Two vehicles are stranded in floodwater of unknown depth.",\n  "potentialHazards": ["Hidden submerged obstacles"],\n  "availableEvidence": ["Road reported flooded"],\n  "missingInformation": ["Exact water depth"],\n  "uncertainties": ["Number of affected people unknown"],\n  "recommendedActions": ["Avoid entering floodwater"],\n  "officialResources": ["Dial 911 if occupants are trapped"]\n}\n\`\`\`\nStay safe.`;

  const outcome1 = parseAndNormalizeGeminiAnalysis(fencedProse);
  assert.equal(outcome1.ok, true);
  assert.equal(outcome1.analysis?.priority, 'High');
  assert.equal(outcome1.analysis?.uncertainties.length, 1);

  const partialArrayPayload = JSON.stringify([
    {
      summary: 'Flooded residential street with two vehicles stalled.',
      priority: 'high',
      recommended_actions: 'Do not walk or drive through standing water',
      uncertainties: ['Exact water depth unknown'],
    },
  ]);

  const outcome2 = parseAndNormalizeGeminiAnalysis(partialArrayPayload, {
    category: 'Natural Disaster',
    locationText: 'Residential road',
  });
  assert.equal(outcome2.ok, true);
  assert.equal(outcome2.analysis?.priority, 'High');
  assert.equal(outcome2.analysis?.incidentType, 'Natural Disaster');
  assert.deepEqual(outcome2.analysis?.recommendedActions, [
    'Do not walk or drive through standing water',
  ]);
  assert.deepEqual(outcome2.analysis?.potentialHazards, []);
  assert.ok((outcome2.analysis?.priorityExplanation ?? '').length > 0);

  const proseAroundBalancedBraces = `Analysis: { "title": "Downed Line on {Oak}", "priority": "CRITICAL", "summary": "Live wire sparking near sidewalk." } End.`;
  const outcome3 = parseAndNormalizeGeminiAnalysis(proseAroundBalancedBraces);
  assert.equal(outcome3.ok, true);
  assert.equal(outcome3.analysis?.priority, 'Critical');
  assert.equal(outcome3.analysis?.title, 'Downed Line on {Oak}');
});

test('normalizeIncidentAnalysisResult unwraps nested envelopes and rejects empty or malformed payloads', () => {
  const wrapped = normalizeIncidentAnalysisResult({
    analysis: {
      title: 'Waterlogging near homes',
      summary: 'Two stranded cars reported.',
      priority: 'Medium',
    },
  });
  assert.ok(wrapped);
  assert.equal(wrapped?.title, 'Waterlogging near homes');
  assert.deepEqual(wrapped?.availableEvidence, []);

  assert.equal(normalizeIncidentAnalysisResult(null), null);
  assert.equal(normalizeIncidentAnalysisResult({}), null);
  assert.equal(parseAndNormalizeGeminiAnalysis('').ok, false);
  assert.equal(parseAndNormalizeGeminiAnalysis('not valid json at all').ok, false);
  assert.equal(parseAndNormalizeGeminiAnalysis('{"unrelated": true}').ok, false);
});


