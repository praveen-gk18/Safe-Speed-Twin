import React from 'react';
import {
  Wifi,
  BatteryCharging,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Radio,
  AlertTriangle,
  ShieldCheck,
  Languages,
  MapPin,
} from 'lucide-react';

function AudioEqualizer({ active, color }) {
  return (
    <div
      className="flex items-end gap-[3px] h-4"
      aria-label={active ? 'Voice alert speaking' : 'Voice alert idle'}
    >
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={`w-[3px] rounded-full transition-all duration-200 ${
            active ? `eq-bar eq-bar-${bar}` : 'h-1 opacity-40'
          }`}
          style={{ backgroundColor: active ? color : '#94A3B8' }}
        />
      ))}
    </div>
  );
}

export default function DriverPhoneApp({
  segments,
  currentSegment,
  nextSegment,
  currentSpeed,
  isPlaying,
  tripCompleted,
  onStartPause,
  onResetTrip,
  language,
  onLanguageChange,
  voiceEnabled,
  onToggleVoice,
  onTestVoice,
  isSpeaking,
  lastVoiceMeta,
  passiveLogCount,
  environment,
}) {
  const risk = currentSegment.risk;
  const isDanger = risk.level === 'DANGER';
  const isCaution = risk.level === 'CAUTION';
  const speedDelta = currentSpeed - risk.safeSpeed;
  const isOverspeeding = speedDelta > 3;

  const alertHeadline = isDanger
    ? language === 'ta'
      ? 'கடுமையான ஆபத்து — 100மீ முன்னால்'
      : `${currentSegment.feature.split('+')[0].trim()} Ahead — 100m`
    : isCaution
      ? language === 'ta'
        ? 'வேகத்தைக் குறைக்கவும் — 100மீ'
        : `Advisory Zone — Reduce to ${risk.safeSpeed} km/h`
      : language === 'ta'
        ? 'சாலை தெளிவாக உள்ளது'
        : 'Corridor Clear Ahead';

  const alertSubtext =
    language === 'ta'
      ? currentSegment.featureTa
      : isDanger
        ? `Slow immediately to ${risk.safeSpeed} km/h • ${currentSegment.landmark}`
        : isCaution
          ? `${currentSegment.feature} • ${currentSegment.landmark}`
          : `${currentSegment.landmark} • Maintain ${risk.safeSpeed} km/h`;

  const bannerStyle = isDanger
    ? 'bg-red-500/18 border-red-500/55 text-red-100 alert-pulse-danger'
    : isCaution
      ? 'bg-amber-500/15 border-amber-500/45 text-amber-100'
      : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100';

  const accentColor = risk.color;

  return (
    <section
      aria-label="Simulated Driver Mobile App"
      className="flex flex-col items-center justify-center h-full w-full p-4 lg:p-5 bg-[#080C14] border-l border-[#1F2937]/80 overflow-y-auto"
    >
      {/* Subtle panel label above phone */}
      <div className="mb-2.5 flex items-center gap-2 text-[11px] font-medium text-slate-400">
        <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" />
        Driver Mobile Companion (Live Mirror)
      </div>

      {/* Realistic Smartphone Frame */}
      <div className="relative w-full max-w-[330px] rounded-[2.5rem] border-[5px] border-[#334155] bg-[#0B0F19] shadow-[0_25px_70px_-15px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col">
        {/* Top Dynamic Island / Notch */}
        <div className="relative pt-2.5 pb-1.5 px-5 bg-[#0B0F19] flex items-center justify-between text-[10px] font-semibold text-slate-300 select-none">
          <span className="tabular-nums">09:42</span>
          <div className="absolute left-1/2 -translate-x-1/2 top-2 h-5 w-24 rounded-full bg-[#020617] border border-slate-800/80 flex items-center justify-end pr-2">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
              }`}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Wifi className="w-3 h-3 text-slate-300" />
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>

        {/* Offline Cache Ready Bar */}
        <div className="px-4 py-1.5 flex items-center justify-between border-b border-[#1F2937]/80 bg-[#111827]/70">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Offline Cache: Ready
          </div>
          <span className="text-[10px] font-medium text-slate-400 tabular-nums">
            {currentSegment.id} / {segments.length}
          </span>
        </div>

        {/* Main Screen Body */}
        <div className="flex-1 flex flex-col gap-3 p-4">
          {/* Active Alert Banner */}
          <div
            role="alert"
            aria-live="assertive"
            className={`rounded-2xl border p-3 transition-all duration-300 ${bannerStyle}`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className="mt-0.5 rounded-lg p-1.5 shrink-0"
                style={{ backgroundColor: `${accentColor}26` }}
              >
                {isDanger || isCaution ? (
                  <AlertTriangle
                    className="w-4 h-4"
                    style={{ color: accentColor }}
                  />
                ) : (
                  <ShieldCheck
                    className="w-4 h-4"
                    style={{ color: accentColor }}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold leading-snug tracking-tight">
                  {alertHeadline}
                </div>
                <div className="text-[11px] opacity-85 mt-0.5 leading-snug">
                  {alertSubtext}
                </div>
              </div>
            </div>
          </div>

          {/* Giant Glanceable Safe Speed Limit Sign + Current Speed */}
          <div className="relative rounded-2xl bg-[#111827]/90 border border-[#1F2937] p-4 flex flex-col items-center">
            {/* Environment mini tag */}
            <div className="absolute top-2.5 right-3 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              {environment.lighting} • {environment.weather}
            </div>
            <div className="absolute top-2.5 left-3 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              <MapPin className="w-2.5 h-2.5 text-[#38BDF8]" />
              NH-48
            </div>

            {/* Highway Speed Limit Sign */}
            <div className="mt-4 relative flex items-center justify-center">
              {isDanger && (
                <span className="absolute -inset-2 rounded-full border-2 border-red-500/50 animate-ping pointer-events-none" />
              )}
              <div
                className="h-32 w-32 rounded-full bg-[#F8FAFC] flex flex-col items-center justify-center shadow-[0_0_32px_rgba(0,0,0,0.6)] transition-all duration-300"
                style={{
                  border: `11px solid ${accentColor}`,
                  boxShadow: isDanger
                    ? `0 0 28px ${accentColor}66`
                    : `0 0 18px ${accentColor}33`,
                }}
              >
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-500 -mb-1">
                  SAFE MAX
                </span>
                <span className="text-5xl font-black tracking-tighter text-[#0B0F19] tabular-nums leading-none">
                  {risk.safeSpeed}
                </span>
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  km/h
                </span>
              </div>
            </div>

            {/* Simulated Live Vehicle Speed Readout */}
            <div className="mt-3.5 w-full flex items-center justify-between pt-3 border-t border-[#1F2937]">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Current Speed
                </div>
                <div className="flex items-baseline gap-1 tabular-nums">
                  <span
                    className={`text-xl font-bold transition-colors duration-300 ${
                      isOverspeeding ? 'text-[#EF4444]' : 'text-[#F8FAFC]'
                    }`}
                  >
                    {currentSpeed}
                  </span>
                  <span className="text-[10px] text-slate-400">km/h</span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Risk Score
                </div>
                <div className="flex items-baseline justify-end gap-1 tabular-nums">
                  <span
                    className="text-xl font-bold transition-colors duration-300"
                    style={{ color: accentColor }}
                  >
                    {risk.riskScore}
                  </span>
                  <span className="text-[10px] text-slate-500">/100</span>
                </div>
              </div>
            </div>
          </div>

          {/* 20-Segment Corridor Progress Bar */}
          <div className="rounded-xl bg-[#111827]/70 border border-[#1F2937] px-3 py-2">
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
              <span>Corridor Risk Ahead</span>
              <span className="tabular-nums text-slate-300">
                {nextSegment ? `Next: ${nextSegment.id} (100m)` : 'Corridor End'}
              </span>
            </div>
            <div className="grid grid-cols-20 gap-[2px] h-2">
              {segments.map((seg) => {
                const isCurrent = seg.index === currentSegment.index;
                return (
                  <div
                    key={seg.id}
                    title={`${seg.id}: ${seg.risk.riskScore}`}
                    className={`h-full rounded-[2px] transition-all duration-300 ${
                      isCurrent
                        ? 'scale-y-150 ring-1 ring-white'
                        : seg.index < currentSegment.index
                          ? 'opacity-45'
                          : 'opacity-90'
                    }`}
                    style={{ backgroundColor: seg.risk.color }}
                  />
                );
              })}
            </div>
          </div>

          {/* Language & Voice Alert Controls */}
          <div className="flex items-center justify-between gap-2">
            {/* Language Pill Toggle */}
            <div className="flex items-center rounded-xl bg-[#111827] border border-[#1F2937] p-0.5 flex-1">
              <button
                id="lang-en-btn"
                onClick={() => onLanguageChange('en')}
                className={`flex-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#38BDF8] text-[#0B0F19]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                English
              </button>
              <button
                id="lang-ta-btn"
                onClick={() => onLanguageChange('ta')}
                className={`flex-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  language === 'ta'
                    ? 'bg-[#38BDF8] text-[#0B0F19]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                தமிழ்
              </button>
            </div>

            {/* Mute/Unmute + Waveform */}
            <button
              id="voice-toggle-btn"
              onClick={onToggleVoice}
              title={voiceEnabled ? 'Mute voice alerts' : 'Unmute voice alerts'}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                voiceEnabled
                  ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                  : 'border-[#1F2937] bg-[#111827] text-slate-400'
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <AudioEqualizer active={isSpeaking && voiceEnabled} color={accentColor} />
            </button>
          </div>

          {/* Subtle Voice Feedback / Test Trigger */}
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 px-0.5">
            <span className="truncate flex items-center gap-1">
              <Languages className="w-3 h-3 text-slate-500 shrink-0" />
              {lastVoiceMeta?.usedFallback
                ? 'Tamil script shown • EN voice fallback'
                : isSpeaking
                  ? 'Speaking alert via Web Speech API...'
                  : language === 'ta'
                    ? 'ta-IN voice ready (auto-fallback EN)'
                    : 'en-IN voice alerts ready'}
            </span>
            <button
              id="test-voice-btn"
              onClick={onTestVoice}
              disabled={!voiceEnabled}
              className="shrink-0 font-semibold text-[#38BDF8] hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer"
            >
              Test
            </button>
          </div>

          {/* Primary Simulation Action Buttons */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              id="trip-sim-toggle-btn"
              onClick={onStartPause}
              className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition-all duration-200 shadow-lg cursor-pointer ${
                isPlaying
                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0F19] shadow-amber-500/20'
                  : 'bg-[#38BDF8] hover:bg-sky-300 text-[#0B0F19] shadow-[#38BDF8]/25'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  Pause Trip
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  {tripCompleted ? 'Replay Trip' : 'Start Trip Simulation'}
                </>
              )}
            </button>
            <button
              id="trip-reset-btn"
              onClick={onResetTrip}
              aria-label="Reset Trip"
              title="Reset Trip"
              className="inline-flex items-center justify-center rounded-2xl border border-[#1F2937] bg-[#111827] hover:bg-slate-800 p-3 text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Background Telemetry Feed */}
          <div className="rounded-xl bg-[#0F172A]/90 border border-[#1F2937]/90 px-3 py-2 flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 animate-pulse" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium text-slate-300 leading-tight">
                Passive Sensing Active: Logging hard-braking events (anonymous)
              </div>
              <div className="text-[9px] text-slate-500 mt-0.5 tabular-nums">
                {passiveLogCount} anonymized sample{passiveLogCount !== 1 ? 's' : ''} queued locally
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Home Indicator Bar */}
        <div className="py-2 flex justify-center bg-[#0B0F19]">
          <div className="h-1 w-28 rounded-full bg-slate-700/80" />
        </div>
      </div>
    </section>
  );
}
