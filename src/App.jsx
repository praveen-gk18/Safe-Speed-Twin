import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  CloudRain,
  CloudFog,
  LayoutPanelLeft,
  Map as MapIcon,
  Smartphone,
  ShieldAlert,
} from 'lucide-react';
import { NH48_SEGMENTS, INITIAL_INTERVENTIONS } from './data/nh48Segments';
import {
  calculateSegmentRisk,
  calculateCorridorStats,
} from './utils/riskEngine';
import { speakVoiceAlert, stopVoiceAlert } from './utils/voiceAlert';
import AuthorityMap from './components/AuthorityMap';
import DriverPhoneApp from './components/DriverPhoneApp';

const MS_PER_SEGMENT = 1500; // ~1.5s per 100m segment

export default function App() {
  const [lighting, setLighting] = useState('Day'); // 'Day' | 'Night'
  const [weather, setWeather] = useState('Clear'); // 'Clear' | 'Heavy Rain' | 'Fog'
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'authority' | 'driver'

  // What-If interventions per segment ID
  const [interventionsBySeg, setInterventionsBySeg] = useState(() => {
    const map = {};
    NH48_SEGMENTS.forEach((seg) => {
      map[seg.id] = { ...INITIAL_INTERVENTIONS };
    });
    return map;
  });

  // Pre-select headline blackspot SEG-07 on desktop so inspector is immediately discoverable
  const [selectedSegmentId, setSelectedSegmentId] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'SEG-07' : null
  );

  // Toast notifications on tier flips
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Driver simulation state
  const [isPlaying, setIsPlaying] = useState(false);
  const [tripCompleted, setTripCompleted] = useState(false);
  const [simProgress, setSimProgress] = useState(0); // 0 to NH48_SEGMENTS.length
  const [currentSpeed, setCurrentSpeed] = useState(66);
  const [passiveLogCount, setPassiveLogCount] = useState(0);

  // Voice & language state
  const [language, setLanguage] = useState('en'); // 'en' | 'ta'
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastVoiceMeta, setLastVoiceMeta] = useState(null);

  const lastSpokenSegRef = useRef(-1);
  const lastLoggedSegRef = useRef(-1);
  const simProgressRef = useRef(0);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);

  const environment = useMemo(
    () => ({ lighting, weather }),
    [lighting, weather]
  );

  // Evaluate every segment's live risk & speed dynamically
  const evaluatedSegments = useMemo(
    () =>
      NH48_SEGMENTS.map((seg) => {
        const interventions = interventionsBySeg[seg.id] || INITIAL_INTERVENTIONS;
        const risk = calculateSegmentRisk(seg, environment, interventions);
        return { ...seg, interventions, risk };
      }),
    [environment, interventionsBySeg]
  );

  const stats = useMemo(
    () => calculateCorridorStats(evaluatedSegments),
    [evaluatedSegments]
  );

  // Derive active vehicle position along NH-48 with smooth interpolation
  const currentSegmentIndex = Math.min(
    evaluatedSegments.length - 1,
    Math.floor(simProgress)
  );
  const segmentFraction = Math.min(1, Math.max(0, simProgress - currentSegmentIndex));
  const currentSegment = evaluatedSegments[currentSegmentIndex];
  const nextSegment = evaluatedSegments[currentSegmentIndex + 1] || null;

  const vehicleState = useMemo(() => {
    const [start, end] = currentSegment.coordinates;
    const lat = start[0] + (end[0] - start[0]) * segmentFraction;
    const lng = start[1] + (end[1] - start[1]) * segmentFraction;
    return {
      position: [lat, lng],
      bearing: currentSegment.bearing,
      color: currentSegment.risk.color,
      level: currentSegment.risk.level,
      segmentIndex: currentSegmentIndex,
    };
  }, [currentSegment, segmentFraction, currentSegmentIndex]);

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, id: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  const triggerSpeech = useCallback(
    (level, langOverride) => {
      if (!voiceEnabled) return;
      const meta = speakVoiceAlert({
        level,
        language: langOverride || language,
        onStart: (info) => {
          setIsSpeaking(true);
          setLastVoiceMeta(info);
        },
        onEnd: () => {
          setIsSpeaking(false);
        },
      });
      if (meta) setLastVoiceMeta(meta);
    },
    [voiceEnabled, language]
  );

  // Clean up speech, timers, and RAF on unmount
  useEffect(() => {
    return () => {
      stopVoiceAlert();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Preload speechSynthesis voices early on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Keep latest evaluatedSegments accessible inside RAF without restarting loop
  const evaluatedSegmentsRef = useRef(evaluatedSegments);
  useEffect(() => {
    evaluatedSegmentsRef.current = evaluatedSegments;
  }, [evaluatedSegments]);

  const triggerSpeechRef = useRef(triggerSpeech);
  useEffect(() => {
    triggerSpeechRef.current = triggerSpeech;
  }, [triggerSpeech]);

  // Smooth 60fps simulation loop (~1.5s per 100m segment)
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return;
    }

    const totalSegs = NH48_SEGMENTS.length;

    const handleSegmentEntry = (segIdx) => {
      const seg = evaluatedSegmentsRef.current[segIdx];
      if (!seg) return;

      if (lastSpokenSegRef.current !== segIdx) {
        lastSpokenSegRef.current = segIdx;
        if (seg.risk.level === 'DANGER' || seg.risk.level === 'CAUTION') {
          triggerSpeechRef.current(seg.risk.level);
        }
      }

      if (lastLoggedSegRef.current !== segIdx) {
        lastLoggedSegRef.current = segIdx;
        if (seg.brakingCount >= 14 || seg.risk.level === 'DANGER') {
          setPassiveLogCount((c) => c + 1);
        }
      }
    };

    const step = (timestamp) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = timestamp;
        handleSegmentEntry(Math.min(totalSegs - 1, Math.floor(simProgressRef.current)));
      }
      const deltaMs = Math.min(timestamp - lastFrameRef.current, 100);
      lastFrameRef.current = timestamp;

      const nextProgress = simProgressRef.current + deltaMs / MS_PER_SEGMENT;
      if (nextProgress >= totalSegs - 0.001) {
        simProgressRef.current = totalSegs - 0.001;
        setSimProgress(totalSegs - 0.001);
        setIsPlaying(false);
        setTripCompleted(true);
        return;
      }

      simProgressRef.current = nextProgress;
      setSimProgress(nextProgress);

      const segIdx = Math.min(totalSegs - 1, Math.floor(nextProgress));
      handleSegmentEntry(segIdx);

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  // Smoothly animate displayed vehicle speed relative to safe speed limit
  useEffect(() => {
    const targetSpeed = isPlaying
      ? currentSegment.risk.level === 'DANGER'
        ? currentSegment.risk.safeSpeed + (segmentFraction < 0.45 ? 11 : 0)
        : currentSegment.risk.level === 'CAUTION'
          ? currentSegment.risk.safeSpeed + (segmentFraction < 0.35 ? 6 : -1)
          : currentSegment.risk.safeSpeed - 2
      : currentSegment.risk.level === 'SAFE'
        ? 66
        : currentSegment.risk.safeSpeed;

    const timer = setTimeout(() => {
      setCurrentSpeed((prev) => {
        if (Math.abs(prev - targetSpeed) <= 1) return Math.round(targetSpeed);
        return Math.round(prev + (targetSpeed - prev) * 0.45);
      });
    }, 140);
    return () => clearTimeout(timer);
  }, [currentSegment.risk.level, currentSegment.risk.safeSpeed, isPlaying, segmentFraction]);

  // Handlers for What-If Interventions
  const handleToggleIntervention = useCallback(
    (segId, key) => {
      const segObj = NH48_SEGMENTS.find((s) => s.id === segId);
      if (!segObj) return;

      const prevFixes = interventionsBySeg[segId] || INITIAL_INTERVENTIONS;
      const nextFixes = { ...prevFixes, [key]: !prevFixes[key] };

      const beforeRisk = calculateSegmentRisk(segObj, environment, prevFixes);
      const afterRisk = calculateSegmentRisk(segObj, environment, nextFixes);

      setInterventionsBySeg((prev) => ({
        ...prev,
        [segId]: nextFixes,
      }));

      if (afterRisk.level !== beforeRisk.level) {
        const direction =
          afterRisk.riskScore < beforeRisk.riskScore ? 'dropped' : 'rose';
        showToast(
          `${segId} risk ${direction} from ${beforeRisk.riskScore} → ${afterRisk.riskScore} (${beforeRisk.tier.label} → ${afterRisk.tier.label})`
        );
      } else if (Math.abs(afterRisk.riskScore - beforeRisk.riskScore) >= 4) {
        showToast(
          `${segId} risk updated: ${beforeRisk.riskScore} → ${afterRisk.riskScore}`
        );
      }
    },
    [interventionsBySeg, environment, showToast]
  );

  const handleApplyToAllRed = useCallback(() => {
    const redIds = evaluatedSegments
      .filter((s) => s.risk.level === 'DANGER')
      .map((s) => s.id);

    if (redIds.length === 0) return;

    setInterventionsBySeg((prev) => {
      const next = { ...prev };
      redIds.forEach((id) => {
        next[id] = {
          rumbleStrips: true,
          solarBlinkers: true,
          highGripSurfacing: true,
        };
      });
      return next;
    });

    showToast(
      `Applied all 3 interventions to ${redIds.length} high-risk segment${
        redIds.length > 1 ? 's' : ''
      }`
    );
  }, [evaluatedSegments, showToast]);

  const handleResetSegment = useCallback((segId) => {
    setInterventionsBySeg((prev) => ({
      ...prev,
      [segId]: { ...INITIAL_INTERVENTIONS },
    }));
  }, []);

  const handleResetAllFixes = useCallback(() => {
    const resetMap = {};
    NH48_SEGMENTS.forEach((seg) => {
      resetMap[seg.id] = { ...INITIAL_INTERVENTIONS };
    });
    setInterventionsBySeg(resetMap);
    showToast('All What-If interventions cleared (baseline restored)');
  }, [showToast]);

  // Trip simulation controls
  const handleStartPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopVoiceAlert();
      setIsSpeaking(false);
      return;
    }

    if (tripCompleted) {
      simProgressRef.current = 0;
      setSimProgress(0);
      lastSpokenSegRef.current = -1;
      lastLoggedSegRef.current = -1;
      setTripCompleted(false);
    }

    setIsPlaying(true);
  };

  const handleResetTrip = () => {
    setIsPlaying(false);
    setTripCompleted(false);
    stopVoiceAlert();
    setIsSpeaking(false);
    simProgressRef.current = 0;
    setSimProgress(0);
    setCurrentSpeed(66);
    setPassiveLogCount(0);
    lastSpokenSegRef.current = -1;
    lastLoggedSegRef.current = -1;
  };

  const handleTestVoice = () => {
    const testLevel =
      currentSegment.risk.level === 'SAFE'
        ? 'DANGER'
        : currentSegment.risk.level;
    triggerSpeech(testLevel);
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (isPlaying && currentSegment.risk.level !== 'SAFE' && voiceEnabled) {
      triggerSpeech(currentSegment.risk.level, nextLang);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0B0F19] text-[#F8FAFC]">
      {/* Top Control Header */}
      <header className="shrink-0 z-[600] border-b border-[#1F2937] bg-[#0B0F19]/95 backdrop-blur-md px-3 sm:px-5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand Logo & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#38BDF8]/25 to-[#0284C7]/20 border border-[#38BDF8]/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-[#F8FAFC] leading-none">
                  SafeSpeed Twin
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#334155] bg-[#111827] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  PoC Mode: Simulated Fleet Telemetry
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                NH-48 Sriperumbudur Corridor • 20 × 100m Micro-Segments
              </p>
            </div>
          </div>

          {/* Environment Toggle Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Lighting Toggle */}
            <div
              role="group"
              aria-label="Lighting condition"
              className="inline-flex items-center rounded-full border border-[#1F2937] bg-[#111827] p-0.5"
            >
              {[
                { key: 'Day', icon: Sun },
                { key: 'Night', icon: Moon },
              ].map(({ key, icon: Icon }) => (
                <button
                  key={key}
                  id={`lighting-${key.toLowerCase()}-btn`}
                  onClick={() => setLighting(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                    lighting === key
                      ? key === 'Night'
                        ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                        : 'bg-[#38BDF8] text-[#0B0F19]'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {key}
                </button>
              ))}
            </div>

            {/* Weather Toggle */}
            <div
              role="group"
              aria-label="Weather condition"
              className="inline-flex items-center rounded-full border border-[#1F2937] bg-[#111827] p-0.5"
            >
              {[
                { key: 'Clear', label: 'Clear', icon: CloudSun },
                { key: 'Heavy Rain', label: 'Rain', fullLabel: 'Heavy Rain', icon: CloudRain },
                { key: 'Fog', label: 'Fog', icon: CloudFog },
              ].map(({ key, label, fullLabel, icon: Icon }) => (
                <button
                  key={key}
                  id={`weather-${key.toLowerCase().replace(/\s+/g, '-')}-btn`}
                  onClick={() => setWeather(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                    weather === key
                      ? key === 'Heavy Rain'
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                        : key === 'Fog'
                          ? 'bg-slate-500/30 text-slate-100 border border-slate-400/40'
                          : 'bg-[#38BDF8] text-[#0B0F19]'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="sm:hidden">{label}</span>
                  <span className="hidden sm:inline">{fullLabel || label}</span>
                </button>
              ))}
            </div>

            {/* View Mode Switcher */}
            <div
              role="group"
              aria-label="View layout switcher"
              className="inline-flex items-center rounded-full border border-[#1F2937] bg-[#111827] p-0.5"
            >
              {[
                { key: 'split', label: 'Split View', icon: LayoutPanelLeft },
                { key: 'authority', label: 'Dashboard', icon: MapIcon },
                { key: 'driver', label: 'Driver App', icon: Smartphone },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  id={`view-${key}-btn`}
                  onClick={() => setViewMode(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                    viewMode === key
                      ? 'bg-slate-700/90 text-[#F8FAFC]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Authority Web Dashboard (Left ~68% in split mode) */}
        {(viewMode === 'split' || viewMode === 'authority') && (
          <div
            className={`${
              viewMode === 'split'
                ? 'h-[55%] lg:h-full w-full lg:w-[68%]'
                : 'h-full w-full'
            } min-h-0 min-w-0 transition-all duration-300`}
          >
            <AuthorityMap
              segments={evaluatedSegments}
              stats={stats}
              environment={environment}
              selectedSegmentId={selectedSegmentId}
              onSelectSegment={setSelectedSegmentId}
              onToggleIntervention={handleToggleIntervention}
              onApplyToAllRed={handleApplyToAllRed}
              onResetSegment={handleResetSegment}
              onResetAllFixes={handleResetAllFixes}
              vehicleState={vehicleState}
              toast={toast}
              onDismissToast={() => setToast(null)}
              viewMode={viewMode}
              isPlaying={isPlaying}
            />
          </div>
        )}

        {/* Simulated Driver Mobile App (Right ~32% in split mode) */}
        {(viewMode === 'split' || viewMode === 'driver') && (
          <div
            className={`${
              viewMode === 'split'
                ? 'h-[45%] lg:h-full w-full lg:w-[32%]'
                : 'h-full w-full'
            } min-h-0 min-w-0 transition-all duration-300`}
          >
            <DriverPhoneApp
              segments={evaluatedSegments}
              currentSegment={currentSegment}
              nextSegment={nextSegment}
              currentSpeed={currentSpeed}
              isPlaying={isPlaying}
              tripCompleted={tripCompleted}
              onStartPause={handleStartPause}
              onResetTrip={handleResetTrip}
              language={language}
              onLanguageChange={handleLanguageChange}
              voiceEnabled={voiceEnabled}
              onToggleVoice={() => {
                setVoiceEnabled((prev) => {
                  const next = !prev;
                  if (!next) {
                    stopVoiceAlert();
                    setIsSpeaking(false);
                  }
                  return next;
                });
              }}
              onTestVoice={handleTestVoice}
              isSpeaking={isSpeaking}
              lastVoiceMeta={lastVoiceMeta}
              passiveLogCount={passiveLogCount}
              environment={environment}
            />
          </div>
        )}
      </main>
    </div>
  );
}
