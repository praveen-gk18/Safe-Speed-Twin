// Pre-computed dataset of 20 connected 100-meter micro-segments along the real
// NH-48 (Poonamallee – Palanjur – Sriperumbudur, Chennai) corridor centerline,
// sourced from OpenStreetMap/OSRM geometry centered near [13.0342, 80.0402].
// Telemetry values (curvature, junctionDensity, brakingEvents) are simulated PoC data.

const CORRIDOR_VERTICES = [
  [13.037292, 80.048548], // 0  - Poonamallee Bypass Approach (East)
  [13.037071, 80.047653], // 1
  [13.036842, 80.046761], // 2
  [13.036600, 80.045872], // 3
  [13.036341, 80.044988], // 4
  [13.036074, 80.044106], // 5
  [13.035781, 80.043234], // 6  - Start of Palanjur sweeping curve
  [13.035434, 80.042382], // 7  - Apex entry
  [13.035040, 80.041553], // 8  - Curve mid
  [13.034624, 80.040734], // 9
  [13.034158, 80.039945], // 10 - Center [~13.0342, 80.0402]
  [13.033678, 80.039164], // 11
  [13.033205, 80.038380], // 12
  [13.032751, 80.037583], // 13
  [13.032305, 80.036781], // 14
  [13.031833, 80.035996], // 15
  [13.031372, 80.035203], // 16
  [13.030905, 80.034414], // 17
  [13.030438, 80.033625], // 18
  [13.029978, 80.032832], // 19
  [13.029510, 80.032044], // 20 - Towards Thandalam / Sriperumbudur (West)
];

function computeBearingDeg(start, end) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const lat1 = toRad(start[0]);
  const lat2 = toRad(end[0]);
  const dLon = toRad(end[1] - start[1]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const RAW_META = [
  {
    feature: 'Straight 6-Lane Approach',
    featureTa: 'நேரான 6-வழிச் சாலை அணுகுமுறை',
    landmark: 'Poonamallee Outer East',
    curvature: 8,
    junctionDensity: 10,
    brakingEvents: 10,
    brakingCount: 3,
    staticLimit: 80,
  },
  {
    feature: 'Open Highway Stretch',
    featureTa: 'திறந்த நெடுஞ்சாலைப் பகுதி',
    landmark: 'Nazarathpet West',
    curvature: 10,
    junctionDensity: 12,
    brakingEvents: 10,
    brakingCount: 4,
    staticLimit: 80,
  },
  {
    feature: 'Bus Bay Merging Zone',
    featureTa: 'பேருந்து நிறுத்த இணைப்புப் பகுதி',
    landmark: 'Kuthambakkam Entry',
    curvature: 14,
    junctionDensity: 42,
    brakingEvents: 36,
    brakingCount: 11,
    staticLimit: 80,
  },
  {
    feature: 'Median Opening & U-Turn Gap',
    featureTa: 'நடுத்தடுப்பு திறப்பு & U-வளைவு',
    landmark: 'Kuthambakkam Service Merge',
    curvature: 16,
    junctionDensity: 50,
    brakingEvents: 44,
    brakingCount: 14,
    staticLimit: 80,
  },
  {
    feature: 'Straight Industrial Frontage',
    featureTa: 'நேரான தொழிற்பேட்டை முகப்பு',
    landmark: 'Logistics Park Front',
    curvature: 10,
    junctionDensity: 18,
    brakingEvents: 14,
    brakingCount: 5,
    staticLimit: 80,
  },
  {
    feature: 'Curve Entry Transition',
    featureTa: 'வளைவு நுழைவு மாற்றப் பகுதி',
    landmark: 'Palanjur East Approach',
    curvature: 42,
    junctionDensity: 34,
    brakingEvents: 36,
    brakingCount: 12,
    staticLimit: 80,
  },
  {
    // SEG-07: Headline blackspot segment
    feature: 'Sharp Curve + Service Road Junction',
    featureTa: 'கடுமையான வளைவு + இணைப்புச் சாலை சந்திப்பு',
    landmark: 'Palanjur Bend (Blackspot)',
    curvature: 70,
    junctionDensity: 60,
    brakingEvents: 74,
    brakingCount: 29,
    staticLimit: 70,
  },
  {
    // SEG-08: High-risk continuation of the Palanjur curve
    feature: 'Blind Curve + Heavy Freight Braking',
    featureTa: 'மறைவான வளைவு + கனரக வாகன பிரேக்கிங்',
    landmark: 'Palanjur Curve Apex',
    curvature: 68,
    junctionDensity: 44,
    brakingEvents: 58,
    brakingCount: 22,
    staticLimit: 70,
  },
  {
    feature: 'Curve Exit & Waterlogging Dip',
    featureTa: 'வளைவு வெளியேற்றம் & நீர் தேங்கும் பள்ளம்',
    landmark: 'Palanjur Drain Crossing',
    curvature: 48,
    junctionDensity: 36,
    brakingEvents: 45,
    brakingCount: 16,
    staticLimit: 70,
  },
  {
    feature: 'Rural Cross-Road + Pedestrian Zone',
    featureTa: 'கிராமப்புற குறுக்குச்சாலை & பாதசாரி பகுதி',
    landmark: 'Chembarambakkam Feeder Rd',
    curvature: 24,
    junctionDensity: 56,
    brakingEvents: 48,
    brakingCount: 18,
    staticLimit: 80,
  },
  {
    feature: 'Highway Center Corridor',
    featureTa: 'நெடுஞ்சாலை மையப் பகுதி',
    landmark: 'NH-48 Lakefront Straight',
    curvature: 10,
    junctionDensity: 14,
    brakingEvents: 12,
    brakingCount: 4,
    staticLimit: 80,
  },
  {
    feature: 'Truck Weighbridge Exit Merge',
    featureTa: 'சரக்கு வாகன எடைமேடை வெளியேற்றம்',
    landmark: 'Weighbridge Lane',
    curvature: 16,
    junctionDensity: 38,
    brakingEvents: 32,
    brakingCount: 12,
    staticLimit: 80,
  },
  {
    feature: 'Open Divided Carriageway',
    featureTa: 'திறந்த இருவழிப் பாதை',
    landmark: 'Thandalam East',
    curvature: 8,
    junctionDensity: 10,
    brakingEvents: 12,
    brakingCount: 3,
    staticLimit: 80,
  },
  {
    feature: 'Institutional Zone Entry',
    featureTa: 'கல்வி நிறுவனப் பகுதி நுழைவு',
    landmark: 'College Bus Crossing',
    curvature: 20,
    junctionDensity: 54,
    brakingEvents: 44,
    brakingCount: 17,
    staticLimit: 70,
  },
  {
    // SEG-15: Another high-risk micro-segment
    feature: 'Unmarked U-Turn + Pedestrian Spillover',
    featureTa: 'அடையாளமற்ற U-வளைவு + பாதசாரி நெரிசல்',
    landmark: 'Thandalam Hospital Gate',
    curvature: 54,
    junctionDensity: 76,
    brakingEvents: 68,
    brakingCount: 27,
    staticLimit: 70,
  },
  {
    feature: 'Service Road Merge & Narrow Shoulder',
    featureTa: 'இணைப்புச் சாலை & குறுகிய ஓரப்பாதை',
    landmark: 'Thandalam West Flyover Ramp',
    curvature: 26,
    junctionDensity: 46,
    brakingEvents: 40,
    brakingCount: 15,
    staticLimit: 70,
  },
  {
    feature: 'Flyover Descent Grade',
    featureTa: 'மேம்பால இறக்கச் சரிவு',
    landmark: 'NH-48 Elevated Exit',
    curvature: 18,
    junctionDensity: 20,
    brakingEvents: 26,
    brakingCount: 9,
    staticLimit: 80,
  },
  {
    feature: 'Clear Rural Straightaway',
    featureTa: 'தெளிவான கிராமப்புற நேர்ப்பாதை',
    landmark: 'Irungattukottai East',
    curvature: 8,
    junctionDensity: 12,
    brakingEvents: 14,
    brakingCount: 4,
    staticLimit: 80,
  },
  {
    feature: 'Freight Yard Turn-In',
    featureTa: 'சரக்கு முனையத் திருப்பம்',
    landmark: 'Container Depot Gate',
    curvature: 18,
    junctionDensity: 36,
    brakingEvents: 30,
    brakingCount: 11,
    staticLimit: 80,
  },
  {
    feature: 'Sriperumbudur Corridor Exit',
    featureTa: 'ஸ்ரீபெரும்புதூர் வழித்தட வெளியேற்றம்',
    landmark: 'Sriperumbudur Approach',
    curvature: 10,
    junctionDensity: 14,
    brakingEvents: 12,
    brakingCount: 4,
    staticLimit: 80,
  },
];

export const CORRIDOR_CENTER = [13.0342, 80.0402];

export const NH48_SEGMENTS = RAW_META.map((meta, index) => {
  const id = `SEG-${String(index + 1).padStart(2, '0')}`;
  const start = CORRIDOR_VERTICES[index];
  const end = CORRIDOR_VERTICES[index + 1];
  const midpoint = [
    Number(((start[0] + end[0]) / 2).toFixed(6)),
    Number(((start[1] + end[1]) / 2).toFixed(6)),
  ];
  return {
    id,
    index,
    order: index + 1,
    chainageStartKm: (index * 0.1).toFixed(1),
    chainageEndKm: ((index + 1) * 0.1).toFixed(1),
    lengthMeters: 100,
    coordinates: [start, end],
    midpoint,
    bearing: computeBearingDeg(start, end),
    ...meta,
  };
});

export const INITIAL_INTERVENTIONS = Object.freeze({
  rumbleStrips: false,
  solarBlinkers: false,
  highGripSurfacing: false,
});
