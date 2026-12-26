/**
 * SafeSpeed Twin — Reproducible Corridor Risk & What-If Validation Simulator
 *
 * Executes the exact production risk engine (`src/utils/riskEngine.js`) across all
 * 20 NH-48 (Poonamallee–Sriperumbudur) 100m micro-segments under multiple weather,
 * lighting, and intervention scenarios.
 *
 * Run:
 *   node simulation_and_logs/simulate_corridor_test.mjs
 *
 * Outputs:
 *   - simulation_and_logs/sample_corridor_telemetry.csv
 *   - simulation_and_logs/nh48_corridor_dataset.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NH48_SEGMENTS } from '../src/data/nh48Segments.js';
import {
  calculateSegmentRisk,
  calculateCorridorStats,
} from '../src/utils/riskEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SCENARIOS = [
  { name: 'Day_Clear_Baseline', lighting: 'Day', weather: 'Clear', fixes: {} },
  {
    name: 'Day_Clear_RumbleOnRed',
    lighting: 'Day',
    weather: 'Clear',
    fixes: { rumbleStrips: true },
    onlyRed: true,
  },
  { name: 'Night_Clear_Baseline', lighting: 'Night', weather: 'Clear', fixes: {} },
  {
    name: 'Day_HeavyRain_Baseline',
    lighting: 'Day',
    weather: 'Heavy Rain',
    fixes: {},
  },
  {
    name: 'Night_HeavyRain_Baseline',
    lighting: 'Night',
    weather: 'Heavy Rain',
    fixes: {},
  },
  {
    name: 'Night_HeavyRain_AllFixes',
    lighting: 'Night',
    weather: 'Heavy Rain',
    fixes: {
      rumbleStrips: true,
      solarBlinkers: true,
      highGripSurfacing: true,
    },
  },
  { name: 'Night_Fog_Baseline', lighting: 'Night', weather: 'Fog', fixes: {} },
  {
    name: 'Night_Fog_AllFixes',
    lighting: 'Night',
    weather: 'Fog',
    fixes: {
      rumbleStrips: true,
      solarBlinkers: true,
      highGripSurfacing: true,
    },
  },
];

const csvRows = [
  [
    'scenario',
    'segment_id',
    'chainage_km',
    'landmark',
    'lighting',
    'weather',
    'rumble_strips',
    'solar_blinkers',
    'high_grip',
    'base_risk',
    'raw_risk',
    'final_risk_score',
    'tier',
    'recommended_speed_kmh',
    'static_limit_kmh',
    'hard_braking_per_week',
  ].join(','),
];

console.log('=== SafeSpeed Twin — NH-48 Corridor Simulation Summary ===\n');
console.log(
  'Scenario'.padEnd(28),
  'Red'.padStart(4),
  'Amb'.padStart(4),
  'Grn'.padStart(4),
  'AvgSpd'.padStart(7),
  'AvgRisk'.padStart(8),
  'RedPct'.padStart(8)
);
console.log('-'.repeat(70));

for (const sc of SCENARIOS) {
  const env = { lighting: sc.lighting, weather: sc.weather };
  const evaluated = NH48_SEGMENTS.map((seg) => {
    const baseline = calculateSegmentRisk(seg, env, {});
    const appliedFixes =
      sc.onlyRed && baseline.level !== 'DANGER' ? {} : sc.fixes;
    const risk = calculateSegmentRisk(seg, env, appliedFixes);

    csvRows.push(
      [
        sc.name,
        seg.id,
        `${seg.chainageStartKm}-${seg.chainageEndKm}`,
        `"${seg.landmark}"`,
        sc.lighting,
        `"${sc.weather}"`,
        Boolean(appliedFixes.rumbleStrips),
        Boolean(appliedFixes.solarBlinkers),
        Boolean(appliedFixes.highGripSurfacing),
        risk.baseRisk,
        risk.rawRisk,
        risk.riskScore,
        risk.level,
        risk.safeSpeed,
        seg.staticLimit,
        seg.brakingCount,
      ].join(',')
    );

    return { ...seg, interventions: appliedFixes, risk };
  });

  const stats = calculateCorridorStats(evaluated);
  console.log(
    sc.name.padEnd(28),
    String(stats.highRiskCount).padStart(4),
    String(stats.cautionCount).padStart(4),
    String(stats.safeCount).padStart(4),
    `${stats.avgSafeSpeed}km`.padStart(7),
    String(stats.avgMitigatedRisk).padStart(8),
    `${stats.riskReductionPct}%`.padStart(8)
  );
}

const csvPath = path.join(__dirname, 'sample_corridor_telemetry.csv');
fs.writeFileSync(csvPath, csvRows.join('\n') + '\n', 'utf8');

const geoJson = {
  type: 'FeatureCollection',
  metadata: {
    corridor: 'NH-48 Poonamallee–Palanjur–Sriperumbudur, Chennai',
    segments: NH48_SEGMENTS.length,
    segmentLengthMeters: 100,
    telemetryMode: 'PoC Mode: Simulated Fleet Telemetry',
    generatedAt: new Date().toISOString(),
  },
  features: NH48_SEGMENTS.map((seg) => ({
    type: 'Feature',
    properties: {
      id: seg.id,
      chainageStartKm: seg.chainageStartKm,
      chainageEndKm: seg.chainageEndKm,
      landmark: seg.landmark,
      feature: seg.feature,
      featureTa: seg.featureTa,
      curvature: seg.curvature,
      junctionDensity: seg.junctionDensity,
      brakingEvents: seg.brakingEvents,
      brakingCountWeekly: seg.brakingCount,
      staticLimitKmh: seg.staticLimit,
      bearingDeg: Number(seg.bearing.toFixed(1)),
    },
    geometry: {
      type: 'LineString',
      // GeoJSON standard order: [longitude, latitude]
      coordinates: seg.coordinates.map(([lat, lng]) => [lng, lat]),
    },
  })),
};

const jsonPath = path.join(__dirname, 'nh48_corridor_dataset.json');
fs.writeFileSync(jsonPath, JSON.stringify(geoJson, null, 2) + '\n', 'utf8');

console.log(`\nGenerated: ${path.relative(process.cwd(), csvPath)} (${csvRows.length - 1} rows)`);
console.log(`Generated: ${path.relative(process.cwd(), jsonPath)} (${geoJson.features.length} GeoJSON features)`);
