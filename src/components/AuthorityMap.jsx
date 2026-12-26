import React, { useEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  AlertTriangle,
  Gauge,
  TrendingDown,
  X,
  Activity,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  SunMedium,
  CloudRain,
  Navigation,
} from 'lucide-react';
import { CORRIDOR_CENTER } from '../data/nh48Segments';

function MapResizer({ triggerKey }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 120);
    return () => clearTimeout(timer);
  }, [map, triggerKey]);

  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [map]);

  return null;
}

function MapFitController({ segments }) {
  const map = useMap();
  useEffect(() => {
    const allPoints = segments.flatMap((s) => s.coordinates);
    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      const isDesktop = window.innerWidth >= 1024;
      map.fitBounds(bounds, {
        paddingTopLeft: isDesktop ? [48, 105] : [36, 95],
        paddingBottomRight: isDesktop ? [355, 80] : [36, 90],
        maxZoom: 15,
      });
    }
  }, [map, segments]);
  return null;
}

function createVehicleIcon(bearing, riskColor, isDanger, isPlaying) {
  const pulseClass = isDanger
    ? 'vehicle-beacon-danger'
    : isPlaying
      ? 'vehicle-beacon-active'
      : 'vehicle-beacon-idle';
  const ringBg = isDanger
    ? 'rgba(239, 68, 68, 0.35)'
    : 'rgba(56, 189, 248, 0.25)';

  return L.divIcon({
    className: 'vehicle-marker-wrapper',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <span class="${pulseClass}" style="position:absolute;inset:0;border-radius:9999px;background:${ringBg};border:1.5px solid ${isDanger ? '#EF4444' : '#38BDF8'};"></span>
        <div style="position:relative;width:28px;height:28px;border-radius:9999px;background:#0B0F19;border:2px solid ${riskColor};box-shadow:0 0 14px ${riskColor}88;display:flex;align-items:center;justify-content:center;transform:rotate(${Math.round(bearing)}deg);transition:border-color 250ms ease;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${riskColor}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2L19 21L12 17L5 21L12 2Z" fill="${riskColor}" fill-opacity="0.9"/>
          </svg>
        </div>
      </div>
    `,
  });
}

function createEndpointIcon(label, dotColor) {
  return L.divIcon({
    className: 'endpoint-label-icon',
    iconSize: [140, 26],
    iconAnchor: [70, 30],
    html: `
      <div style="display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:9999px;background:rgba(11,15,25,0.88);border:1px solid rgba(51,65,85,0.85);color:#E2E8F0;font-size:10px;font-weight:600;letter-spacing:0.02em;white-space:nowrap;backdrop-filter:blur(6px);box-shadow:0 4px 12px rgba(0,0,0,0.45);">
        <span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};"></span>
        ${label}
      </div>
    `,
  });
}

export default function AuthorityMap({
  segments,
  stats,
  environment,
  selectedSegmentId,
  onSelectSegment,
  onToggleIntervention,
  onApplyToAllRed,
  onResetSegment,
  onResetAllFixes,
  vehicleState,
  toast,
  onDismissToast,
  viewMode,
  isPlaying,
}) {
  const selectedSegment = useMemo(
    () => segments.find((s) => s.id === selectedSegmentId) || null,
    [segments, selectedSegmentId]
  );

  const vehicleIcon = useMemo(
    () =>
      createVehicleIcon(
        vehicleState.bearing,
        vehicleState.color,
        vehicleState.level === 'DANGER',
        isPlaying
      ),
    [vehicleState.bearing, vehicleState.color, vehicleState.level, isPlaying]
  );

  const startIcon = useMemo(
    () => createEndpointIcon('Poonamallee (East)', '#38BDF8'),
    []
  );
  const endIcon = useMemo(
    () => createEndpointIcon('Sriperumbudur (West)', '#94A3B8'),
    []
  );

  const startPoint = segments[0]?.coordinates[0];
  const endPoint = segments[segments.length - 1]?.coordinates[1];

  const solarActive =
    environment.lighting === 'Night' || environment.weather === 'Fog';
  const highGripActive = environment.weather === 'Heavy Rain';

  return (
    <section
      aria-label="Authority Web Dashboard Map"
      className="relative flex-1 h-full w-full overflow-hidden bg-[#0B0F19]"
    >
      {/* Leaflet Map */}
      <MapContainer
        center={CORRIDOR_CENTER}
        zoom={15}
        zoomControl={false}
        className="h-full w-full z-0"
        scrollWheelZoom={true}
      >
        <MapResizer triggerKey={viewMode} />
        <MapFitController segments={segments} />

        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          className={
            environment.lighting === 'Night'
              ? 'dark-tiles dark-tiles-night'
              : 'dark-tiles'
          }
          maxZoom={19}
        />

        {/* 20 NH-48 color-coded 100m micro-segments */}
        {segments.map((seg) => {
          const isSelected = seg.id === selectedSegmentId;
          const isDanger = seg.risk.level === 'DANGER';
          const isActiveVehicle = seg.index === vehicleState.segmentIndex;

          return (
            <React.Fragment key={seg.id}>
              {/* Subtle outer danger halo */}
              {isDanger && (
                <Polyline
                  positions={seg.coordinates}
                  pathOptions={{
                    color: '#EF4444',
                    weight: 18,
                    opacity: isActiveVehicle ? 0.38 : 0.2,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                  interactive={false}
                />
              )}

              {/* Selected segment highlight outline */}
              {isSelected && (
                <Polyline
                  positions={seg.coordinates}
                  pathOptions={{
                    color: '#38BDF8',
                    weight: 15,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                  interactive={false}
                />
              )}

              {/* Primary risk-colored polyline */}
              <Polyline
                positions={seg.coordinates}
                pathOptions={{
                  color: seg.risk.color,
                  weight: isSelected || isActiveVehicle ? 9 : 7,
                  opacity: 0.95,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
                eventHandlers={{
                  click: () => onSelectSegment(seg.id),
                }}
              />

              {/* Invisible wide hit target for easy click/tap selection */}
              <Polyline
                positions={seg.coordinates}
                pathOptions={{
                  color: seg.risk.color,
                  weight: 26,
                  opacity: 0.01,
                  lineCap: 'round',
                }}
                eventHandlers={{
                  click: () => onSelectSegment(seg.id),
                }}
              >
                <Tooltip
                  sticky
                  direction="top"
                  offset={[0, -10]}
                  className="safespeed-tooltip"
                >
                  <div className="text-[11px] leading-snug">
                    <div className="flex items-center justify-between gap-3 font-semibold text-slate-100">
                      <span>{seg.id}</span>
                      <span
                        className="tabular-nums font-bold"
                        style={{ color: seg.risk.color }}
                      >
                        Risk {seg.risk.riskScore}
                      </span>
                    </div>
                    <div className="text-slate-300 mt-0.5">{seg.feature}</div>
                    <div className="flex items-center justify-between gap-3 text-slate-400 mt-1 pt-1 border-t border-slate-700/80 tabular-nums">
                      <span>Safe: {seg.risk.safeSpeed} km/h</span>
                      <span>{seg.brakingCount} hard brakes/wk</span>
                    </div>
                  </div>
                </Tooltip>
              </Polyline>
            </React.Fragment>
          );
        })}

        {/* Corridor start & end markers */}
        {startPoint && (
          <Marker position={startPoint} icon={startIcon} interactive={false} />
        )}
        {endPoint && (
          <Marker position={endPoint} icon={endIcon} interactive={false} />
        )}

        {/* Animated vehicle marker */}
        <Marker
          position={vehicleState.position}
          icon={vehicleIcon}
          zIndexOffset={1000}
          interactive={false}
        />
      </MapContainer>

      {/* Atmospheric visual tint overlays (non-interactive) */}
      {environment.lighting === 'Night' && (
        <div className="pointer-events-none absolute inset-0 z-[2] bg-[#020617]/28 transition-opacity duration-500" />
      )}
      {environment.weather === 'Heavy Rain' && (
        <div className="pointer-events-none absolute inset-0 z-[3] rain-overlay transition-opacity duration-500" />
      )}
      {environment.weather === 'Fog' && (
        <div className="pointer-events-none absolute inset-0 z-[3] fog-overlay transition-opacity duration-500" />
      )}

      {/* Floating Top-Left KPI Strip */}
      <div className="absolute top-3 left-3 z-[400] flex flex-wrap gap-2 max-w-[calc(100%-24px)] sm:max-w-[540px] pointer-events-none">
        <div className="pointer-events-auto flex items-stretch gap-2 flex-wrap">
          <div className="glass-panel rounded-xl px-3.5 py-2.5 min-w-[132px]">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <AlertTriangle className="w-3.5 h-3.5 text-[#EF4444]" />
              High-Risk Zones
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-bold tabular-nums leading-none ${
                  stats.highRiskCount > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
                }`}
              >
                {stats.highRiskCount}
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                / {stats.total} segs
              </span>
            </div>
          </div>

          <div className="glass-panel rounded-xl px-3.5 py-2.5 min-w-[136px]">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
              Avg Safe Speed
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tabular-nums leading-none text-[#F8FAFC]">
                {stats.avgSafeSpeed}
              </span>
              <span className="text-xs text-slate-400">km/h</span>
            </div>
          </div>

          <div className="glass-panel rounded-xl px-3.5 py-2.5 min-w-[144px]">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <TrendingDown
                className={`w-3.5 h-3.5 ${
                  stats.riskReductionPct > 0
                    ? 'text-[#10B981]'
                    : 'text-slate-500'
                }`}
              />
              Risk Reduction
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-bold tabular-nums leading-none ${
                  stats.riskReductionPct > 0
                    ? 'text-[#10B981]'
                    : 'text-slate-300'
                }`}
              >
                {stats.riskReductionPct > 0 ? `-${stats.riskReductionPct}%` : '0%'}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {stats.activeFixCount > 0
                  ? `${stats.activeFixCount} fix${stats.activeFixCount > 1 ? 'es' : ''}`
                  : 'baseline'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Segment Inspector & "What-If" Intervention Card */}
      {selectedSegment ? (
        <aside
          id="segment-inspector-card"
          aria-label="Segment Inspector and What-If Simulator"
          className="glass-panel absolute bottom-12 right-3 sm:bottom-auto sm:top-3 sm:right-3 z-[450] w-[calc(100%-24px)] sm:w-[320px] max-h-[60vh] sm:max-h-[calc(100%-24px)] overflow-y-auto rounded-2xl p-4 shadow-2xl shadow-black/50"
        >
          {/* Card Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wide text-[#38BDF8] tabular-nums">
                  {selectedSegment.id}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${selectedSegment.risk.tier.bgClass}`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: selectedSegment.risk.color }}
                  />
                  {selectedSegment.risk.tier.label}
                </span>
              </div>
              <h2 className="mt-1 text-sm font-semibold text-[#F8FAFC] leading-snug">
                {selectedSegment.feature}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {selectedSegment.landmark} • KM{' '}
                {selectedSegment.chainageStartKm}–{selectedSegment.chainageEndKm}
              </p>
            </div>
            <button
              id="close-inspector-btn"
              onClick={() => onSelectSegment(null)}
              aria-label="Close segment inspector"
              className="rounded-lg p-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Core Risk Metrics Row */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#0B0F19]/80 border border-[#1F2937] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Risk Score
              </div>
              <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                <span
                  className="text-xl font-bold transition-colors duration-300"
                  style={{ color: selectedSegment.risk.color }}
                >
                  {selectedSegment.risk.riskScore}
                </span>
                <span className="text-[10px] text-slate-500">/100</span>
              </div>
              {selectedSegment.risk.riskScore < selectedSegment.risk.rawRisk && (
                <div className="text-[10px] text-emerald-400 tabular-nums font-medium">
                  was {selectedSegment.risk.rawRisk}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#0B0F19]/80 border border-[#1F2937] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Safe Speed
              </div>
              <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                <span className="text-xl font-bold text-[#F8FAFC]">
                  {selectedSegment.risk.safeSpeed}
                </span>
                <span className="text-[10px] text-slate-500">km/h</span>
              </div>
              <div className="text-[10px] text-slate-400 tabular-nums">
                sign {selectedSegment.staticLimit}
              </div>
            </div>

            <div className="rounded-xl bg-[#0B0F19]/80 border border-[#1F2937] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 whitespace-nowrap">
                Brakes
              </div>
              <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                <span className="text-xl font-bold text-amber-400">
                  {selectedSegment.brakingCount}
                </span>
                <span className="text-[10px] text-slate-500">/wk</span>
              </div>
              <div className="text-[10px] text-slate-400">fleet log</div>
            </div>
          </div>

          {/* Transparent Risk Factor Breakdown */}
          <div className="mt-3 rounded-xl bg-[#0B0F19]/60 border border-[#1F2937] p-2.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              <span className="flex items-center gap-1">
                <Activity className="w-3 h-3 text-[#38BDF8]" />
                Formula Inputs
              </span>
              <span className="tabular-nums text-slate-300">
                Base {selectedSegment.risk.baseRisk} + Env{' '}
                {selectedSegment.risk.weatherPenalty +
                  selectedSegment.risk.lightingPenalty}
              </span>
            </div>
            <div className="space-y-1.5 text-[11px]">
              {[
                {
                  label: 'Curvature (35%)',
                  val: selectedSegment.curvature,
                  contrib: selectedSegment.risk.contributions.curvature,
                  color: '#38BDF8',
                },
                {
                  label: 'Junctions (25%)',
                  val: selectedSegment.junctionDensity,
                  contrib: selectedSegment.risk.contributions.junctions,
                  color: '#F59E0B',
                },
                {
                  label: 'Hard Braking (40%)',
                  val: selectedSegment.brakingEvents,
                  contrib: selectedSegment.risk.contributions.braking,
                  color: '#EF4444',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex justify-between text-slate-300 mb-0.5 tabular-nums">
                    <span>{item.label}</span>
                    <span className="text-slate-400">+{item.contrib}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, item.val)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* What-If Intervention Toggles */}
          <div className="mt-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                &ldquo;What-If&rdquo; Interventions
              </span>
              {selectedSegment.risk.hasActiveFixes && (
                <button
                  onClick={() => onResetSegment(selectedSegment.id)}
                  className="text-[10px] font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            <div className="space-y-2">
              {/* Rumble Strips */}
              <label
                htmlFor="fix-rumble-strips"
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all duration-200 ${
                  selectedSegment.interventions.rumbleStrips
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10'
                    : 'border-[#1F2937] bg-[#0B0F19]/50 hover:border-slate-600'
                }`}
              >
                <input
                  id="fix-rumble-strips"
                  type="checkbox"
                  checked={selectedSegment.interventions.rumbleStrips}
                  onChange={() =>
                    onToggleIntervention(selectedSegment.id, 'rumbleStrips')
                  }
                  className="mt-0.5 h-4 w-4 accent-[#38BDF8] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-slate-100">
                      Add Rumble Strips
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-400 tabular-nums shrink-0">
                      −15%
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Cuts speed-variance risk across all conditions
                  </p>
                </div>
              </label>

              {/* Solar Blinkers */}
              <label
                htmlFor="fix-solar-blinkers"
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all duration-200 ${
                  selectedSegment.interventions.solarBlinkers
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10'
                    : 'border-[#1F2937] bg-[#0B0F19]/50 hover:border-slate-600'
                }`}
              >
                <input
                  id="fix-solar-blinkers"
                  type="checkbox"
                  checked={selectedSegment.interventions.solarBlinkers}
                  onChange={() =>
                    onToggleIntervention(selectedSegment.id, 'solarBlinkers')
                  }
                  className="mt-0.5 h-4 w-4 accent-[#38BDF8] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-slate-100">
                      Solar Blinkers &amp; Signage
                    </span>
                    <span
                      className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                        solarActive ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      −25%
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                    <SunMedium className="w-3 h-3 shrink-0 text-amber-400/80" />
                    {solarActive
                      ? 'Active now (Night/Fog penalty)'
                      : 'Applies in Night or Fog mode'}
                  </p>
                </div>
              </label>

              {/* High-Grip Surfacing */}
              <label
                htmlFor="fix-high-grip"
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-all duration-200 ${
                  selectedSegment.interventions.highGripSurfacing
                    ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10'
                    : 'border-[#1F2937] bg-[#0B0F19]/50 hover:border-slate-600'
                }`}
              >
                <input
                  id="fix-high-grip"
                  type="checkbox"
                  checked={selectedSegment.interventions.highGripSurfacing}
                  onChange={() =>
                    onToggleIntervention(selectedSegment.id, 'highGripSurfacing')
                  }
                  className="mt-0.5 h-4 w-4 accent-[#38BDF8] cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-slate-100">
                      High-Grip Surfacing
                    </span>
                    <span
                      className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                        highGripActive ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      −30%
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                    <CloudRain className="w-3 h-3 shrink-0 text-sky-400/80" />
                    {highGripActive
                      ? 'Active now (Heavy Rain penalty)'
                      : 'Applies in Heavy Rain mode'}
                  </p>
                </div>
              </label>
            </div>

            {/* Quick Bulk Actions */}
            <div className="mt-3 flex items-center gap-2">
              <button
                id="apply-all-red-btn"
                onClick={onApplyToAllRed}
                disabled={stats.highRiskCount === 0}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 disabled:opacity-40 disabled:cursor-not-allowed border border-[#38BDF8]/35 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Mitigate All Red Zones
              </button>
              {stats.activeFixCount > 0 && (
                <button
                  id="reset-all-fixes-btn"
                  onClick={onResetAllFixes}
                  className="inline-flex items-center justify-center rounded-lg border border-[#1F2937] bg-[#0B0F19]/80 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  Reset All
                </button>
              )}
            </div>
          </div>
        </aside>
      ) : (
        <button
          id="open-hotspot-btn"
          onClick={() => onSelectSegment('SEG-07')}
          className="glass-panel absolute top-3 right-3 z-[400] hidden sm:inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#38BDF8]/50 transition-colors cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5 text-[#38BDF8]" />
          Click any segment or inspect SEG-07
        </button>
      )}

      {/* Toast Notification on Tier Transition */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-panel absolute bottom-14 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-2.5 rounded-full border border-emerald-500/40 px-4 py-2 shadow-xl shadow-black/60 toast-slide-up max-w-[92%]"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-medium text-slate-100 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
            {toast.message}
          </span>
          <button
            onClick={onDismissToast}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom-Left Compact Legend Strip */}
      <div className="glass-panel absolute bottom-3 left-3 z-[400] flex items-center flex-wrap gap-x-3 gap-y-1 rounded-xl px-3 py-1.5 text-[10px] text-slate-300">
        <span className="flex items-center gap-1.5 font-medium tabular-nums">
          <span className="h-2 w-4 rounded-full bg-[#10B981]" />
          Safe (0–30) • 70 km/h
        </span>
        <span className="flex items-center gap-1.5 font-medium tabular-nums">
          <span className="h-2 w-4 rounded-full bg-[#F59E0B]" />
          Caution (31–60) • 50 km/h
        </span>
        <span className="flex items-center gap-1.5 font-medium tabular-nums">
          <span className="h-2 w-4 rounded-full bg-[#EF4444]" />
          Danger (61–100) • 35 km/h
        </span>
      </div>
    </section>
  );
}
