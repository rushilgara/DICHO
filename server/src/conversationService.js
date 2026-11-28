/**
 * DICHO Conversational Intelligence & Localization Service
 * Constructs natural, contextual warehouse assistant responses
 * strictly from actual extracted data in Telugu, Hindi, and English.
 */

/**
 * Detects the dominant spoken language from the actual transcript content.
 * Prioritizes script detection (Telugu, Devanagari) and domain keywords.
 * Never defaults to English if Telugu or Hindi script/phrasing is present.
 * @param {string} transcript - The spoken text
 * @param {string} fallbackLang - User's selected language in UI
 * @returns {string} 'te-IN' | 'hi-IN' | 'en-IN'
 */
export function detectDominantLanguage(transcript = '', fallbackLang = 'en-IN') {
  if (!transcript || typeof transcript !== 'string') {
    return fallbackLang && fallbackLang !== 'auto' ? fallbackLang : 'en-IN';
  }

  const text = transcript.trim();

  // 1. Native Script Detection (Strongest Signal)
  const hasTeluguScript = /[\u0C00-\u0C7F]/.test(text);
  const hasDevanagariScript = /[\u0900-\u097F]/.test(text);

  if (hasTeluguScript) return 'te-IN';
  if (hasDevanagariScript) return 'hi-IN';

  // 2. Romanized / Transliterated Keyword Detection
  const lower = text.toLowerCase();

  const teluguKeywords = [
    'ravali', 'ravalsindi', 'vachayi', 'vachindi', 'taggindi', 'choodandi',
    'consignment lo', 'mottham', 'matrame', 'missing unnayi', 'discrepancy ga'
  ];
  const hindiKeywords = [
    'aane the', 'aana tha', 'mili', 'mile', 'kam hai', 'kam hain', 'chahiye tha',
    'prapt hue', 'sirf', 'report banao', 'discrepancy darj'
  ];

  if (teluguKeywords.some((kw) => lower.includes(kw))) return 'te-IN';
  if (hindiKeywords.some((kw) => lower.includes(kw))) return 'hi-IN';

  // 3. Honor user selection if specific, otherwise default to English (India)
  if (fallbackLang && fallbackLang !== 'auto') {
    if (fallbackLang.startsWith('te')) return 'te-IN';
    if (fallbackLang.startsWith('hi')) return 'hi-IN';
    return 'en-IN';
  }

  return 'en-IN';
}

/**
 * Generates contextual assistant response based on extracted quantities and discrepancy state.
 * @param {object} extractedData - The structured shipment data
 * @param {string} language - 'te-IN' | 'hi-IN' | 'en-IN' | 'auto'
 * @param {string[]} clarifications - Identified missing fields
 * @returns {string} Natural spoken response in speaker's language
 */
export function generateAssistantResponse(extractedData, language = 'en-IN', clarifications = []) {
  if (!extractedData) {
    return getFallbackPrompt(language);
  }

  const langCode = (language || 'en-IN').toLowerCase();
  const isTelugu = langCode.startsWith('te') || langCode === 'tel';
  const isHindi = langCode.startsWith('hi') || langCode === 'hin';

  const {
    product_name = 'Shipment',
    expected_quantity = 0,
    received_quantity = 0,
    missing_quantity = 0,
    damaged_quantity = 0
  } = extractedData;

  const exp = expected_quantity;
  const rec = received_quantity;
  const mis = missing_quantity;
  const dam = damaged_quantity;

  // Case 1: Clarification needed when expected or received quantity is not stated
  if (exp === 0 || rec === 0) {
    if (isTelugu) {
      if (exp === 0 && rec > 0) {
        return `${rec} ${product_name} వచ్చాయి. ఇన్వాయిస్ ప్రకారం మొత్తం ఎన్ని పీసులు లేదా కార్టన్లు రావాల్సి ఉందో దయచేసి చెప్పండి?`;
      }
      if (rec === 0 && exp > 0) {
        return `${exp} ${product_name} రావాల్సి ఉంది. మీరు భౌతికంగా ఎన్ని పీసులు స్వీకరించారో దయచేసి చెప్పండి?`;
      }
      return `${product_name} వివరాలు గుర్తించాను. ఇన్వాయిస్ ప్రకారం ఎన్ని పీసులు రావాలి, మరియు ఎన్ని వచ్చాయి?`;
    }

    if (isHindi) {
      if (exp === 0 && rec > 0) {
        return `${rec} ${product_name} प्राप्त हुए। कृपया बताएं इनवॉइस के अनुसार कितने पीस या कार्टन आने थे?`;
      }
      if (rec === 0 && exp > 0) {
        return `${exp} ${product_name} आने थे। आपने भौतिक रूप से कितने पीस गिने हैं?`;
      }
      return `${product_name} की जानकारी मिली। कृपया बताएं कितने पीस आने थे, और कितने प्राप्त हुए?`;
    }

    // Default English
    if (exp === 0 && rec > 0) {
      return `Received ${rec} ${product_name}. How many cartons or pieces were expected on the invoice?`;
    }
    if (rec === 0 && exp > 0) {
      return `Expected ${exp} ${product_name}. How many pieces did you physically count upon unloading?`;
    }
    return `I noted the shipment of ${product_name}. How many pieces were expected, and how many did you physically count?`;
  }

  // Case 2: Short shipment discrepancy
  if (mis > 0 && dam === 0) {
    if (isTelugu) {
      return `${exp} ${product_name} రావాల్సి ఉండగా ${rec} మాత్రమే వచ్చాయి. ${mis} పీసులు తక్కువగా ఉన్నట్లు గుర్తించాను. Discrepancy report సిద్ధం చేస్తున్నాను. దయచేసి వివరాలు ఒకసారి నిర్ధారించండి.`;
    }
    if (isHindi) {
      return `${exp} ${product_name} आने थे, लेकिन सिर्फ ${rec} मिले। ${mis} पीस कम हैं। Discrepancy रिपोर्ट तैयार कर रहा हूँ। कृपया विवरण सत्यापित करें।`;
    }
    return `I understood that ${exp} ${product_name} were expected and ${rec} were received. That means ${mis} pieces are missing. I am preparing the discrepancy report. Please verify and confirm.`;
  }

  // Case 3: Damaged goods discrepancy
  if (dam > 0 && mis === 0) {
    if (isTelugu) {
      return `${exp} ${product_name}లో ${rec} మంచి స్థితిలో వచ్చాయి, కానీ ${dam} డ్యామేజ్ అయ్యాయి. Discrepancy report సిద్ధం చేస్తున్నాను. దయచేసి వివరాలు ధృవీకరించండి.`;
    }
    if (isHindi) {
      return `${exp} ${product_name} में से ${rec} सही स्थिति में मिले, लेकिन ${dam} डैमेज हैं। Discrepancy रिपोर्ट तैयार कर रहा हूँ। कृपया विवरण सत्यापित करें।`;
    }
    return `Received ${rec} ${product_name} in good condition, but ${dam} pieces are damaged. I am preparing the discrepancy report. Please verify and confirm.`;
  }

  // Case 4: Short and damaged combined
  if (mis > 0 && dam > 0) {
    if (isTelugu) {
      return `${exp} ${product_name} రావాలి. ${rec} వచ్చాయి, ${mis} మిస్సింగ్ మరియు ${dam} డ్యామేజ్ అయ్యాయి. Discrepancy report నమోదు చేస్తున్నాను. దయచేసి నిర్ధారించండి.`;
    }
    if (isHindi) {
      return `${exp} ${product_name} आने थे। ${rec} मिले, ${mis} कम हैं और ${dam} डैमेज हैं। Discrepancy रिपोर्ट तैयार कर रहा हूँ। कृपया जांच कर पुष्टि करें।`;
    }
    return `${exp} ${product_name} were expected. ${rec} arrived, ${mis} are missing, and ${dam} are damaged. I am preparing the discrepancy report. Please verify and confirm.`;
  }

  // Case 5: Excess quantity received
  if (rec > exp && exp > 0) {
    const excess = rec - exp;
    if (isTelugu) {
      return `${exp} రావాల్సి ఉండగా ${rec} వచ్చాయి (${excess} ఎక్కువ). దయచేసి రికార్డు వివరాలు ఒకసారి పరిశీలించి నిర్ధారించండి.`;
    }
    if (isHindi) {
      return `${exp} आने थे लेकिन ${rec} मिले (${excess} अतिरिक्त)। कृपया रिकॉर्ड विवरण जांच कर पुष्टि करें।`;
    }
    return `${exp} were expected, but ${rec} were received (${excess} excess pieces). Please verify and confirm the record.`;
  }

  // Case 6: Perfect complete shipment
  if (isTelugu) {
    return `${rec} ${product_name} సరిగ్గా స్వీకరించబడ్డాయి. అన్ని వివరాలు సరిపోయాయి. రికార్డును ధృవీకరించి సేవ్ చేయనా?`;
  }
  if (isHindi) {
    return `${rec} ${product_name} सही सलामत प्राप्त हुए। पूरा स्टॉक मैच हो गया है। क्या मैं रिसीविंग रिकॉर्ड सेव करूँ?`;
  }
  return `Received ${rec} ${product_name} in good condition. All quantities match the invoice. Shall I confirm and save the receiving record?`;
}

function getFallbackPrompt(language) {
  const langCode = (language || 'en-IN').toLowerCase();
  if (langCode.startsWith('te') || langCode === 'tel') {
    return 'దయచేసి మీ షిప్‌మెంట్ వివరాలను సహజంగా మాట్లాడండి.';
  }
  if (langCode.startsWith('hi') || langCode === 'hin') {
    return 'कृपया अपने शिपमेंट का विवरण बोलें।';
  }
  return 'Please describe your incoming shipment naturally.';
}

export function getSaveConfirmationMessage(recordNumber, language = 'en-IN') {
  const langCode = (language || 'en-IN').toLowerCase();
  if (langCode.startsWith('te') || langCode === 'tel') {
    return `రిసీవింగ్ రికార్డు ${recordNumber} విజయవంతంగా నిర్ధారించబడింది మరియు సేవ్ చేయబడింది.`;
  }
  if (langCode.startsWith('hi') || langCode === 'hin') {
    return `रिसीविंग रिकॉर्ड ${recordNumber} सफलतापूर्वक कन्फर्म और सेव हो गया है।`;
  }
  return `Receiving record ${recordNumber} confirmed and saved successfully.`;
}
