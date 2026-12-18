<div align="center">

# 🌿 $\color{#2E7D32}{\text{AirNest — Urban Air Quality Assistant}}$

**Actionable daily guidance to protect families and communities from smog and air pollution.**

[![Live App](https://img.shields.io/badge/Live_App-Visit_AirNest-2E7D32?style=for-the-badge&logo=vercel&logoColor=white)](https://air-nest-ai.vercel.app/)
[![Powered by Gemini](https://img.shields.io/badge/AI-Gemini_3.5_Flash_Lite-0288D1?style=for-the-badge&logo=google&logoColor=white)](#)
[![Open-Meteo](https://img.shields.io/badge/Data-Open--Meteo_Free_API-00897B?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/Languages-English_%7C_Hindi_%7C_Hinglish-F57C00?style=for-the-badge)](#)

</div>

---

> [!TIP]
> **Overview**
> AirNest turns confusing AQI numbers into **clear, everyday actions**. It helps families, commuters, and neighbourhoods monitor local air quality, improve indoor air on a budget, and track their daily lung safety.

<br>

## ✨ $\color{#2E7D32}{\text{Key Features}}$

- $\color{#0288D1}{\textbf{Action-First Advice and Guided Tour:}}$ Displays one clear outdoor safety tip right on the home screen, supported by a step-by-step tour for first-time users.
- $\color{#00897B}{\textbf{Home Air Twin:}}$ A room-by-room simulator showing how closing windows, sealing doors, or running a purifier lowers indoor pollution, with simple Green, Yellow, and Red indicators.
- $\color{#E65100}{\textbf{Interactive Mohalla Map:}}$ A clickable street-level air quality map for cities, towns, and villages, paired with a one-click **Civic Action Letter** generator.
- $\color{#6A1B9A}{\textbf{Multilingual AI Assistant:}}$ A floating chat (`gemini-3.5-flash-lite`) supporting **English, हिंदी, and Hinglish** for budget-aware fixes and greener daily swaps.
- $\color{#2E7D32}{\textbf{48h Smog Time Machine and Calendar Shield:}}$ Shows the safest hours to ventilate homes or step outside, and privately checks `.ics` calendars on-device for outdoor clashes.

<br>

## 🏗️ $\color{#2E7D32}{\text{System Architecture}}$

```mermaid
flowchart TB
  subgraph Client["Frontend & On-Device Layer"]
    UI["Next.js 14 App Router / Mobile PWA\n(Leaflet Map • R3F 3D • Recharts • Liquid Glass UI)"]
    Store["Local Persistence\n(Zustand Stores + IndexedDB + On-Device .ics Parser)"]
    Math["Client Physics & Health Engine\n(US EPA AQI • Breath Budget • Thermal Inversion)"]
  end

  subgraph Server["Next.js API & Edge Layer"]
    AirAPI["GET /api/air\n(Validation via Zod + Nearby Mesh)"]
    AiAPI["POST /api/assistant\n(Rate-Limited SSE Stream + Zod)"]
  end

  subgraph External["Live Services & Offline Fallbacks"]
    OpenMeteo["Open-Meteo APIs\n(Air Quality, Weather & Geocoding — Free)"]
    Gemini["Google Gemini GenAI\n(gemini-3.5-flash-lite)"]
    Demo["Offline Fallback\n(Delhi Winter AQI 380 Dataset)"]
    OfflineAI["Offline Smart Engine\n(Deterministic Action Cards)"]
  end

  UI <--> Store
  UI <--> Math
  UI --> AirAPI --> OpenMeteo
  UI --> AiAPI --> Gemini
  AirAPI -. "Network / Outage Fallback" .-> Demo
  AiAPI -. "Instant / No-Key Fallback" .-> OfflineAI

  style Client fill:#F1F8E9,stroke:#2E7D32,stroke-width:2px,color:#1B5E20
  style Server fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#0D47A1
  style External fill:#E0F2F1,stroke:#00796B,stroke-width:2px,color:#004D40
  style UI fill:#FFFFFF,stroke:#2E7D32,color:#1B5E20
  style Store fill:#FFFFFF,stroke:#558B2F,color:#33691E
  style Math fill:#FFFFFF,stroke:#558B2F,color:#33691E
  style AirAPI fill:#FFFFFF,stroke:#1565C0,color:#0D47A1
  style AiAPI fill:#FFFFFF,stroke:#1565C0,color:#0D47A1
  style OpenMeteo fill:#FFFFFF,stroke:#00796B,color:#004D40
  style Gemini fill:#FFFFFF,stroke:#6A1B9A,color:#4A148C
  style Demo fill:#FFF3E0,stroke:#E65100,color:#BF360C
  style OfflineAI fill:#FFF3E0,stroke:#E65100,color:#BF360C
```

<br>

## 🔄 $\color{#2E7D32}{\text{Workflow}}$

```mermaid
flowchart LR
  S1["1. Quick Setup\n(City & Family Profile)"] --> S2["2. Live Air Fetch\n(Open-Meteo / Offline)"]
  S2 --> S3["3. Health Math\n(AQI & Breath Budget)"]
  S3 --> S4["4. Action Plan\n(Home Twin & 48h Map)"]
  S4 --> S5["5. AI & Civic Action\n(DIY Fixes & Letters)"]

  style S1 fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#1B5E20
  style S2 fill:#E0F2F1,stroke:#00796B,stroke-width:2px,color:#004D40
  style S3 fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#0D47A1
  style S4 fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px,color:#4A148C
  style S5 fill:#FFF3E0,stroke:#E65100,stroke-width:2px,color:#BF360C
```

1. $\color{#2E7D32}{\textbf{Quick Setup:}}$ Users pick their city and household profile (children, elderly, asthma, commute style)—saved privately on their device.
2. $\color{#00796B}{\textbf{Live Air Ingestion:}}$ The app fetches real-time `PM2.5`, wind, and weather data from Open-Meteo, switching smoothly to offline demo mode if disconnected.
3. $\color{#0288D1}{\textbf{Health and Exposure Math:}}$ Automatically computes **US EPA AQI**, **Daily Breath Budget**, and **Thermal Inversion Risk**.
4. $\color{#6A1B9A}{\textbf{Daily Action Plan:}}$ Users get one clear safety verdict, test indoor fixes in the Home Air Twin, and check safe window-opening hours.
5. $\color{#E65100}{\textbf{AI and Civic Action:}}$ Users ask the AI for low-cost fixes (`₹0` sealing to DIY purifiers) or generate a local civic complaint letter.

<br>

## 📈 $\color{#2E7D32}{\text{Feasibility, Viability, and Scalability}}$

| Pillar | Implementation |
| :--- | :--- |
| $\color{#2E7D32}{\textbf{Feasibility}}$ | Built on **100% free, no-key** Open-Meteo and OpenStreetMap APIs. IndexedDB caching and an offline smart engine keep it reliable on slow networks. |
| $\color{#0288D1}{\textbf{Viability}}$ | Designed for real-world budgets—prioritizes **`₹0` habits** (timed ventilation, wet mopping, damp-towel sealing) and **`~₹2,500` DIY purifiers** over expensive hardware. |
| $\color{#6A1B9A}{\textbf{Scalability}}$ | Stateless Next.js 14 (`standalone`) architecture deploys seamlessly on Vercel or Docker. Scales across metros, Tier-2/3 towns, and villages without custom local sensors. |

<br>

## 🌍 $\color{#2E7D32}{\text{Social Impact}}$

> [!IMPORTANT]
> **Environmental & Community Impact**
> - $\color{#2E7D32}{\textbf{Protects Vulnerable Groups:}}$ Tailored safety plans for children, seniors, and asthma/COPD patients, with strict emergency medical boundaries (`108/112`).
> - $\color{#0288D1}{\textbf{Affordable Clean Air:}}$ Proves how simple home habits and DIY filters can cut overnight indoor exposure by up to **`~72 µg/m³`**.
> - $\color{#E65100}{\textbf{Zero Language Barrier:}}$ Native support for **English, हिंदी, and Hinglish** ensures accessibility across diverse households.
> - $\color{#6A1B9A}{\textbf{Collective Action:}}$ Tracks `PM2.5` avoided and `CO₂` saved, empowering neighbourhoods and RWAs to drive local environmental accountability.

<br>

## ⚙️ $\color{#2E7D32}{\text{Technical Reference}}$

> [!NOTE]
> **Core Stack & Standards**
> - **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Liquid Glass UI, Framer Motion, GSAP
> - **Maps & Visuals:** Leaflet (`MohallaLeafletMap`), React Three Fiber, Recharts
> - **AI & State:** `@google/genai` (`gemini-3.5-flash-lite`), Zustand, IndexedDB, `next-pwa`, `next-intl`
> - **Health Math:** US EPA 2024 `PM2.5` AQI breakpoints, WHO 2021 Daily Breath Budget (`15 µg/m³`), Berkeley Earth cigarette-equivalent scale

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure API key (Optional — offline engine works without it)
cp .env.example .env.local

# 3. Start development server
npm run dev
```

<br>

## 👥 $\color{#2E7D32}{\text{Team Astra}}$

| Member | Team |
| :--- | :--- |
| **Priyanshu** | Team Astra |
| **Saksham** | Team Astra |
| **Khushi** | Team Astra |
| **Ojas** | Team Astra |

---

<div align="center">
  <sub>Deployed live on <a href="https://air-nest-ai.vercel.app/">Vercel</a> • AirNest by Team Astra 🍃</sub>
</div>
