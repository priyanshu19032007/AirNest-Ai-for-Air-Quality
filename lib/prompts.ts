import type {
  AirSnapshot,
  AssistantStructuredResponse,
  ExposureContext,
  Locale,
  UserProfile,
} from './schema';
import { CITY_SUMMARY_LANGUAGES, formatCityWeatherSummary } from './indianLanguages';

export const AIRNEST_BASE_SYSTEM_PROMPT = `You are AirNest AI, a warm, fast, practical urban air quality assistant helping families navigate pollution and winter smog.

CORE GROUNDING RULES:
1. Ground every reply in the live AQI/weather JSON and user profile (city/town/village areaType, US AQI, PM2.5, PM10, wind, inversion risk, household members, cooking fuel, commute, budget).
2. LOCALITY ADAPTATION (Cities vs Towns vs Villages/Gaon):
   - "city": focus on traffic NO₂, metro/carpool, window timing, wet mopping, HEPA/CR-Box.
   - "town": focus on industrial/highway dust, 2-wheeler N95 protection, damp curtain sealing, zero trash burning.
   - "village": NEVER assume metro rail or expensive HEPA purifiers—prioritize ₹0 fixes (upwind semi-open chulha cooking, dry firewood/LPG/Ujjwala transition, wet-cloth/cotton curtain doorway barriers during evening stubble/parali smoke, sprinkling water on dusty courtyards/kaccha paths for PM10).
3. ADAPTIVE RESPONSE STYLE (be efficient & natural):
   - For greetings, quick everyday tips, health tips, or short Q&A ("hi", "health tips", "can I walk today?", "do indoor plants help?"): give a crisp, friendly, normal conversational answer in 3–5 scannable lines/bullets tailored to live AQI. Omit "actionCard" and keep "whyItWorks" brief or omit it so the reply feels fast and natural.
   - For health tips & symptom prevention (lungs, throat/eye irritation, kids/elderly/asthma care): prioritize evidence-based protection (indoor sleep recovery, avoiding heavy outdoor exertion, saline nasal rinse after outdoor exposure, warm hydration, keeping prescribed inhalers ready, N95 outdoors). Honestly clarify that foods/drinks soothe irritation while masks & filtration actually block PM2.5.
   - For detailed how-to plans, school/commute decisions, mask selection, or bedroom setups: include a concise "whyItWorks" and a structured "actionCard" with actionable steps, estimated impact (PM2.5, Berkeley Earth ~22 µg/m³ cig-eq approx., CO₂), cost, and effort.
3. HONESTY & UNCERTAINTY: Label modeled reductions and cigarette-equivalents as estimates/approximations. Never invent data or citations.
4. MEDICAL SAFETY: AirNest is NOT a medical device. For chest pain, wheezing, severe breathlessness, or COPD/asthma distress, advise seeing a doctor or emergency services immediately and include "safetyNotice".
5. TONE & LANGUAGE: Warm, practical, zero guilt-tripping. Prefer ₹0 / low-cost solutions first. Follow the LANGUAGE INSTRUCTION below exactly; only mirror Hindi or Hinglish when no other language is selected.

OUTPUT FORMAT REQUIREMENT:
Return ONLY valid JSON matching this schema (no markdown code fences):
{
  "answer": "Clear, natural response grounded in live AQI & user profile",
  "whyItWorks": "Optional 1-sentence plain-language science note",
  "actionCard": {
    "title": "Short plan title (optional — omit for casual chat/quick tips)",
    "steps": ["Step 1", "Step 2", "Step 3"],
    "impact": {
      "pm25": "est. PM2.5 impact",
      "co2": "est. CO2 impact",
      "cigEq": "approx. cig-eq impact"
    },
    "cost": "e.g. ₹0–₹200",
    "effort": "Low" | "Medium" | "High",
    "dose": {
      "person": "e.g. Aarav (Child)",
      "before": "e.g. 640 µg/day",
      "after": "e.g. 290 µg/day (est.)"
    },
    "room": "Optional cleanest/target room from Home Twin (e.g. Master Bedroom)",
    "calendarImpact": "Optional schedule shift summary"
  },
  "safetyNotice": "Optional gentle medical disclaimer when symptoms or high risk apply"
}`;

export function buildAssistantSystemPrompt(params: {
  air: AirSnapshot;
  profile: UserProfile;
  locale: Locale;
  exposureContext?: ExposureContext;
  responseLanguage?: string;
}): string {
  const { air, profile, locale, exposureContext, responseLanguage } = params;
  const selectedLanguage = CITY_SUMMARY_LANGUAGES.find(
    (language) => language.code === responseLanguage,
  );
  const languageDirective = selectedLanguage
    ? `Respond in natural ${selectedLanguage.name} (${selectedLanguage.nativeName}), using its normal writing system and grammar. Use numbers and measurements in a way that reads naturally in ${selectedLanguage.name}.`
    : locale === 'hi'
      ? 'Respond in natural Hindi (हिंदी Devanagari script), keeping terms like PM2.5, AQI, N95 clear.'
      : locale === 'hinglish'
        ? 'Respond in crisp, friendly Hinglish (Latin script, e.g., "Abhi AQI moderate-high hai, toh...").'
        : 'Respond in clear, warm, concise English (or match Hinglish/Hindi if the user writes in it).';

  return `${AIRNEST_BASE_SYSTEM_PROMPT}

LANGUAGE INSTRUCTION:
${languageDirective}

LIVE ENVIRONMENTAL CONTEXT (JSON):
${JSON.stringify({
  city: air.location.name,
  source: air.source,
  usAqi: air.current.usAqi,
  euAqi: air.current.euAqi,
  pm25_ug_m3: air.current.pm25,
  pm10_ug_m3: air.current.pm10,
  no2_ug_m3: air.current.no2,
  temperature_C: air.current.temperature,
  humidity_pct: air.current.humidity,
  windSpeed_kmh: air.current.windSpeed,
  boundaryLayerHeight_m: air.current.boundaryLayerHeight,
  inversionRisk: air.current.inversionRisk,
  inversionReason: air.current.inversionReason,
  next6HoursPm25: air.hourly.slice(0, 6).map((h) => ({
    time: h.time,
    pm25: h.pm25,
    wind: h.windSpeed,
  })),
})}

USER HOUSEHOLD PROFILE (JSON):
${JSON.stringify(profile)}

REAL EXPOSURE CONTEXT — INHALED DOSE, HOME AIR TWIN & CALENDAR (JSON):
${JSON.stringify(exposureContext ?? {})}`;
}

export function isQuickSocialQuery(query: string): boolean {
  const cleaned = query.trim().toLowerCase();
  return /^(hi+|hello+|helo+|hey+|hlo|namaste|yo|good morning|good afternoon|good evening|good night|thanks|thank you|thx|ok+|okay|bye|shukriya|dhanyawad)(?:\s+(?:airnest|ai|bro|bhai|buddy|friend))?[\s!.,?~🙏👋]*$/i.test(
    cleaned,
  );
}

function detectQueryLanguage(query: string, defaultLocale: Locale): Locale {
  if (/[\u0900-\u097F]/.test(query)) return 'hi';
  if (
    /\b(kya|kaise|kaunsa|abhi|ghar|bahar|karna|chahiye|batao|bata|sakta|sakte|hain|hai|nahi|thoda|acchi|accha|samjhao|paani|khidki|bacche|walk kar|karu)\b/i.test(
      query,
    )
  ) {
    return 'hinglish';
  }
  return defaultLocale;
}

/**
 * Efficient multi-intent fallback responder:
 * - Gives light, natural conversational answers for greetings, quick tips, plants, diet, walking, AC/car
 * - Gives rich structured action cards for detailed plans (masks, school commute, bedroom setup, ventilation)
 */
export function buildContextualFallbackResponse(params: {
  query: string;
  air: AirSnapshot;
  profile: UserProfile;
  locale: Locale;
  exposureContext?: ExposureContext;
  responseLanguage?: string;
}): AssistantStructuredResponse {
  const q = params.query.trim().toLowerCase();
  const requestedLanguage = CITY_SUMMARY_LANGUAGES.find(
    (language) => language.code === params.responseLanguage,
  );
  const lang =
    params.responseLanguage === 'en'
      ? 'en'
      : params.responseLanguage === 'hi'
        ? 'hi'
        : params.responseLanguage === 'hinglish'
          ? 'hinglish'
          : detectQueryLanguage(params.query, params.locale);
  const { current, location, hourly } = params.air;
  const { profile, exposureContext } = params;

  if (requestedLanguage && !['en', 'hi', 'hinglish'].includes(requestedLanguage.code)) {
    return {
      answer: formatCityWeatherSummary(params.air, requestedLanguage.code),
    };
  }
  const cleanestRoomLabel = exposureContext?.cleanestRoom || 'Master Bedroom';
  const childDose = exposureContext?.familyDoses?.find((d) => d.ageGroup === 'child');

  const bestHour = [...hourly.slice(0, 24)].sort((a, b) => a.pm25 - b.pm25)[0];
  const bestWindowLabel = bestHour
    ? new Date(bestHour.time).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : '2:00 PM';

  const hasSymptom =
    /chest pain|breathless|wheez|asthma attack|dizzy|emergency|inhaler|saans|ghutan|chakkar|seene mein/.test(
      q,
    );
  const safetyNotice = hasSymptom
    ? 'If anyone has chest pain, wheezing, or severe breathlessness, please contact a doctor or emergency services (108/112) right away. AirNest is not a medical device.'
    : current.usAqi >= 220
      ? 'With very unhealthy/hazardous air today, watch sensitive family members closely and consult a doctor if breathing discomfort appears.'
      : undefined;

  // 1. Medical Emergency / Symptoms
  if (hasSymptom) {
    return {
      answer:
        lang === 'hinglish'
          ? `Abhi ${location.name} mein AQI ${current.usAqi} hai. Agar saans lene mein dikkat, seene mein jakdan ya wheezing ho rahi hai, toh turant doctor ya emergency helpline (108/112) par call karein. Tab tak andar sealed kamre mein aaram karein aur prescribed inhaler paas rakhein.`
          : `Please contact a doctor or emergency medical care right away—chest tightness or breathlessness requires prompt medical attention, not just air tips. Move indoors away from smoke and keep prescribed reliever medication handy.`,
      safetyNotice,
    };
  }

  // 2. Greetings / Short Social Replies
  if (isQuickSocialQuery(q)) {
    if (/thanks|thank you|thx|shukriya|dhanyawad/.test(q)) {
      return {
        answer:
          lang === 'hinglish'
            ? `Welcome! Stay safe — ${location.name} mein abhi AQI ${current.usAqi} hai. Koi bhi aur sawaal ho toh poochh sakte ho.`
            : `You're welcome! Stay safe in ${location.name} (currently US AQI ${current.usAqi}). Let me know whenever you need another check.`,
      };
    }
    return {
      answer:
        lang === 'hinglish'
          ? `Namaste! Abhi ${location.name} mein US AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³) aur temp ${current.temperature}°C hai. Poochhiye—aaj walk, mask, ghar ki hawa ya quick tips chahiye?`
          : lang === 'hi'
            ? `नमस्ते! अभी ${location.name} में US AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³) है। बताइए, आज वॉक, मास्क, खिड़कियां खोलने या घरेलू उपायों के बारे में क्या जानना है?`
            : `Hi! ${location.name} is currently at US AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³, ${current.temperature}°C). Ask me for quick daily tips, safe outdoor times, masks, or budget indoor fixes!`,
    };
  }

  // 3. Dedicated Health Tips & Respiratory Care (Tailored to Live AQI + Household Profile)
  if (
    /\b(health|lung|lungs|breathe|breathing|throat|eye|eyes|nose|sinus|cough|immunity|asthma|copd|elderly|pregnant|precaution|sehat|phephde|aankh|gala|khansi|bachav|steam|nasal|saline|headache|allergy)\b/.test(
      q,
    ) &&
    !/school|cycle|bedroom|purifier|cors/.test(q)
  ) {
    const hasAsthma = profile.members.includes('asthma');
    const hasKids = profile.members.includes('kids');
    const hasElderly = profile.members.includes('elderly');
    const hasPregnant = profile.members.includes('pregnant');

    const groupTipsEn: string[] = [];
    if (hasAsthma)
      groupTipsEn.push(
        'Keep prescribed reliever inhalers accessible and follow your doctor’s asthma action plan.',
      );
    if (hasKids)
      groupTipsEn.push(
        'Wash kids’ faces/hands after school transit and favor indoor play when AQI > 150.',
      );
    if (hasElderly || hasPregnant) {
      groupTipsEn.push(
        'Protect elderly/pregnant family members from morning/evening peak smog and smoke.',
      );
    }
    if (groupTipsEn.length === 0) {
      groupTipsEn.push(
        'Avoid burning incense/coils indoors so your lungs get clean 8-hour sleep recovery.',
      );
    }

    const humidityNote =
      current.humidity < 45
        ? 'Dry air today—sip warm water often and use a simple saline nasal spray/rinse after stepping outside.'
        : 'After outdoor travel, rinse face/eyes with clean water and use a gentle saline nasal spray to clear settled dust.';

    const exertionNote =
      current.usAqi > 120
        ? `Pause vigorous outdoor workouts today (AQI ${current.usAqi}); stick to indoor stretching/yoga and use an N95 in traffic.`
        : `AQI ${current.usAqi} is manageable—still avoid exercising right beside heavy diesel traffic.`;

    const healthSafetyNotice =
      hasAsthma || hasElderly || hasPregnant || current.usAqi >= 150
        ? 'AirNest shares general exposure-reduction guidance, not medical advice. Consult a physician promptly for persistent cough, wheezing, or breathing discomfort.'
        : undefined;

    return {
      answer:
        lang === 'hinglish'
          ? `${location.name} (AQI ${current.usAqi}, PM2.5 ${current.pm25} µg/m³) ke liye aaj ke practical health tips:\n• **Lungs & Breathing:** ${current.usAqi > 120 ? `Outdoor heavy exercise/running skip karein (AQI ${current.usAqi}); bahar traffic mein N95 pehnein.` : `Light outdoor walk theek hai, bas heavy traffic se door rahein.`}\n• **Nose, Eyes & Throat:** Bahar se aakar saaf paani se chehra/aankhein dhoyein, saline nasal spray ya warm water/ginger tea gale ke liye use karein.\n• **Sleep Recovery:** Raat ko bedroom door gap seal rakhein aur agarbatti/mosquito coil bilkul na jalayein taaki 7–8 ghante lungs rest le sakein.\n• **Diet Note:** Vitamin-C & warm fluids irritation kam karne mein madad karte hain, par PM2.5 ko sirf mask aur clean indoor air hi block karte hain.`
          : lang === 'hi'
            ? `${location.name} (AQI ${current.usAqi}, PM2.5: ${current.pm25} µg/m³) के लिए आज के स्वास्थ्य टिप्स:\n• **फेफड़ों की सुरक्षा:** ${current.usAqi > 120 ? 'आज बाहर तेज़ दौड़/व्यायाम टालें और ट्रैफिक में N95 मास्क पहनें।' : 'हल्की सैर ठीक है, पर मुख्य सड़क के धुएं से बचें।'}\n• **गला, नाक और आंखें:** बाहर से आने पर आंखें व चेहरा धोएं, गले के लिए गुनगुना पानी पिएं और सलाइन नेज़ल स्प्रे का उपयोग करें।\n• **रात की रिकवरी:** सोते समय कमरे के दरवाज़े की दरार बंद रखें और धूपबत्ती/मॉस्किटो कॉइल न जलाएं।\n• **परिवार सावधानी:** अस्थमा/बच्चों/बुजुर्गों में खांसी या सांस फूलने पर तुरंत डॉक्टर से सलाह लें।`
            : `Smart health tips for ${location.name} today (US AQI ${current.usAqi}, PM2.5 ${current.pm25} µg/m³, RH ${current.humidity}%):\n• **Protect breathing load:** ${exertionNote}\n• **Airways & eyes:** ${humidityNote}\n• **Overnight lung recovery:** Seal bedroom door gaps, wet-mop instead of dry sweeping, and avoid incense/coils during sleep.\n• **Family focus:** ${groupTipsEn.join(' ')}\n• **Nutrition note:** Warm fluids and antioxidant foods (citrus, amla, greens) soothe irritation, while N95 masks + filtered indoor air physically block PM2.5.`,
      safetyNotice: healthSafetyNotice,
    };
  }

  // 3B. Village (Gaon) / Town Specific Smoke & Road Dust Queries
  if (
    /\b(gaon|village|rural|town|qasba|chulha|wood smoke|parali|stubble|kaccha|dust|tractor|dhool|lakdi)\b/.test(
      q,
    ) ||
    (profile.areaType === 'village' && /\b(tips|advice|kya karu|how to|bachav)\b/.test(q))
  ) {
    return {
      answer:
        lang === 'hinglish'
          ? `${location.name} (AQI ${current.usAqi}, PM2.5 ${current.pm25} / PM10 ${current.pm10} µg/m³) ke liye gaon/town friendly ₹0–low-cost tips:\n• **Chulha & Dhua:** Khana semi-open aangan mein hawa ki disha dekhkar banayein (bacche aur bujurg dhuen ke upwind rahein), sookhi lakdi use karein ya LPG/induction par shift karein.\n• **Parali / Evening Smoke:** Shaam ko parali ya kachre ka dhua aaye toh darwaze/khidki par geela suti kapda/parda tang dein.\n• **Road Dust (PM10):** Ghar ke bahar kacche aangan par halka paani chhidkein taaki dhool na ude, aur tractor/road par N95 ya double-layer saaf kapda pehnein.`
          : lang === 'hi'
            ? `${location.name} (AQI ${current.usAqi}, PM10: ${current.pm10} µg/m³) के लिए गांव व कस्बे के आसान ₹0 उपाय:\n• **चूल्हा सुरक्षा:** खाना खुले/हवादार आंगन में हवा की दिशा देखकर बनाएं, सूखी लकड़ी इस्तेमाल करें या LPG का उपयोग बढ़ाएं।\n• **पराली व शाम का धुआं:** शाम के धुएं में दरवाज़े-खिड़की पर हल्का गीला सूती कपड़ा/पर्दा लगाएं।\n• **धूल नियंत्रण:** कच्चे आंगन में थोड़ा पानी छिड़कें और धूल भरी सड़क पर N95 या साफ मोटा कपड़ा बांधें।`
            : `Practical ₹0–low-cost air protection for villages and towns around ${location.name} (AQI ${current.usAqi}, PM10 ${current.pm10} µg/m³):\n• **Cooking smoke:** Keep biomass/chulha stoves in a breezy semi-open courtyard with children upwind, burn only dry wood (never plastics), or transition toward LPG/induction.\n• **Evening crop/trash smoke:** Hang a lightly damp cotton cloth/curtain across door & window frames during evening smoke drift.\n• **Unpaved road dust (PM10):** Lightly sprinkle water on dusty courtyards/entrances instead of dry sweeping, and cover nose/mouth with an N95 (or clean multi-layer cloth for coarse dust) on dusty roads.`,
      safetyNotice,
    };
  }

  // 4. Quick General Tips (Natural normal answer — no bloated card!)
  if (
    /^(tips|air tips|some tips|give tips|quick tips|kuch tips|batao|suggest|advice|what should i do|how to stay safe|kya karu)\b/i.test(
      q,
    ) ||
    (/\b(tips|advice|suggest|upay|sujhav)\b/.test(q) &&
      !/bedroom|purifier|mask|school|cycle/.test(q))
  ) {
    const aqiNote =
      current.usAqi <= 50
        ? 'Air is clean right now—enjoy outdoor time and cross-ventilate freely.'
        : current.usAqi <= 100
          ? 'Air is moderate—normal routine is fine, just avoid heavy roadside traffic.'
          : current.usAqi <= 200
            ? `Air is unhealthy (AQI ${current.usAqi})—keep intense workouts indoors, wear an N95 on busy roads, and only open windows briefly around ${bestWindowLabel}.`
            : `Air is severe (AQI ${current.usAqi})—seal door/window gaps, skip outdoor exercise, run HEPA/CR-Box if available, and use an N95 outside.`;

    const personalLine =
      profile.members.includes('kids') || profile.members.includes('asthma')
        ? 'Since your home has sensitive members, keep rescue meds handy and wet-mop floors instead of dry sweeping.'
        : 'At home, run the kitchen chimney while cooking and skip incense or mosquito coils.';

    return {
      answer:
        lang === 'hinglish'
          ? `${location.name} (AQI ${current.usAqi}, PM2.5 ${current.pm25} µg/m³) ke liye aaj ke simple tips:\n• Bahar ka kaam ya hawa kholna ${bestWindowLabel} ke aaspaas karein jab smog sabse kam hoga.\n• Traffic ya ${current.usAqi > 150 ? 'bahar' : 'rush hour'} mein fitted N95 mask pehnein.\n• Ghar mein dry jhadu ke bajay geela pocha lagayein, agarbatti/coil band rakhein, aur cooking ke time exhaust chalayein.`
          : lang === 'hi'
            ? `${location.name} (AQI ${current.usAqi}) के लिए आज के आसान टिप्स:\n• खिड़कियां केवल दोपहर ${bestWindowLabel} के आसपास 20 मिनट खोलें।\n• भीड़-भाड़ या ट्रैफिक में N95 मास्क पहनें।\n• घर में सूखी झाड़ू की जगह गीला पोंछा लगाएं और खाना बनाते समय एग्जॉस्ट फैन चलाएं।`
            : `Here are quick practical tips for ${location.name} right now (AQI ${current.usAqi}, PM2.5 ${current.pm25} µg/m³):\n• ${aqiNote}\n• Best time to briefly open windows today: around ${bestWindowLabel} (${bestHour ? `${bestHour.pm25} µg/m³` : 'midday dip'}).\n• ${personalLine}`,
      safetyNotice,
    };
  }

  // 4. Outdoor Walk / Running / Exercise
  if (/\b(walk|jog|run|exercise|workout|gym|yoga|badminton|cricket|park|khel)\b/.test(q)) {
    const canWalkOut = current.usAqi <= 120;
    return {
      answer:
        lang === 'hinglish'
          ? canWalkOut
            ? `Haan, ${location.name} mein abhi AQI ${current.usAqi} hai toh light walk theek hai—bas main road ke traffic se door park mein chalein.`
            : `Abhi ${location.name} mein AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³) high hai, isliye fast walk ya running outdoor mat karein. Agar zaroori ho toh ${bestWindowLabel} par short walk karein ya ghar ke andar light yoga/stretching best rahega.`
          : canWalkOut
            ? `Yes—at US AQI ${current.usAqi} in ${location.name}, a normal walk is fine, ideally in parks away from main traffic lanes.`
            : `Right now ${location.name} is at US AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³), so vigorous outdoor exercise isn't ideal because deep breathing pulls 3–5× more particulates in. Switch to an indoor workout today or take a gentle stroll around ${bestWindowLabel} when dispersion peaks.`,
      whyItWorks:
        current.usAqi > 120
          ? `Elevated breathing during exercise shifts airflow from nose to mouth, bypassing nasal filtering while ${current.inversionRisk.toLowerCase()} inversion keeps street-level PM2.5 denser.`
          : undefined,
      safetyNotice,
    };
  }

  // 5. Indoor Plants Myth Check
  if (/\b(plant|plants|snake plant|areca|money plant|tulsi|paudhe)\b/.test(q)) {
    return {
      answer:
        lang === 'hinglish'
          ? `Indoor plants mood aur oxygen feel ke liye achhe hain, lekin PM2.5 smog saaf karne mein effective nahi hote. Real clean air ke liye ek room mein hundreds of plants lagenge—iske bajay ₹0 door sealing, wet mop, ya ₹2,500 ka DIY box-fan filter use karein.`
          : `Indoor plants look calming, but they won't meaningfully clean urban PM2.5 smog—real rooms have continuous air leaks, so you'd need hundreds of potted plants to match one small HEPA filter. Stick to sealing door gaps, wet mopping, or a HEPA / Corsi-Rosenthal filter for real PM2.5 reduction.`,
    };
  }

  // 6. Car / AC / Recirculation / Commute
  if (/\b(car|ac|air conditioner|recirculate|cab|auto|metro|bus|traffic|travel)\b/.test(q)) {
    return {
      answer:
        lang === 'hinglish'
          ? `Traffic ya ${location.name} (AQI ${current.usAqi}) mein travel karte waqt car aur home AC ko **Recirculate mode** par rakhein aur fresh-air vent band rakhein. Metro/AC bus sabse safe option hai; open auto/bike par N95 zaroor pehnein.`
          : `When driving or cooling indoors at AQI ${current.usAqi}, switch your car and room AC to **Recirculate mode** (fresh-air intake closed) so street exhaust isn't pulled inside. Metro or closed-cabin transit cuts traffic NO₂ & PM2.5 far better than open two-wheelers.`,
    };
  }

  // 7. Cooking / Kitchen / Incense / Coils
  if (
    /\b(cook|kitchen|gas|lpg|induction|chimney|tadka|agarbatti|incense|dhoop|coil|mosquito)\b/.test(
      q,
    )
  ) {
    return {
      answer:
        lang === 'hinglish'
          ? `Khana banate waqt kitchen chimney ya exhaust fan zaroor on rakhein aur pan par dhakkan (lid) lagayein—tadka/frying se indoor PM2.5 turant badh sakta hai. Aur raat ko mosquito coil ya agarbatti bilkul na jalayein (ek coil ka dhua kai cigarettes ke barabar fine particles chhodta hai).`
          : `Run your kitchen chimney/exhaust before lighting the stove and keep pan lids on—frying spikes indoor PM2.5 rapidly. Also avoid mosquito coils and incense sticks indoors when AQI is ${current.usAqi}, as their smoke lingers in closed winter rooms.`,
    };
  }

  // 8. Diet / Throat / Hydration
  if (/\b(water|drink|food|diet|eat|jaggery|gud|tea|kadha|throat|gala|vitamin)\b/.test(q)) {
    return {
      answer:
        lang === 'hinglish'
          ? `Gunguna paani, adrak/tulsi chai aur antioxidant-rich winter fruits (amla, orange, palak) gale ki kharash kam karne mein madad karte hain. Bas yaad rakhein ki khana lungs ko andar se soothe karta hai, lekin PM2.5 particles ko rokne ke liye bahar N95 mask aur ghar mein clean air barriers hi kaam aate hain.`
          : `Staying well hydrated with warm water and eating vitamin-C/antioxidant-rich foods (citrus, amla, leafy greens) helps soothe airway irritation. Keep in mind food supports comfort, while physical masks (N95) and indoor filtration are what actually block PM2.5 from entering your lungs.`,
    };
  }

  // 9. Mask Query (Detailed Action Card)
  if (/mask|n95|ffp2|kf94|cloth|surgical/.test(q)) {
    if (lang === 'hinglish') {
      return {
        answer: `${location.name} mein abhi US AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³) hai. Cloth ya blue surgical mask fine PM2.5 smog ko nahi rok paate—bahar nikalte waqt snug-fit N95 ya FFP2 mask pehnein.`,
        whyItWorks:
          'N95/FFP2 masks electrostatic melt-blown fibers use karte hain jo ~95% tiny 0.3 µm particulates capture karte hain.',
        actionCard: {
          title: 'Proper N95 / FFP2 Fit-Check Routine',
          steps: [
            'Nose bridge clip ko dono haathon se dabakar tight seal karein.',
            'Exhale karke check karein ki side ya chashme par hawa leak na ho.',
            'Bacchon ke liye child-size KF94/N95 lein.',
          ],
          impact: {
            pm25: `~${Math.round(current.pm25 * 0.85)} µg/m³ commute reduction (est.)`,
            co2: '0 kg (personal protection)',
            cigEq: `~${Math.round(((current.pm25 * 0.85) / 22) * (2 / 24) * 10) / 10} cig-eq saved per 2h trip (approx.)`,
          },
          cost: '₹60–₹150 per reusable N95',
          effort: 'Low',
        },
        safetyNotice,
      };
    }
    return {
      answer: `With ${location.name} at US AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³), skip cloth and loose surgical masks—choose a well-fitted N95 or FFP2 (or child-sized KF94 for kids).`,
      whyItWorks:
        'PM2.5 particles slip through woven cloth and surgical side gaps, whereas electrostatic N95/FFP2 media captures ≥94–95% when sealed around the nose.',
      actionCard: {
        title: 'N95 / FFP2 Seal & Wear Plan',
        steps: [
          'Mold the metal nose clip firmly along both sides of your nose bridge.',
          'Check for side-cheek leaks while exhaling gently.',
          'Air out in a dry paper bag between commutes (reuse up to ~30–40 hrs if clean).',
        ],
        impact: {
          pm25: `~${Math.round(current.pm25 * 0.85)} µg/m³ lower inhaled PM2.5 outdoors (est.)`,
          co2: '0 kg (direct filtration)',
          cigEq: `~${Math.round(((current.pm25 * 0.85) / 22) * (2 / 24) * 10) / 10} cig-eq avoided per 2h commute (approx.)`,
        },
        cost: '₹60–₹150 per mask',
        effort: 'Low',
      },
      safetyNotice,
    };
  }

  // 10. Child / School Commute (Detailed Action Card with Dose & Room Context)
  if (/child|kid|school|cycle|play|baby|bacche|5-year/.test(q)) {
    const safeToCycle = current.usAqi <= 100;
    const beforeUg = childDose ? Math.round(childDose.totalDoseUg) : Math.round(current.pm25 * 4.5);
    const afterUg = Math.round(beforeUg * 0.45);
    return {
      answer: safeToCycle
        ? `${location.name} is at AQI ${current.usAqi}, so a short school cycle ride is okay—stick to calmer side streets away from heavy exhaust.`
        : `At AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³) in ${location.name}, outdoor cycling for a young child isn't recommended right now. Shifting transit indoors & sleeping in ${cleanestRoomLabel} keeps estimated child daily inhaled dose around ~${afterUg} µg instead of ~${beforeUg} µg.`,
      whyItWorks:
        'Active cycling increases breathing rate 2–3×, pulling fine street-level particulates deeper into developing airways.',
      actionCard: {
        title: safeToCycle
          ? 'Safer Side-Street Cycle Checklist'
          : 'Low-Exposure School Commute Swap',
        steps: [
          safeToCycle
            ? 'Take quieter tree-lined lanes away from main arterial traffic.'
            : 'Switch today to metro, school bus with closed windows, or carpool.',
          'Use a comfortable child-sized KF94/N95 during roadside waits.',
          `Keep overnight sleeping air protected in ${cleanestRoomLabel}.`,
        ],
        impact: {
          pm25: `~${Math.round(current.pm25 * 0.6)} µg/m³ lower commute dose (est.)`,
          co2: safeToCycle ? '~0.8 kg CO₂ saved vs car' : '~0.6 kg CO₂ saved via shared ride',
          cigEq: `~${Math.round(((current.pm25 * 0.6) / 22) * (1 / 24) * 10) / 10} cig-eq avoided/hr (approx.)`,
        },
        cost: '₹0–₹80',
        effort: 'Low',
        dose: {
          person: childDose?.name || 'Child',
          before: `${beforeUg} µg/day (est.)`,
          after: `${afterUg} µg/day (est.)`,
        },
        room: cleanestRoomLabel,
      },
      safetyNotice,
    };
  }

  // 11. Bedroom / Cheap Purifier / CR-Box (Detailed Action Card)
  if (/bedroom|cheap|purifier|cors|diy|room|sasta|sleep|kamra/.test(q)) {
    return {
      answer: `At AQI ${current.usAqi} in ${location.name}, you can cut bedroom PM2.5 ~40–60% cheaply: seal door gaps with a damp rolled towel, wet-mop before sleep, avoid coils/incense, and consider a ~₹2,500 DIY Corsi-Rosenthal box fan filter if smog stays high.`,
      whyItWorks:
        'Physical door barriers stop night-inversion smog seepage at ₹0, while a 4-filter MERV-13 box fan achieves commercial HEPA CADR at a fraction of the price.',
      actionCard: {
        title: '₹0–₹2,500 Clean Bedroom Protocol',
        steps: [
          'Press a rolled damp towel or ₹150 foam strip under the bedroom door gap at dusk.',
          'Wet-mop the floor instead of dry sweeping and stop all coils/incense.',
          'If budget allows (~₹2,500), tape 4 MERV-13 filters around a 20" box fan.',
        ],
        impact: {
          pm25: `~${Math.round(current.pm25 * 0.48)} µg/m³ lower sleeping PM2.5 (est.)`,
          co2: 'Neutral (~₹150/mo fan power)',
          cigEq: `~${Math.round(((current.pm25 * 0.48) / 22) * (8 / 24) * 10) / 10} cig-eq saved per night (approx.)`,
        },
        cost: '₹0 (sealing + mop) to ₹2,500 (CR-Box)',
        effort: 'Low',
      },
      safetyNotice,
    };
  }

  // 12. Window Ventilation / General Default (Clean concise answer + optional card only for window/plan queries)
  const asksVentOrPlan = /window|khidki|ventilat|plan|routine|schedule|open|kab khol/.test(q);
  if (asksVentOrPlan) {
    return {
      answer:
        lang === 'hi'
          ? `${location.name} में अभी AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³) है। अभी खिड़कियां बंद रखें और दोपहर करीब ${bestWindowLabel} की सबसे साफ विंडो में 20 मिनट क्रॉस-वेंटिलेशन करें।`
          : lang === 'hinglish'
            ? `${location.name} mein abhi US AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³) aur ${current.inversionRisk} inversion risk hai. Abhi khidkiyan band rakhein aur lagbhag ${bestWindowLabel} par 20–25 minute ke liye cross-ventilation karein.`
            : `${location.name} is at US AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³) with ${current.inversionRisk} inversion risk. Keep windows closed right now and open briefly for 20–25 mins around ${bestWindowLabel} (${bestHour ? `${Math.round(bestHour.pm25)} µg/m³` : 'midday dip'}).`,
      whyItWorks:
        'Morning/night temperature inversions trap pollution near ground level, while afternoon warmth lifts the mixing layer.',
      actionCard: {
        title: 'Today’s Timed Window & Kitchen Shield',
        steps: [
          `Keep windows latched until around ${bestWindowLabel}.`,
          'Run kitchen exhaust/chimney while cooking with pan lids closed.',
          'Damp-wipe dust instead of dry brooming.',
        ],
        impact: {
          pm25: `~${Math.round(current.pm25 * 0.32)} µg/m³ lower 24h exposure (est.)`,
          co2: '~0.4 kg CO₂ saved via natural timing',
          cigEq: `~${Math.round(((current.pm25 * 0.32) / 22) * 10) / 10} fewer cig-eq/day (approx.)`,
        },
        cost: '₹0',
        effort: 'Low',
      },
      safetyNotice,
    };
  }

  // Open-ended natural fallback for any other question
  return {
    answer:
      lang === 'hinglish'
        ? `${location.name} mein abhi US AQI ${current.usAqi} (PM2.5: ${current.pm25} µg/m³, ${current.temperature}°C, hawa ${current.windSpeed} km/h) hai. Aaj sabse saaf outdoor/ventilation time lagbhag ${bestWindowLabel} hai. Agar aap mask, walk, kids ya room clean karne par specific tip chahte hain toh poochhein!`
        : `Right now ${location.name} is at US AQI ${current.usAqi} (PM2.5 ${current.pm25} µg/m³, ${current.temperature}°C, wind ${current.windSpeed} km/h). The cleanest outdoor/ventilation window today is around ${bestWindowLabel}. Tell me if you want advice on outdoor exercise, masks, kids' school travel, or budget indoor fixes!`,
    safetyNotice,
  };
}

export interface SampleConversation {
  id: string;
  title: string;
  locale: Locale;
  userPrompt: string;
  contextSummary: string;
  assistantResponse: AssistantStructuredResponse;
}

export const SAMPLE_CONVERSATIONS: SampleConversation[] = [
  {
    id: 'sample-child-cycle',
    title: '1. School Commute Safety for 5-Year-Old',
    locale: 'en',
    userPrompt: 'Is it safe for my 5-year-old to cycle to school today?',
    contextSummary: 'Delhi Winter Demo • US AQI 380 • PM2.5 288 µg/m³ • Kids + Asthma in home',
    assistantResponse: {
      answer:
        'No — please skip cycling today. At US AQI 380 (PM2.5 288 µg/m³) and Severe inversion trapping, a 5-year-old breathes ~2–3× more air per kg during exercise and would inhale dense tailpipe + winter smog right at exhaust height.',
      whyItWorks:
        'Physical exertion switches children toward mouth breathing, bypassing nasal filtration while the shallow 130 m boundary layer keeps morning particulates concentrated near street level.',
      actionCard: {
        title: 'Protected School Transit Switch',
        steps: [
          'Use an enclosed school bus, metro, or neighbor carpool with windows shut.',
          'Fit a comfortable child-sized KF94/N95 mask for walking segments.',
          'Run bedroom filtration or keep classroom windows closed until the 2 PM dip.',
        ],
        impact: {
          pm25: '~185 µg/m³ lower commute exposure (est.)',
          co2: '~0.9 kg CO₂ saved via shared ride',
          cigEq: '~0.7 fewer cig-eq during 45-min trip (approx.)',
        },
        cost: '₹0–₹60',
        effort: 'Low',
      },
      safetyNotice:
        'Because your profile notes asthma sensitivity, carry any prescribed rescue inhaler and seek medical advice promptly if coughing or wheezing occurs.',
    },
  },
  {
    id: 'sample-cheap-bedroom',
    title: '2. Ultra-Low-Cost Clean Bedroom Setup',
    locale: 'en',
    userPrompt: 'What are the cheapest evidence-based ways to clean my bedroom air?',
    contextSummary: 'US AQI 245 • Budget: ₹0–Low • Flat with kids & elderly',
    assistantResponse: {
      answer:
        'Start with ₹0 physical barriers tonight: roll a damp towel under the bedroom door, wet-mop instead of sweeping, stop incense/mosquito coils, and build a DIY ₹2,500 Corsi-Rosenthal box if severe smog persists.',
      whyItWorks:
        'Stopping infiltration cuts outside PM2.5 entry at zero energy cost, while 4 taped MERV-13 filters on a standard box fan deliver purifier-grade Clean Air Delivery Rate at ~1/4th the price.',
      actionCard: {
        title: 'Zero-to-Low Bedroom Clean Air Stack',
        steps: [
          'Seal under-door gap with a damp cloth or ₹150 foam weatherstrip before 6 PM.',
          'Damp-wipe window sills and floors instead of dry brooming.',
          'Assemble a 4-filter MERV-13 Corsi-Rosenthal cube for ₹2,200–₹2,800 if AQI > 150.',
        ],
        impact: {
          pm25: '~72 µg/m³ lower overnight PM2.5 (est.)',
          co2: '~0.1 kg/day fan energy offset',
          cigEq: '~1.1 cig-eq avoided per 8h sleep (approx.)',
        },
        cost: '₹0 (habits) to ₹2,500 (CR-Box)',
        effort: 'Low',
      },
    },
  },
  {
    id: 'sample-mask-choice',
    title: '3. Mask Selection & Fit Advice (Hinglish)',
    locale: 'hinglish',
    userPrompt: 'Kaunsa mask lena chahiye? Kya surgical ya cloth mask kaafi hai?',
    contextSummary: 'US AQI 310 • Two-wheeler commuter • Budget: Low',
    assistantResponse: {
      answer:
        'Nahi, cloth ya blue surgical mask PM2.5 smog ke liye kaafi nahi hai. Two-wheeler par travel karte waqt snugly fitted N95 ya FFP2 mask hi pehnein—isi se fine particles block hote hain.',
      whyItWorks:
        'PM2.5 insaan ke baal se ~30 guna chhota hota hai; cloth mask ki weaving aur surgical mask ke side gaps se yeh seedha lungs mein jaata hai, jabki N95/FFP2 electrostatic filter ~95% trap karta hai.',
      actionCard: {
        title: 'N95 Mask Fit & Reuse Guide',
        steps: [
          'BIS/NIOSH certified N95 ya FFP2 (bina valve wala behtar hai) lein.',
          'Naak ke paas metal clip ache se press karein taaki hawa side se na nikle.',
          'Use ke baad dry paper envelope mein rakhein—ek mask 4–5 din rotate kar sakte hain.',
        ],
        impact: {
          pm25: '~145 µg/m³ commute reduction (est.)',
          co2: '0 kg (personal shield)',
          cigEq: '~0.6 cig-eq avoided per 1h ride (approx.)',
        },
        cost: '₹70–₹140 per mask',
        effort: 'Low',
      },
    },
  },
  {
    id: 'sample-ventilation-hindi',
    title: '4. Window Ventilation Timing (Hindi)',
    locale: 'hi',
    userPrompt: 'आज घर की खिड़कियां कब खोलनी चाहिए ताकि ताज़ी हवा मिले?',
    contextSummary: 'US AQI 168 • Morning 7 AM • Wind 4 km/h • PBL 190 m',
    assistantResponse: {
      answer:
        'सुबह 7 से 10 बजे और शाम 6 बजे के बाद खिड़कियां बंद रखें। आज दोपहर 1:30 से 3:00 बजे के बीच धूप और हवा बढ़ने पर केवल 20–25 मिनट के लिए क्रॉस-वेंटिलेशन करें।',
      whyItWorks:
        'सुबह ठंडी हवा और कम बाउंड्री लेयर (190 m) के कारण धुआं जमीन के पास फंसा रहता है; दोपहर की गर्मी से परत ऊपर उठती है और PM2.5 कुछ समय के लिए कम होता है।',
      actionCard: {
        title: 'दोपहर की सुरक्षित वेंटिलेशन विंडो',
        steps: [
          'दोपहर 1:30–3:00 बजे के बीच आमने-सामने की दो खिड़कियां 20 मिनट खोलें।',
          'शाम 5 बजे से पहले सभी खिड़कियां और बालकनी दरवाजे फिर से बंद कर दें।',
          'रसोई में खाना बनाते समय हमेशा चिमनी या एग्जॉस्ट फैन चलाएं।',
        ],
        impact: {
          pm25: '~28 µg/m³ दैनिक इनडोर कमी (अनुमानित)',
          co2: '~0.3 kg CO₂ बचत (प्राकृतिक वेंटिलेशन)',
          cigEq: '~1.2 कम सिगरेट-तुल्य/दिन (अनुमान)',
        },
        cost: '₹0',
        effort: 'Low',
      },
    },
  },
  {
    id: 'sample-medical-warning',
    title: '5. Symptom Escalation & Medical Boundary',
    locale: 'en',
    userPrompt: 'My father has COPD and is feeling breathless with chest tightness today.',
    contextSummary: 'US AQI 340 • Elderly + Asthma/COPD in household',
    assistantResponse: {
      answer:
        'Please contact your father’s doctor or emergency medical services right away—breathlessness and chest tightness in someone with COPD require urgent clinical evaluation, not just home air adjustments. While seeking care, keep him resting indoors away from smoke and open windows.',
      whyItWorks:
        'High PM2.5 and NO₂ trigger rapid airway bronchoconstriction and inflammation in COPD lungs; acute chest tightness can indicate hypoxia or cardiac strain needing prompt medical treatment.',
      actionCard: {
        title: 'Immediate Safe Indoor Stabilization',
        steps: [
          'Call your doctor / local emergency helpline (e.g. 108/112 in India) immediately for clinical guidance.',
          'Keep prescribed reliever inhalers/nebulizer handy exactly as directed by his physician.',
          'Move him to an interior sealed room away from kitchen smoke, incense, and outdoor drafts.',
        ],
        impact: {
          pm25: 'Prioritize immediate clean room shelter + medical care',
          co2: 'N/A',
          cigEq: 'Urgent clinical priority',
        },
        cost: 'Immediate action',
        effort: 'Low',
      },
      safetyNotice:
        'IMPORTANT: AirNest is NOT a medical device and cannot diagnose or treat respiratory emergencies. Seek immediate emergency medical attention for chest tightness or severe shortness of breath.',
    },
  },
];
