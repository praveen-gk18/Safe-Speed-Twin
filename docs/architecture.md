# SafeSpeed Twin — Complete System Architecture & Risk Specification

## 1. High-Level Architecture

SafeSpeed Twin operates as a continuous **Sense → Score → Simulate → Alert** digital twin across 100-meter highway micro-segments (`SEG-01` through `SEG-20` on the NH-48 Poonamallee–Sriperumbudur corridor):

```mermaid
flowchart LR
    A["Passive Fleet Telemetry\n(Anonymous Hard-Braking)"] --> B["Risk Scoring Engine\n(src/utils/riskEngine.js)"]
    C["Road Geometry\n(Curvature & Junctions)"] --> B
    D["Live Environment\n(Day/Night, Clear/Rain/Fog)"] --> B
    B --> E["Authority Web Dashboard\n(Leaflet + Dark OSM Map)"]
    E --> F["What-If Intervention Simulator\n(Rumble / Blinkers / High-Grip)"]
    F --> B
    B --> G["Driver Mobile Companion\n(Offline-Cached Segments)"]
    G --> H["Web Speech Voice Alerts\n(English en-IN / Tamil ta-IN)"]
```

## 2. Transparent Micro-Segment Risk Formula

For each 100-meter segment \(i\) under environment \(E = (\text{lighting}, \text{weather})\) and active interventions \(I\):

1. **Base Geometric & Telemetry Risk:**
   $$\text{baseRisk} = (0.35 \times \text{curvature}) + (0.25 \times \text{junctionDensity}) + (0.40 \times \text{brakingEvents})$$
   Inputs are normalized to `[0, 100]` indices representing curve severity, access/junction conflict density, and anonymous fleet hard-braking intensity.

2. **Environmental Penalties:**
   - Weather penalty (`weatherPenalty`): `Clear = 0`, `Heavy Rain = 22`, `Fog = 28`
   - Lighting penalty (`lightingPenalty`): `Day = 0`, `Night = 18`
   - Raw risk: `rawRisk = baseRisk + weatherPenalty + lightingPenalty`

3. **What-If Intervention Reductions:**
   - **Add Rumble Strips:** reduces `rawRisk` by `15%` across all conditions (`rawRisk * 0.15`)
   - **Install Solar Blinkers / Reflective Signage:** reduces active `lightingPenalty` (Night) and fog `weatherPenalty` (Fog) by `25%`
   - **High-Grip Surfacing:** reduces wet-road `weatherPenalty` (Heavy Rain) by `30%`

4. **Clamping & Dynamic Speed Tier Mapping:**
   $$\text{riskScore} = \operatorname{round}(\max(0, \min(100, \text{rawRisk} - \text{totalReduction})))$$

   | Risk Score Range | Tier | Map Color | Recommended Safe Speed |
   | :--- | :--- | :--- | :--- |
   | `0 – 30` | Safe | `#10B981` (Emerald Green) | `70 km/h` |
   | `31 – 60` | Caution | `#F59E0B` (Amber) | `50 km/h` |
   | `61 – 100` | High Danger | `#EF4444` (Crimson Red) | `35 km/h` |

## 3. Bilingual Driver Voice Alert Logic

Using the browser-native `window.speechSynthesis` API (`src/utils/voiceAlert.js`), alerts fire **once per segment entry** (canceling any prior utterance to avoid overlap):

- **English (`en-IN`):**
  - *Red Zone:* `"Caution. High-risk curve ahead. Recommended safe speed: 35 kilometers per hour."`
  - *Amber Zone:* `"Advisory. Reduce speed to 50 kilometers per hour."`
- **Tamil (`ta-IN`, auto-fallback to `en-IN` if voice pack missing):**
  - *Red Zone:* `"கவனம். முன்னால் ஆபத்தான வளைவு உள்ளது. பாதுகாப்பான வேகம் மணிக்கு 35 கிலோமீட்டர்."`
  - *Amber Zone:* `"கவனம். வேகத்தை மணிக்கு 50 கிலோமீட்டராக குறைக்கவும்."`

## 4. Production Deployment Roadmap (Beyond PoC)

| Stage | Current PoC (Hackathon Build) | Pilot Deployment Target |
| :--- | :--- | :--- |
| **Road Geometry** | Pre-computed 20 × 100m real NH-48 OSM/OSRM segments | Statewide NHAI / State Highway corridor GeoJSON sync |
| **Telemetry** | Simulated anonymous hard-braking counts | Edge-aggregated smartphone accelerometer events (no PII/video) |
| **Weather/Lighting** | Manual interactive command pills | IMD / OpenWeather API + astronomical twilight calculation |
| **Map Rendering** | Keyless OpenStreetMap tiles (CSS dark mode) | Cached vector tiles + offline MBTiles bundle in mobile app |
| **Enforcement Support** | Interactive What-If dashboard | Authority PDF/CSV work-order exports ranked by ROI |
