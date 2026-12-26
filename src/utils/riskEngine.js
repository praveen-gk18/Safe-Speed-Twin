export const WEATHER_PENALTIES = {
  Clear: 0,
  'Heavy Rain': 22,
  Fog: 28,
};

export const LIGHTING_PENALTIES = {
  Day: 0,
  Night: 18,
};

export const RISK_TIERS = {
  SAFE: {
    key: 'SAFE',
    label: 'Safe',
    labelTa: 'பாதுகாப்பான பகுதி',
    safeSpeed: 70,
    color: '#10B981',
    bgClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    ringClass: 'border-[#10B981]',
    min: 0,
    max: 30,
  },
  CAUTION: {
    key: 'CAUTION',
    label: 'Caution',
    labelTa: 'கவனப் பகுதி',
    safeSpeed: 50,
    color: '#F59E0B',
    bgClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    ringClass: 'border-[#F59E0B]',
    min: 31,
    max: 60,
  },
  DANGER: {
    key: 'DANGER',
    label: 'High Danger',
    labelTa: 'அதிக ஆபத்து',
    safeSpeed: 35,
    color: '#EF4444',
    bgClass: 'bg-red-500/15 text-red-400 border-red-500/35',
    ringClass: 'border-[#EF4444]',
    min: 61,
    max: 100,
  },
};

export function getRiskTier(score) {
  if (score <= 30) return RISK_TIERS.SAFE;
  if (score <= 60) return RISK_TIERS.CAUTION;
  return RISK_TIERS.DANGER;
}

/**
 * Transparent risk scoring formula for SafeSpeed Twin.
 *
 * baseRisk = (curvature * 0.35) + (junctionDensity * 0.25) + (brakingEvents * 0.40)
 * weatherPenalty = Clear: 0 | Heavy Rain: 22 | Fog: 28
 * lightingPenalty = Day: 0 | Night: 18
 * rawRisk = baseRisk + weatherPenalty + lightingPenalty
 *
 * What-If reductions:
 * - Rumble Strips: reduce rawRisk by 15%
 * - Solar Blinkers (only applies in Night/Fog): reduce lightingPenalty & fog impact by 25%
 * - High-Grip Surfacing (only applies in Heavy Rain): reduce weatherPenalty by 30%
 */
export function calculateSegmentRisk(
  segment,
  { lighting = 'Day', weather = 'Clear' } = {},
  interventions = {}
) {
  const curvatureScore = segment.curvature * 0.35;
  const junctionScore = segment.junctionDensity * 0.25;
  const brakingScore = segment.brakingEvents * 0.4;
  const baseRisk = curvatureScore + junctionScore + brakingScore;

  const weatherPenalty = WEATHER_PENALTIES[weather] ?? 0;
  const lightingPenalty = LIGHTING_PENALTIES[lighting] ?? 0;
  const rawRisk = baseRisk + weatherPenalty + lightingPenalty;

  const rumbleReduction = interventions.rumbleStrips ? rawRisk * 0.15 : 0;

  let solarReduction = 0;
  if (interventions.solarBlinkers) {
    if (lighting === 'Night') solarReduction += lightingPenalty * 0.25;
    if (weather === 'Fog') solarReduction += weatherPenalty * 0.25;
  }

  let highGripReduction = 0;
  if (interventions.highGripSurfacing && weather === 'Heavy Rain') {
    highGripReduction = weatherPenalty * 0.3;
  }

  const totalReduction = rumbleReduction + solarReduction + highGripReduction;
  const finalRaw = rawRisk - totalReduction;

  const baselineScore = Math.round(Math.max(0, Math.min(100, rawRisk)));
  const riskScore = Math.round(Math.max(0, Math.min(100, finalRaw)));
  const tier = getRiskTier(riskScore);
  const baselineTier = getRiskTier(baselineScore);

  return {
    baseRisk: Math.round(baseRisk),
    rawRisk: baselineScore,
    riskScore,
    weatherPenalty,
    lightingPenalty,
    contributions: {
      curvature: Number(curvatureScore.toFixed(1)),
      junctions: Number(junctionScore.toFixed(1)),
      braking: Number(brakingScore.toFixed(1)),
    },
    reductions: {
      rumbleStrips: Number(rumbleReduction.toFixed(1)),
      solarBlinkers: Number(solarReduction.toFixed(1)),
      highGripSurfacing: Number(highGripReduction.toFixed(1)),
      total: Number(totalReduction.toFixed(1)),
    },
    tier,
    baselineTier,
    safeSpeed: tier.safeSpeed,
    color: tier.color,
    level: tier.key,
    hasActiveFixes:
      Boolean(interventions.rumbleStrips) ||
      Boolean(interventions.solarBlinkers) ||
      Boolean(interventions.highGripSurfacing),
  };
}

export function calculateCorridorStats(evaluatedSegments) {
  const total = evaluatedSegments.length || 1;
  const highRiskCount = evaluatedSegments.filter(
    (s) => s.risk.level === 'DANGER'
  ).length;
  const cautionCount = evaluatedSegments.filter(
    (s) => s.risk.level === 'CAUTION'
  ).length;
  const safeCount = evaluatedSegments.filter(
    (s) => s.risk.level === 'SAFE'
  ).length;

  const avgSafeSpeed = Math.round(
    evaluatedSegments.reduce((acc, s) => acc + s.risk.safeSpeed, 0) / total
  );
  const avgBaselineRisk =
    evaluatedSegments.reduce((acc, s) => acc + s.risk.rawRisk, 0) / total;
  const avgMitigatedRisk =
    evaluatedSegments.reduce((acc, s) => acc + s.risk.riskScore, 0) / total;

  const riskReductionPct =
    avgBaselineRisk > 0
      ? Number(
          (((avgBaselineRisk - avgMitigatedRisk) / avgBaselineRisk) * 100).toFixed(1)
        )
      : 0;

  const activeFixCount = evaluatedSegments.reduce((acc, s) => {
    const f = s.interventions || {};
    return (
      acc +
      (f.rumbleStrips ? 1 : 0) +
      (f.solarBlinkers ? 1 : 0) +
      (f.highGripSurfacing ? 1 : 0)
    );
  }, 0);

  return {
    total,
    highRiskCount,
    cautionCount,
    safeCount,
    avgSafeSpeed,
    avgBaselineRisk: Number(avgBaselineRisk.toFixed(1)),
    avgMitigatedRisk: Number(avgMitigatedRisk.toFixed(1)),
    riskReductionPct: Math.max(0, riskReductionPct),
    activeFixCount,
  };
}
