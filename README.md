<div align="center">

# 🌿 AirNest — Urban Air Quality Assistant

**Actionable daily guidance to protect families and communities from smog and air pollution.**

[![Live App](https://img.shields.io/badge/Live_App-Visit_AirNest-2E7D32?style=for-the-badge&logo=vercel&logoColor=white)](https://air-nest-ai.vercel.app/)
[![Powered by Gemini](https://img.shields.io/badge/AI-Gemini_3.5_Flash_Lite-0288D1?style=for-the-badge&logo=google&logoColor=white)](#)
[![Open-Meteo](https://img.shields.io/badge/Data-Open--Meteo_Free_API-00897B?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/Languages-English_%7C_Hindi_%7C_Hinglish-F57C00?style=for-the-badge)](#)

</div>

---

> [!TIP]
> **Overview**
> AirNest turns raw AQI numbers into **clear, everyday actions**. It helps families, commuters, and neighbourhoods monitor local air quality, improve indoor air on a budget, and track their daily lung safety.

<br>

## ✨ Key Features

- **Action-First Advice & Guided Tour:** Displays a single, clear outdoor safety recommendation on the home screen, supported by a step-by-step tour for first-time users.
- **Home Air Twin:** A room-by-room simulator demonstrating how closing windows, sealing doors, or running a purifier reduces indoor pollution, using clear Green, Yellow, and Red status indicators.
- **Interactive Mohalla Map:** A clickable street-level air quality map covering cities, towns, and villages, paired with a one-click **Civic Action Letter** generator to report local pollution.
- **Multilingual AI Assistant:** A floating chat interface (`gemini-3.5-flash-lite`) supporting **English, हिंदी, and Hinglish** that provides budget-aware indoor fixes and greener daily swaps.
- **48h Smog Time Machine & Calendar Shield:** Identifies the safest hours to ventilate homes or step outside, and privately scans `.ics` calendars on-device for outdoor schedule conflicts.

<br>

## 🏗️ System Architecture

```mermaid
flowchart LR
  User["User Browser / Mobile PWA\n(Next.js 14 + Leaflet + R3F)"]
  Stores["Local Storage\n(Zustand + IndexedDB)"]
  AirRoute["GET /api/air\n(Live Data Proxy)"]
  AiRoute["POST /api/assistant\n(Streaming AI Chat)"]
  OpenMeteo["Open-Meteo APIs\n(Free, No Key Required)"]
  Gemini["Google Gemini\n(gemini-3.5-flash-lite)"]

  User <--> Stores
  User --> AirRoute --> OpenMeteo
  User --> AiRoute --> Gemini
  AirRoute -. "Offline Fallback" .-> Demo["Delhi AQI 380 Demo"]
  AiRoute -. "Offline Fallback" .-> OfflineAI["Offline Smart Engine"]

  style User fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#1B5E20
  style OpenMeteo fill:#E0F2F1,stroke:#00796B,stroke-width:2px,color:#004D40
  style Gemini fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#0D47A1
  style Stores fill:#F1F8E9,stroke:#558B2F,stroke-width:1px,color:#33691E
```

<br>

## 🔄 Workflow

1. **Quick Setup:** Users select their location and household profile (children, elderly, asthma, commute type), stored privately on-device.
2. **Live Air Ingestion:** The app fetches real-time `PM2.5`, wind, and weather data from Open-Meteo, automatically falling back to offline demo mode if disconnected.
3. **Health & Exposure Math:** Computes the **US EPA AQI**, **Daily Breath Budget**, and **Thermal Inversion Risk** in real time.
4. **Daily Action Plan:** Users receive a clear safety verdict, test indoor fixes in the Home Air Twin, and identify safe ventilation windows.
5. **AI & Civic Action:** Users consult the AI for low-cost fixes (`₹0` sealing to DIY purifiers) or generate localized civic complaint letters.

<br>

## 📈 Feasibility, Viability, and Scalability

| Pillar | Implementation |
| :--- | :--- |
| **Feasibility** | Built on **100% free, no-key** Open-Meteo and OpenStreetMap APIs. IndexedDB caching and an offline smart engine ensure reliability on low-bandwidth networks. |
| **Viability** | Designed for real-world budgets—prioritizes **`₹0` habits** (timed ventilation, wet mopping, damp-towel sealing) and **`~₹2,500` DIY purifiers** over expensive hardware. |
| **Scalability** | Stateless Next.js 14 (`standalone`) architecture deploys seamlessly on Vercel or Docker. Scales across metros, Tier-2/3 towns, and villages without custom local sensors. |

<br>

## 🌍 Social Impact

> [!IMPORTANT]
> **Environmental & Community Impact**
> - **Protects Vulnerable Groups:** Delivers tailored safety plans for children, seniors, and asthma/COPD patients, with strict emergency medical boundaries (`108/112`).
> - **Affordable Clean Air:** Demonstrates how simple home habits and DIY filters can reduce overnight indoor exposure by up to **`~72 µg/m³`**.
> - **Zero Language Barrier:** Native support for **English, हिंदी, and Hinglish** ensures accessibility across diverse households.
> - **Collective Action:** Quantifies `PM2.5` avoided and `CO₂` saved, empowering neighbourhoods and RWAs to drive local environmental accountability.

<br>

## ⚙️ Technical Reference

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

## 👥 Team Astra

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
