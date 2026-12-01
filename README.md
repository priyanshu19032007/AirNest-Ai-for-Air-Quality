# AirNest — GenAI-Powered Urban Air Quality Assistant

> **Liquid Glass Premium** web companion helping families and communities survive severe winter smog and urban air pollution with personalised routines, DIY indoor fixes, and measurable impact in numbers (`PM2.5 avoided`, `cigarettes-equivalent`, `CO₂ saved`, `Breath Budget`).

---

## Screenshots (Placeholders)

| Desktop Hero (Hazardous AQI 380) | Indoor Air Lab & CR-Box Guide |
| --- | --- |
| `![Hero Screenshot](./docs/screenshots/hero-aqi-380.png)` | `![Indoor Air Lab](./docs/screenshots/indoor-lab.png)` |

| 48h Smog Time Machine & Routine | Impact Simulator & Colony Skyline |
| --- | --- |
| `![Routine Time Machine](./docs/screenshots/routine-timeline.png)` | `![Impact Simulator](./docs/screenshots/impact-simulator.png)` |

---

## Architecture Diagram

```mermaid
flowchart LR
  User["Browser / Mobile PWA\n(Next.js 14 App Router + Lenis + GSAP + R3F)"]
  Stores["Zustand Persisted Stores\nuseProfile • useAir • useBudget + IndexedDB"]
  AirRoute["GET /api/air\n(15-min SWR Cache + Zod)"]
  AiRoute["POST /api/assistant\n(Rate-Limited SSE Stream + Zod)"]
  OpenMeteo["Open-Meteo Air Quality & Weather\n+ Geocoding APIs (Free, No Key)"]
  Claude["Anthropic Claude API\n(claude-sonnet-4-6, Server-Only Key)"]

  User <--> Stores
  User --> AirRoute --> OpenMeteo
  User --> AiRoute --> Claude
  AirRoute -. "Offline / Outage Fallback" .-> Demo["Delhi Winter AQI 380 Demo Dataset"]
  AiRoute -. "Missing Key Fallback" .-> ContextFallback["Deterministic Grounded Action Cards"]
```

---

## Tech Stack

- **Framework:** Next.js 14 (App Router) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS + Custom Liquid Glass CSS (`styles/tokens.css`, `styles/glass.css`, SVG `feTurbulence` + `feDisplacementMap` refraction, cursor specular highlight)
- **Animation & Scroll:** Framer Motion + GSAP ScrollTrigger + Lenis smooth scroll
- **3D Visuals:** React Three Fiber + drei (lazy-loaded `SmogField` driven by real PM2.5 + wind + scroll clearing)
- **Charts:** Recharts with custom Liquid Glass tooltips + screen-reader summaries
- **AI:** Anthropic Claude API (`claude-sonnet-4-6`) via `/api/assistant` (server-only key, SSE streaming, Zod-validated structured JSON action cards)
- **Air & Weather Data:** Open-Meteo Air Quality + Weather + Geocoding APIs (no key required) + Demo Delhi Winter AQI 380 dataset
- **State & Offline:** Zustand (persisted) + IndexedDB snapshot cache + `next-pwa`
- **i18n:** `next-intl` (English, हिंदी, Hinglish instant toggle)
- **Testing & Quality:** Vitest + Playwright + ESLint + Prettier

---

## Quick Setup & Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   # Add ANTHROPIC_API_KEY=sk-ant-... inside .env.local (optional — app includes offline fallback & Demo AQI 380 mode)
   ```

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verify typecheck, unit tests, production build, and smoke tests:**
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

## System Prompt & 5 Sample AI Conversations

The exact system prompt (`AIRNEST_BASE_SYSTEM_PROMPT` & `buildAssistantSystemPrompt`) lives in [`lib/prompts.ts`](./lib/prompts.ts).

1. **School Commute Safety for 5-Year-Old (EN):** Advises against cycling at AQI 380 due to 2–3× minute ventilation during pedaling and shallow 130 m inversion; recommends enclosed transit + child KF94/N95 (`~185 µg/m³` lower commute dose, `~0.9 kg CO₂` saved via shared ride).
2. **Ultra-Low-Cost Bedroom Setup (EN):** Prioritizes `₹0` damp-towel door sealing, wet mopping, and eliminating coils before suggesting a `~₹2,500` DIY Corsi-Rosenthal MERV-13 box (`~72 µg/m³` overnight drop, `~1.1 cig-eq` avoided/night).
3. **Mask Selection & Fit Advice (Hinglish):** Explains why cloth/surgical masks fail against `0.3 µm` PM2.5 and walks through snug unvalved N95/FFP2 seal checks (`~145 µg/m³` commute reduction).
4. **Window Ventilation Timing (Hindi):** Identifies afternoon thermal lift (`1:30–3:00 PM`) for 20-minute cross-ventilation while sealing morning/evening inversion hours.
5. **Symptom Escalation & Medical Boundary (EN):** Immediately directs users reporting chest tightness or COPD breathlessness to contact a doctor or emergency services (`108/112`) with a clear non-medical-device disclaimer.

---

## Pitch Summary (Problem → Solution → Impact → Future Scope)

- **Problem:** Raw AQI numbers create anxiety without actionable, budget-aware timing—especially during winter thermal inversions affecting children, elderly, and asthma patients.
- **Solution:** AirNest transforms live boundary-layer physics + household vulnerability into an interactive Liquid Glass survival plan (48h Smog Time Machine, Interactive Indoor Air Lab, Breath Budget ring, and multilingual Claude AI).
- **Impact:** Quantifies every micro-habit in `µg/m³`, cigarette-equivalents, `CO₂ kg`, and `₹` saved—and shows how 100–500 households clearing their habits visibly clears the neighborhood skyline.
- **Future Scope:** Matter/MQTT indoor PM sensor pairing, RWA bulk MERV-13 filter procurement, and automated school-group morning WhatsApp briefings.
