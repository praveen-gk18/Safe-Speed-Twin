# SafeSpeed Twin — Dynamic Highway Risk & Bilingual Safe-Speed Digital Twin

> **Hackathon:** IIT Madras CoERS Road Safety Hackathon 2027  
> **Theme 01:** Safer Speeds on Rural Roads and Highways  
> **Demo Corridor:** NH-48 (Poonamallee – Palanjur – Sriperumbudur, Chennai) — **20 × 100m Micro-Segments**  
> **Data Notice:** *PoC Mode: Simulated Fleet Telemetry (no paid APIs, no PII, zero roadside gantry CAPEX)*

---

## 1. Theme and Problem
* **Theme:** Safer Speeds on Rural Roads and Highways.
* **Problem Statement:** Indian highways and rural roads rely on **static speed limit signs** that ignore real-time driving hazards. A stretch safe at 70–80 km/h on a dry afternoon becomes high-risk at night, in heavy rain, or during monsoon waterlogging and fog. Because physical enforcement cameras and dynamic LED gantries cost lakhs per installation, widespread rural deployment is economically infeasible—leaving drivers to enter dangerous micro-segments blind. Over-speeding crashes contribute to roughly **70% of fatalities** on rural and highway corridors.

---

## 2. Solution Overview
**SafeSpeed Twin** is a lightweight, software-first **dynamic digital twin** that divides a real highway corridor (demo: **NH-48 Poonamallee–Sriperumbudur, Chennai**) into **100-meter micro-segments**. It continuously computes a transparent Risk Score (`0–100`) and Recommended Safe Speed (`70 / 50 / 35 km/h`) per segment using road curvature, junction density, weather/lighting conditions, and anonymous fleet hard-braking telemetry.

It serves **two users simultaneously** in a side-by-side command interface:
1. **Drivers (Simulated Mobile App):** Displays an offline-ready glanceable speed sign, pulsing hazard banner, and **Tamil (`ta-IN`) & English (`en-IN`) Web Speech API voice alerts** before entering caution or high-risk segments—while passively logging anonymous hard-braking events in the background.
2. **Police / Highway Authorities (Web Dashboard):** Visualizes live risk hotspots across dark-styled OpenStreetMap tiles and provides a **"What-If" intervention simulator** to evaluate **Rumble Strips**, **Solar Blinkers / Reflective Signage**, and **High-Grip Surfacing** before spending public funds.

---

## 3. How It Works (Architecture & Risk Scoring Logic)

SafeSpeed Twin runs a real-time **Sense → Score → Simulate → Alert** loop:

1. **Corridor Micro-Segmentation (`src/data/nh48Segments.js`):** 20 connected 100m segments (`SEG-01` to `SEG-20`) derived from real NH-48 centerline coordinates around `[13.0342, 80.0402]`.
2. **Dynamic Risk Scoring (`src/utils/riskEngine.js`):**
   ```text
   baseRisk        = (curvature * 0.35) + (junctionDensity * 0.25) + (brakingEvents * 0.40)
   weatherPenalty  = Clear: 0 | Heavy Rain: 22 | Fog: 28
   lightingPenalty = Day: 0   | Night: 18
   rawRisk         = baseRisk + weatherPenalty + lightingPenalty
   ```
3. **"What-If" Intervention Math (Live Recalculation):**
   * **Add Rumble Strips:** reduces `rawRisk` by `15%` across all conditions.
   * **Install Solar Blinkers / Reflective Signage:** reduces active `lightingPenalty` (Night) and fog `weatherPenalty` (Fog) by `25%`.
   * **High-Grip Surfacing:** reduces wet-road `weatherPenalty` (Heavy Rain) by `30%`.
4. **Tier & Dynamic Speed Mapping:**
   * **0–30 (`Safe`, `#10B981`):** `70 km/h`
   * **31–60 (`Caution`, `#F59E0B`):** `50 km/h`
   * **61–100 (`High Danger`, `#EF4444`):** `35 km/h` (pulsing halo + active alert)
5. **Bilingual Voice Alerts (`src/utils/voiceAlert.js`):** Uses browser-native `window.speechSynthesis` (cancels previous utterances to prevent overlap, with automatic English fallback if a Tamil voice pack is unavailable on the device).

See **[docs/architecture.md](docs/architecture.md)** for the full Mermaid dataflow diagram, mathematical formulation, and pilot deployment roadmap.

---

## 4. Setup and Run

### Run the Interactive Web Application (React + Vite + Leaflet)
```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Lint and build for production
npm run lint && npm run build
```

### Run the Reproducible Risk Simulation & Export Logs (Node.js)
```bash
node simulation_and_logs/simulate_corridor_test.mjs
```
This runs the exact `src/utils/riskEngine.js` scoring model across 8 environment/intervention scenarios and outputs:
* `simulation_and_logs/sample_corridor_telemetry.csv` (160 segment-scenario telemetry records)
* `simulation_and_logs/nh48_corridor_dataset.json` (GeoJSON export of the 20 NH-48 segments)

### One-Click Deployment (Vercel)
The repository includes `vercel.json` pre-configured for Vite SPA builds (`dist/`). Import the repo into Vercel or run:
```bash
npx vercel --prod
```

---

## 5. Data, Tech Stack & Indicative Cost Comparison

### Zero-Cost Software Stack (PoC)
| Layer | Technology | API Key / License |
| :--- | :--- | :--- |
| Frontend | React 19 + Vite 8 + Tailwind CSS v4 + `lucide-react` | Open Source (MIT) |
| Mapping | Leaflet (`react-leaflet` v5) + OpenStreetMap tiles (`.dark-tiles` CSS filter) | Keyless (OSM attribution) |
| Voice Alerts | Native Web Speech API (`en-IN` / `ta-IN` with fallback) | Built into browser (₹0) |
| Corridor Data | Real NH-48 geometry + simulated PoC telemetry | Local pre-computed dataset |

### Indicative Cost vs. Physical Infrastructure (INR)
See full breakdown in **[docs/cost_and_intervention_bom.csv](docs/cost_and_intervention_bom.csv)**:

| Item | Specification | Est. Cost (INR) |
| :--- | :--- | :--- |
| SafeSpeed Twin Software & Hosting | Web Dashboard + Offline-ready Driver App (free tier) | **₹0** (Open Source) |
| Traditional Dynamic LED Gantry *(Baseline)* | Overhead truss + LED matrix + power backup (per site) | ₹15,00,000 – ₹35,00,000 |
| Rumble Strips *(What-If Fix)* | Thermoplastic transverse bars (per 100m) | ₹25,000 – ₹45,000 |
| Solar Blinkers & Reflective Signage *(What-If Fix)* | IP65 amber studs + chevrons (per 100m) | ₹35,000 – ₹65,000 |
| High-Grip Surfacing *(What-If Fix)* | Anti-skid micro-surfacing course (per 100m) | ₹1,20,000 – ₹2,20,000 |

---

## 6. Results, Current Stage & Limitations
* **Current Stage:** Working interactive **PoC web application** (Authority Dashboard + Simulated Driver Mobile App) plus reproducible CLI scenario simulation. *No field-tested crash reduction claims are made prior to real pilot trials.*
* **Simulated Corridor Validation (from `node simulation_and_logs/simulate_corridor_test.mjs`):**

| Scenario | Red (`≥61`) | Amber (`31–60`) | Green (`≤30`) | Avg Safe Speed | Avg Risk | Risk Reduction |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `Day_Clear_Baseline` | 2 | 7 | 11 | 60 km/h | 30.6 | 0% |
| `Day_Clear_RumbleOnRed` | **0** | 9 | 11 | 61 km/h | 29.6 | **−3.3%** |
| `Night_Clear_Baseline` | 4 | 10 | 6 | 53 km/h | 48.6 | 0% |
| `Day_HeavyRain_Baseline` | 5 | 15 | 0 | 46 km/h | 52.6 | 0% |
| `Night_HeavyRain_Baseline` | 13 | 7 | 0 | 40 km/h | 70.0 | 0% |
| `Night_HeavyRain_AllFixes` | **3** | 17 | 0 | **48 km/h** | **48.8** | **−30.2%** |
| `Night_Fog_Baseline` | 13 | 7 | 0 | 40 km/h | 75.2 | 0% |
| `Night_Fog_AllFixes` | **5** | 15 | 0 | **46 km/h** | **53.6** | **−28.6%** |

* **Planned Field Validation Metrics:** False-alert rate per km; 85th-percentile approach speed reduction before/after voice alerts; correlation between passive smartphone braking spikes and police blackspot FIR logs.
* **Limitations:** Fleet telemetry is currently simulated; device-side Tamil TTS quality depends on OS voice packs (English fallback included); relies on voluntary driver compliance alongside physical road engineering interventions.

---

## 7. Repository Structure

```text
Safe-Speed-Twin/
├── README.md                                  # Reviewer guide (this file)
├── index.html                                 # Entry HTML, fonts, inline SVG favicon
├── package.json                               # Dependencies & scripts
├── vite.config.js                             # Vite + React + Tailwind v4 config
├── vercel.json                                # Vercel SPA deployment config
├── docs/
│   ├── architecture.md                        # System diagram, formula spec & pilot roadmap
│   └── cost_and_intervention_bom.csv          # Indicative INR cost & BOM comparison
├── simulation_and_logs/
│   ├── simulate_corridor_test.mjs             # Reproducible CLI simulation script
│   ├── sample_corridor_telemetry.csv          # Generated 160-row scenario log CSV
│   └── nh48_corridor_dataset.json             # GeoJSON export of 20 NH-48 micro-segments
└── src/
    ├── main.jsx                               # React root + Leaflet CSS import
    ├── index.css                              # Command Center theme, .dark-tiles, animations
    ├── App.jsx                                # Shared state, env toggles & 60fps sim loop
    ├── data/nh48Segments.js                   # 20 connected 100m NH-48 segments
    ├── utils/riskEngine.js                    # Risk scoring & What-If math
    ├── utils/voiceAlert.js                    # English (en-IN) & Tamil (ta-IN) TTS wrapper
    └── components/
        ├── AuthorityMap.jsx                   # Leaflet map, KPIs & What-If inspector
        └── DriverPhoneApp.jsx                 # Smartphone mockup, speed sign & voice controls
```

---

## 8. Demo, Pitch & Team
* **Live Deployment:** https://safe-speed-twin.vercel.app
* **Demo Video (≤ 2 Mins):** *(Add Google Drive / YouTube demo link)*
* **Pitch Deck:** *(Add slides link)*
* **Team:** **Praveen GK** — *Full-Stack, Geospatial Digital Twin & Simulation Lead* (`https://github.com/praveen-gk18`)
