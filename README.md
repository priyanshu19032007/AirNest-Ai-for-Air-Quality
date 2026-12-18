# AirNest — GenAI-Powered Urban Air Quality Assistant

> **Live App:** **[https://air-nest-ai.vercel.app](https://air-nest-ai.vercel.app/)**

**AirNest** is an action-first Liquid Glass web companion helping families, commuters, and neighbourhoods handle winter smog and urban/rural air pollution with a guided first-time tour, progressive disclosure UX, interactive street-level air maps, DIY indoor fixes, and measurable impact (`PM2.5` avoided, lung exposure saved, `CO₂` reduced, Daily Breath Budget).

---

## Live Capabilities

- **Action-First Hero & Guided Tour:** Single-sentence outdoor action advice paired with an optional `View Full Breakdown` drawer and a zero-dependency first-time visitor tour (restartable via top-right `?`).
- **Home Air Twin & Traffic-Light Statuses:** Room-by-room purifier/window/seal simulator with green/yellow/red room indicators and large `44px+` toggle switches across mobile & desktop.
- **Street-Level Interactive Mohalla Map & Civic Action:** Clickable, zoomable Leaflet street map showing city, town, and village air quality plus an instant Civic Action Letter generator.
- **Floating AI Modal (`gemini-3.5-flash-lite`) & Smart Swaps:** Bottom-right floating AI chat modal (`<=40%` desktop width) in `English`, `हिंदी`, and `Hinglish`, paired with profile-filtered top-2 Greener Swaps and customizable local pollution helplines.
- **48h Smog Time Machine & Calendar Shield:** Dynamically lazy-loaded timeline & forecast charts plus private on-device `.ics` schedule checking and printable Family Safety Brief (`/brief`).

---

## Architecture Diagram

```mermaid
flowchart LR
  User["Browser / Mobile PWA\n(Next.js 14 App Router + Lenis + GSAP + R3F + Leaflet)"]
  Stores["Zustand Persisted Stores\nuseProfile • useAir • useBudget • useLogs + IndexedDB"]
  AirRoute["GET /api/air\n(Open-Meteo Proxy + Nearby Mesh + Zod)"]
  AiRoute["POST /api/assistant\n(Rate-Limited SSE Stream + Zod)"]
  OpenMeteo["Open-Meteo Air Quality, Weather\n& Geocoding APIs (Free, No Key)"]
  Gemini["Google Gemini GenAI\n(gemini-3.5-flash-lite, Server-Only Key)"]

  User <--> Stores
  User --> AirRoute --> OpenMeteo
  User --> AiRoute --> Gemini
  AirRoute -. "Offline / Outage Fallback" .-> Demo["Delhi Winter AQI 380 Demo Dataset"]
  AiRoute -. "Instant Greeting / Missing Key Fallback" .-> ContextFallback["Contextual Offline Smart Engine"]
```

---

## Tech Stack

- **Framework:** Next.js 14 (App Router, `standalone` output) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS + Custom Liquid Glass CSS (`styles/tokens.css`, `styles/glass.css`, SVG refraction filters, accessible dark/light theme contrast)
- **Interactive Maps & 3D:** Leaflet (`MohallaLeafletMap`), React Three Fiber + drei (`SmogField`), Recharts (`HourlyForecastChart`)
- **Animation & Scroll:** Framer Motion + GSAP ScrollTrigger + Lenis smooth scroll
- **GenAI Integration:** `@google/genai` (`gemini-3.5-flash-lite` primary via Interactions API SSE stream) + optional `@anthropic-ai/sdk` (`claude-sonnet-4-6`) fallback + deterministic offline action-card fallback
- **Air & Weather Data:** Open-Meteo Air Quality, Weather & Geocoding APIs + OpenStreetMap/Carto street tiles + Delhi Winter AQI 380 Demo mode
- **State, i18n & Testing:** Zustand + IndexedDB cache + `next-pwa` + `next-intl` (`en`, `hi`, `hinglish`) + Vitest + Playwright

---

## Run Locally or via Docker

### Option A: Node.js (`npm run dev`)

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure API key (optional — offline engine works without it):**

   ```bash
   cp .env.example .env.local
   # Add GEMINI_API_KEY=your_google_ai_studio_key inside .env.local (never commit .env.local)
   ```

3. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

### Local language speech (optional)

Start the speech service in another terminal with
`.\.venv\Scripts\python.exe -m uvicorn tts:app --host 0.0.0.0 --port 8000`. Local development
uses browser speech when `NEXT_PUBLIC_TTS_API_URL` is unset. To use the local speech service, set
`NEXT_PUBLIC_TTS_API_URL=http://localhost:8000/tts` in `.env.local`. For a deployed site, set it
to a public, reachable speech-service endpoint; a visitor's computer cannot use your local TTS
server.

### Option B: Docker (`docker compose`)

```bash
GEMINI_API_KEY=your_key docker compose up --build
```

### Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test
```

---

## Data Sources & Calculation Methodology

- **US EPA 2024 Revised PM2.5 AQI Breakpoints:** Piecewise linear interpolation across EPA breakpoints (`0.0–9.0 µg/m³` Good through `>225.5 µg/m³` Hazardous) in `lib/aqiMath.ts`.
- **Cigarette-Equivalent Approximation:** `Cigarettes ≈ (PM2.5 µg/m³ ÷ 22) × (Hours ÷ 24)` per the **Berkeley Earth** air pollution equivalence rule of thumb (explicitly labeled as an educational approximation).
- **Daily Breath Budget:** Anchored to the **WHO 2021 24-hour PM2.5 guideline** (`15 µg/m³ × 24h = 360 µg·h/m³`), scaled by the household's Personal Vulnerability Score.
- **Thermal Inversion Risk:** Weighted index of Open-Meteo Planetary Boundary Layer Height (`<180 m` severe trapping), `10 m` wind speed (`<5 km/h` stagnant), ambient temperature, and nocturnal cooling hours.
- **Indoor Infiltration & Simulator Math:** Documented in `lib/impactCalc.ts` and surfaced live in the app's **"How we calculate"** modal (`0.72` unmitigated urban infiltration ratio, multiplicative intervention model capped at `82%` combined reduction, `11 m³/day` average adult ventilation volume).

---

## System Prompt & Sample AI Conversations

The system prompt (`AIRNEST_BASE_SYSTEM_PROMPT` & `buildAssistantSystemPrompt`) lives in [`lib/prompts.ts`](./lib/prompts.ts).

1. **School Commute Safety for 5-Year-Old (EN):** Advises against cycling at AQI 380 due to 2–3× minute ventilation during pedaling and shallow 130 m inversion; recommends enclosed transit + child KF94/N95 (`~185 µg/m³` lower commute dose, `~0.9 kg CO₂` saved via shared ride).
2. **Ultra-Low-Cost Bedroom Setup (EN):** Prioritizes `₹0` damp-towel door sealing, wet mopping, and eliminating coils before suggesting a `~₹2,500` DIY Corsi-Rosenthal MERV-13 box (`~72 µg/m³` overnight drop, `~1.1 cig-eq` avoided/night).
3. **Mask Selection & Fit Advice (Hinglish):** Explains why cloth/surgical masks fail against `0.3 µm` PM2.5 and walks through snug unvalved N95/FFP2 seal checks (`~145 µg/m³` commute reduction).
4. **Window Ventilation Timing (Hindi):** Identifies afternoon thermal lift (`1:30–3:00 PM`) for 20-minute cross-ventilation while sealing morning/evening inversion hours.
5. **Symptom Escalation & Medical Boundary (EN):** Immediately directs users reporting chest tightness or COPD breathlessness to contact a doctor or emergency services (`108/112`) with a clear non-medical-device disclaimer.

---

## Pitch Summary

- **Problem:** Raw AQI numbers create anxiety without actionable, budget-aware timing—especially during winter thermal inversions affecting children, elderly, and asthma patients.
- **Solution:** AirNest transforms live boundary-layer physics + household vulnerability into an interactive Liquid Glass survival plan (Interactive Mohalla Map, 48h Smog Time Machine, Indoor Air Lab, Breath Budget ring, and multilingual Gemini AI).
- **Impact:** Quantifies every micro-habit in `µg/m³`, cigarette-equivalents, `CO₂ kg`, and `₹` saved—and shows how 100–500 households clearing their habits visibly clears the neighborhood skyline.

---

Built by **Team Astra** • Deployed on [Vercel](https://air-nest-ai.vercel.app/)
