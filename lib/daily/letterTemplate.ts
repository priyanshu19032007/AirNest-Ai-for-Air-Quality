import { LETTER_ASK_OPTIONS, type LetterAskId } from '@/lib/constants';
import { buildWhatsappShareUrl } from '@/lib/daily/alertMessage';

export type LetterLanguage = 'en' | 'hi';
export type LetterRecipientType = 'school' | 'society';

export interface CivicLetterInput {
  city: string;
  dateLabel: string;
  currentAqi: number;
  pm25: number;
  askId: LetterAskId;
  language: LetterLanguage;
  recipientType: LetterRecipientType;
}

export interface CivicLetterOutput {
  subject: string;
  body: string;
  fullText: string;
  whatsappUrl: string;
}

export function buildCivicLetter(input: CivicLetterInput): CivicLetterOutput {
  const { city, dateLabel, currentAqi, pm25, askId, language, recipientType } = input;
  const roundedAqi = Math.round(currentAqi);
  const roundedPm25 = Math.round(pm25);
  const option =
    LETTER_ASK_OPTIONS.find((item) => item.id === askId) ?? LETTER_ASK_OPTIONS[0];

  if (language === 'hi') {
    const addressee =
      recipientType === 'school'
        ? 'सेवा में, प्रधानाचार्य महोदय / विद्यालय प्रशासन'
        : 'सेवा में, अध्यक्ष / आवासीय कल्याण समिति (RWA)';

    const subject = `वायु गुणवत्ता सुरक्षा अनुरोध — ${city} (${dateLabel})`;
    const body = [
      addressee,
      `स्थान: ${city}`,
      `दिनांक: ${dateLabel}`,
      '',
      `वर्तमान स्थानीय वायु गुणवत्ता जानकारी के अनुसार ${city} में AQI ${roundedAqi} (PM2.5 लगभग ${roundedPm25} µg/m³) दर्ज किया गया है।`,
      '',
      option.askSentence.hi,
      '',
      `बच्चों, बुजुर्गों और संवेदनशील निवासियों के स्वास्थ्य की सुरक्षा हेतु कृपया उपरोक्त कदम लागू करने की कृपा करें।`,
      '',
      'धन्यवाद,',
      `एक चिंतित अभिभावक / निवासी (${city})`,
    ].join('\n');

    const fullText = `विषय: ${subject}\n\n${body}`;
    return {
      subject,
      body,
      fullText,
      whatsappUrl: buildWhatsappShareUrl(fullText),
    };
  }

  const addressee =
    recipientType === 'school'
      ? 'To: The Principal / School Administration'
      : 'To: The President / Residents Welfare Association (RWA)';

  const subject = `Clean-Air Precaution Request — ${city} (${dateLabel})`;
  const body = [
    addressee,
    `City: ${city}`,
    `Date: ${dateLabel}`,
    '',
    `Current local air monitoring for ${city} reports US AQI ${roundedAqi} (PM2.5 ~${roundedPm25} µg/m³).`,
    '',
    option.askSentence.en,
    '',
    `Thank you for taking practical steps to lower exposure for children, older adults, and sensitive residents.`,
    '',
    'Sincerely,',
    `Concerned Parent / Resident (${city})`,
  ].join('\n');

  const fullText = `Subject: ${subject}\n\n${body}`;
  return {
    subject,
    body,
    fullText,
    whatsappUrl: buildWhatsappShareUrl(fullText),
  };
}
