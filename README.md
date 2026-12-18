<div align="center">

# 🌿 AirNest — Urban Air Quality Assistant

**Simple, actionable daily guidance to protect families from smog and air pollution.**

[![Live App](https://img.shields.io/badge/Live_App-Visit_AirNest-2E7D32?style=for-the-badge&logo=vercel&logoColor=white)](https://air-nest-ai.vercel.app/)
[![Powered by Gemini](https://img.shields.io/badge/AI-Gemini_3.5_Flash_Lite-0288D1?style=for-the-badge&logo=google&logoColor=white)](#)
[![Open-Meteo](https://img.shields.io/badge/Data-Open--Meteo_Free_API-00897B?style=for-the-badge)](#)
[![Built for India](https://img.shields.io/badge/Languages-English_%7C_Hindi_%7C_Hinglish-F57C00?style=for-the-badge)](#)

</div>

---

> [!TIP]
> **What is AirNest?**
> AirNest turns confusing AQI numbers into **clear, everyday actions**. It helps families, commuters, and neighbourhoods check local air quality, fix indoor air on a budget, and track their daily lung safety.

<br>

## 🌿 Key Features

- **Action-First Advice & Guided Tour:** Gives one clear outdoor safety tip right on the home screen, with a simple step-by-step tour for first-time users.
- **Home Air Twin:** A room-by-room simulator showing how closing windows, sealing doors, or running a purifier changes indoor air (with easy Green / Yellow / Red indicators).
- **Interactive Mohalla Map:** A clickable street-level map for cities, towns, and villages, paired with a one-click **Civic Action Letter** generator to report local pollution.
- **Multilingual AI Assistant:** A clean floating chat (`gemini-3.5-flash-lite`) in **English, हिंदी, and Hinglish** that gives budget-friendly tips and greener daily swaps.
- **48h Smog Time Machine & Calendar Shield:** Shows the safest hours to open windows or step outside, and privately checks your `.ics` calendar for outdoor clashes.

<br>

## 🌿 System Architecture

```mermaid
flowchart LR
  User["🌍 User Browser / Mobile PWA\n(Next.js 14 + Leaflet + R3F)"]
  Stores["💾 Local Storage\n(Zustand + IndexedDB)"]
  AirRoute["🌬️ /api/air\n(Live Data Proxy)"]
  AiRoute["🤖 /api/assistant\n(Streaming AI Chat)"]
  OpenMeteo["☁️ Open-Meteo APIs\n(Free, No Key Needed)"]
  Gemini["✨ Google Gemini\n(gemini-3.5-flash-lite)"]

  User <--> Stores
  User --> AirRoute --> OpenMeteo
  User --> AiRoute --> Gemini
  AirRoute -. "Offline Fallback" .-> Demo["📦 Delhi AQI 380 Demo"]
  AiRoute -. "Offline Fallback" .-> OfflineAI["⚡ Offline Smart Engine"]

  style User fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#1B5E20
  style OpenMeteo fill:#E0F2F1,stroke:#00796B,stroke-width:2px,color:#004D40
  style Gemini fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#0D47A1
  style Stores fill:#F1F8E9,stroke:#558B2F,stroke-width:1px,color:#33691E
```

<br>

## 🌿 Workflow

1. **Quick Setup:** Users pick their city and household needs (kids, elderly, asthma, commute style)—saved privately on their device.
2. **Live Air Check:** The app fetches real-time `PM2.5`, wind, and weather data from Open-Meteo (switches to offline demo mode if there is no internet).
3. **Smart Health Math:** Calculates the **US EPA AQI**, **Daily Breath Budget**, and **Thermal Inversion Risk** automatically.
4. **Daily Action Plan:** Users see one clear safety verdict, test indoor fixes in the Home Air Twin, and find safe window-opening hours.
5. **AI & Civic Action:** Users ask the AI for low-cost fixes (`₹0` sealing to DIY purifiers) or generate a local pollution complaint letter.

<br>

## 🌿 Feasibility, Viability, and Scalability

| Pillar | How AirNest Delivers |
| :--- | :--- |
| **🟢 Feasibility** | Uses **100% free, no-key** Open-Meteo and OpenStreetMap APIs. Offline caching and an offline smart engine keep it working even on slow networks. |
| **🔵 Viability** | Built for real-world budgets—prioritizes **`₹0` habits** (timed ventilation, wet mopping, damp-towel sealing) and **`~₹2,500` DIY purifiers** over expensive gadgets. |
| **🟣 Scalability** | Lightweight Next.js 14 app that runs on Vercel or Docker. Works globally across metros, Tier-2/3 towns, and villages without needing local hardware sensors. |

<br>

## 🌿 Social Impact

> [!IMPORTANT]
> **Built for Real Communities, Not Just Tech Experts**
> - **Protects Vulnerable Groups:** Tailored safety plans for children, seniors, and asthma/COPD patients—with clear emergency medical boundaries (`108/112`).
> - **Affordable Clean Air:** Shows how simple home habits and DIY filters can cut overnight indoor pollution by up to **`~72 µg/m³`**.
> - **Zero Language Barrier:** Works naturally in **English, हिंदी, and Hinglish** so every family member can use it.
> - **Community Power:** Tracks `PM2.5` avoided and `CO₂` saved, helping neighbourhoods and RWAs push for cleaner air together.

<br>

## 🌿 Technical Reference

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

# 2. Add API key (Optional — offline engine works without it)
cp .env.example .env.local

# 3. Run locally
npm run dev
```

<br>

## 🌿 Team Members

Built with care for a cleaner planet by **Team Astra**:

- **Priyanshu**
- **Saksham**
- **Khushi**
- **Ojas**

---

<div align="center">
  <sub>Deployed live on <a href="https://air-nest-ai.vercel.app/">Vercel</a> • Breathe Safer with AirNest 🍃</sub>
</div>
