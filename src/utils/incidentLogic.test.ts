import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIncidentRecordFromAnalysis,
  buildIncidentTrendSeries,
  computeDashboardMetrics,
  filterAndSortIncidents,
  getMapVisibleIncidents,
  normalizeIncidentAnalysisResult,
  parseAndNormalizeGeminiAnalysis,
  parseOptionalCoordinates,
  sanitizeFirestorePayload,
  splitRecommendedActions,
  validateReportInput,
} from './incidentLogic';
import { DEMO_INCIDENTS } from '../data/demoIncidents';

test('parseOptionalCoordinates handles blank, partial, invalid, and valid pairs', () => {
  assert.deepEqual(parseOptionalCoordinates('', ''), { hasCoordinates: false });

  const partial = parseOptionalCoordinates('37.77', '');
  assert.equal(partial.hasCoordinates, false);
  assert.ok(partial.error);

  const outOfRange = parseOptionalCoordinates('95.0', '-122.4');
  assert.equal(outOfRange.hasCoordinates, false);
  assert.ok(outOfRange.error);

  const valid = parseOptionalCoordinates('37.7749291', '-122.4194155');
  assert.equal(valid.hasCoordinates, true);
  assert.equal(valid.latitude, 37.774929);
  assert.equal(valid.longitude, -122.419415);
  assert.equal(valid.error, undefined);
});

test('validateReportInput enforces description/media, location, category, and coordinate rules', () => {
  const empty = validateReportInput({
    description: '',
    locationText: '',
    category: 'Invalid',
  });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.description);
  assert.ok(empty.errors.locationText);
  assert.ok(empty.errors.category);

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

test('computeDashboardMetrics accurately aggregates priority and status counts', () => {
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

test('getMapVisibleIncidents excludes records without supplied coordinates', () => {
  const visible = getMapVisibleIncidents(DEMO_INCIDENTS);
  assert.equal(visible.length, 5);
  assert.equal(
    visible.some((inc) => inc.id === 'DEMO-105'),
    false
  );
});

test('filterAndSortIncidents filters by search query, priority, status, and source', () => {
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
});

test('buildIncidentRecordFromAnalysis and sanitizeFirestorePayload enforce bounds and coordinate omission', () => {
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

  const sanitized = sanitizeFirestorePayload(record, 'user_123');
  assert.equal('latitude' in sanitized, false);
  assert.equal('longitude' in sanitized, false);
  assert.equal(sanitized.isDemo, false);
  assert.equal(sanitized.ownerId, 'user_123');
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

test('parseAndNormalizeGeminiAnalysis accepts fenced prose, wrapped envelopes, and partial payloads', () => {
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
});

test('normalizeIncidentAnalysisResult unwraps nested envelopes and rejects empty payloads', () => {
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
  assert.equal(parseAndNormalizeGeminiAnalysis('not valid json at all').ok, false);
});

