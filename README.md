# AirNest — GenAI-Powered Urban Air Quality Assistant

> **Live App:** **[https://air-nest-ai.vercel.app](https://air-nest-ai.vercel.app/)**

**AirNest** is an action-first Liquid Glass web companion helping families, commuters, and neighbourhoods handle winter smog and urban/rural air pollution with a guided first-time tour, interactive street-level air maps, DIY indoor fixes, and measurable impact (`PM2.5` avoided, lung exposure saved, `CO₂` reduced, Daily Breath Budget).

---

## Key Features

- **Action-First Hero & Guided Tour:** Single-sentence outdoor action advice paired with an optional `View Full Breakdown` drawer and a zero-dependency first-time visitor tour (restartable via top-right `?`).
- **Home Air Twin & Traffic-Light Statuses:** Room-by-room purifier, window, and door-seal simulator with green/yellow/red indicators and accessible `44px+` toggle switches across mobile and desktop.
- **Street-Level Interactive Mohalla Map & Civic Action:** Clickable, zoomable Leaflet street map displaying city, town, and village air quality alongside an instant Civic Action Letter generator.
- **Floating AI Modal (`gemini-3.5-flash-lite`) & Smart Swaps:** Bottom-right floating AI chat modal (`<=40%` desktop width) supporting `English`, `हिंदी`, and `Hinglish`, paired with profile-filtered Greener Swaps and customizable local pollution helplines.
- **48h Smog Time Machine & Calendar Shield:** Dynamically lazy-loaded timeline and forecast charts with private on-device `.ics` schedule clash checking and a printable Family Safety Brief (`/brief`).

---

## System Architecture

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

## Workflow

1. **Onboarding & Profile Setup:** First-time visitors complete a quick guided tour and set household vulnerability parameters (children, elderly, asthma/COPD, commute type), persisted locally via Zustand and IndexedDB.
2. **Live Environmental Ingestion:** `/api/air` fetches real-time `PM2.5`, weather, and Planetary Boundary Layer Height from Open-Meteo, falling back seamlessly to the Delhi Winter AQI 380 Demo dataset if offline.
3. **Physics & Exposure Calculation:** Client-side engines (`lib/aqiMath.ts`, `lib/impactCalc.ts`) compute US EPA AQI, Thermal Inversion Risk, Daily Breath Budget, and cigarette-equivalent exposure.
4. **Actionable Guidance & Simulation:** Users receive a single-line action verdict, test indoor interventions in the Home Air Twin, check 48-hour safe ventilation windows, and scan `.ics` calendars privately on-device.
5. **AI Consultation & Civic Escalation:** Users query the multilingual Gemini assistant (`English`, `हिंदी`, `Hinglish`) for budget-aware fixes (`₹0` sealing to DIY purifiers) or generate localized Civic Action Letters from the Mohalla Map.

---

## Feasibility, Viability, and Scalability

- **Feasibility:** Built on production-ready, zero-cost data infrastructure (Open-Meteo APIs and OpenStreetMap/Carto tiles requiring no API keys). On-device `.ics` parsing, IndexedDB caching, and a deterministic offline engine ensure full reliability even on low-bandwidth networks or during API outages.
- **Viability:** Eliminates cost barriers for everyday citizens by prioritizing `₹0` behavioural fixes (timed cross-ventilation, damp-towel sealing, wet mopping) and low-cost DIY hardware (`~₹2,500` Corsi-Rosenthal MERV-13 box) over expensive commercial purifiers. Designed for sustainable deployment via serverless hosting with rate-limited AI streaming.
- **Scalability:** Stateless Next.js 14 (`standalone`) architecture deploys effortlessly across Vercel or Docker containers. Because Open-Meteo and Leaflet cover global coordinates, AirNest scales from metro cities to Tier-2/3 towns and rural villages without requiring custom local hardware sensors.

---

## Social Impact

- **Protects High-Risk Groups:** Translates raw AQI numbers into concrete, age- and health-specific survival plans for children, elderly citizens, and asthma/COPD patients—including strict medical escalation boundaries (`108/112`).
- **Democratizes Clean Air:** Bridges the economic gap in air-quality protection by proving how low-cost habits and DIY setups reduce overnight indoor exposure by up to `~72 µg/m³`.
- **Linguistic Accessibility:** Breaks English-only barriers with native support for `English`, `हिंदी`, and `Hinglish`, making complex boundary-layer and mask-fit science easy to act on.
- **Measurable Collective Action:** Quantifies micro-habits in `µg/m³`, cigarette-equivalents, `CO₂ kg`, and `₹` saved, empowering neighbourhoods (100–500 households) and RWAs to drive civic accountability via one-click Civic Action Letters.

---

## Technical Reference

### Tech Stack
- **Framework:** Next.js 14 (App Router, `standalone` output) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS + Custom Liquid Glass CSS (`styles/tokens.css`, `styles/glass.css`)
- **Maps, 3D & Charts:** Leaflet (`MohallaLeafletMap`), React Three Fiber + drei (`SmogField`), Recharts (`HourlyForecastChart`)
- **Animation:** Framer Motion + GSAP ScrollTrigger + Lenis smooth scroll
- **GenAI:** `@google/genai` (`gemini-3.5-flash-lite` primary SSE stream) + optional `@anthropic-ai/sdk` (`claude-sonnet-4-6`) fallback + offline engine
- **State, i18n & Testing:** Zustand + IndexedDB + `next-pwa` + `next-intl` (`en`, `hi`, `hinglish`) + Vitest + Playwright

### Data & Calculation Methodology
- **AQI Breakpoints:** US EPA 2024 Revised `PM2.5` piecewise linear interpolation (`lib/aqiMath.ts`).
- **Cigarette-Equivalent:** `Cigarettes ≈ (PM2.5 µg/m³ ÷ 22) × (Hours ÷ 24)` (Berkeley Earth educational approximation).
- **Daily Breath Budget:** Anchored to the WHO 2021 24-hour `PM2.5` guideline (`15 µg/m³ × 24h = 360 µg·h/m³`), scaled by Personal Vulnerability Score.
- **Thermal Inversion Risk:** Weighted index of Planetary Boundary Layer Height (`<180 m` severe trapping), `10 m` wind speed (`<5 km/h` stagnant), ambient temperature, and nocturnal cooling hours.
- **Indoor Infiltration Model:** `0.72` unmitigated urban infiltration ratio, multiplicative intervention model capped at `82%` combined reduction, `11 m³/day` average adult ventilation volume (`lib/impactCalc.ts`).

### Quick Start & Verification
```bash
# Local Development
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (optional; offline mode works without it)
npm run dev                  # http://localhost:3000

# Docker
GEMINI_API_KEY=your_key docker compose up --build

# Verification
npm run typecheck && npm run lint && npm test && npm run build
```

---

## Team Members

Built by **Team Astra**:
- **Priyanshu**
- **Saksham**
- **Khushi**
- **Ojas**

Deployed on [Vercel](https://air-nest-ai.vercel.app/)
