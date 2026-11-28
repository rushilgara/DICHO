/**
 * DICHO Conversational Intelligence & Localization Service
 * Constructs natural, contextual warehouse assistant responses
 * strictly from actual extracted data in English, Telugu, and Hindi.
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
    damaged_quantity = 0,
    discrepancy_type = 'none'
  } = extractedData;

  const exp = expected_quantity;
  const rec = received_quantity;
  const mis = missing_quantity;
  const dam = damaged_quantity;

  // Case 1: Critical information missing - Ask Clarification
  if (clarifications && clarifications.length > 0 && (exp === 0 || rec === 0)) {
    if (isTelugu) {
      if (exp === 0 && rec > 0) {
        return `${rec} ${product_name} వచ్చాయి. ఇన్వాయిస్ ప్రకారం మొత్తం ఎన్ని పీసులు రావాల్సి ఉందో దయచేసి చెప్పండి?`;
      }
      return `${product_name} వివరాలు గుర్తించాను. ఇన్వాయిస్ ప్రకారం ఎన్ని పీసులు రావాలి, మరియు ఎన్ని వచ్చాయి?`;
    }

    if (isHindi) {
      if (exp === 0 && rec > 0) {
        return `${rec} ${product_name} प्राप्त हुए। कृपया बताएं इनवॉइस के अनुसार कितने पीस आने थे?`;
      }
      return `${product_name} की जानकारी मिली। कृपया बताएं कितने पीस आने थे, और कितने प्राप्त हुए?`;
    }

    // Default English
    if (exp === 0 && rec > 0) {
      return `Received ${rec} ${product_name}. How many pieces were expected on the invoice?`;
    }
    return `I noted the shipment of ${product_name}. How many pieces were expected, and how many did you physically receive?`;
  }

  // Case 2: Short shipment discrepancy
  if (mis > 0 && dam === 0) {
    if (isTelugu) {
      return `${exp} ${product_name} రావాలి, కానీ ${rec} మాత్రమే వచ్చాయి. ${mis} మిస్సింగ్ ఉన్నట్లు గుర్తించాను. డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా?`;
    }
    if (isHindi) {
      return `${exp} ${product_name} आने थे, लेकिन ${rec} ही मिले। ${mis} पीस कम हैं। क्या मैं डिस्क्रेपेंसी रिपोर्ट तैयार करूँ?`;
    }
    return `I understood that ${exp} ${product_name} were expected and ${rec} were received. That means ${mis} pieces are missing. Shall I prepare the discrepancy report?`;
  }

  // Case 3: Damaged goods discrepancy
  if (dam > 0 && mis === 0) {
    if (isTelugu) {
      return `${exp} ${product_name}లో ${rec} మంచి స్థితిలో వచ్చాయి, కానీ ${dam} డ్యామేజ్ అయ్యాయి. డిస్క్రెపెన్సీ రిపోర్ట్ నమోదు చేయనా?`;
    }
    if (isHindi) {
      return `${exp} ${product_name} में से ${rec} सही मिले, लेकिन ${dam} पीस डैमेज हैं। क्या मैं डिस्क्रेपेंसी रिपोर्ट दर्ज करूँ?`;
    }
    return `${rec} ${product_name} were counted in good condition, but ${dam} pieces are damaged. Shall I record this discrepancy report?`;
  }

  // Case 4: Short and damaged combined
  if (mis > 0 && dam > 0) {
    if (isTelugu) {
      return `${exp} ${product_name} రావాలి. ${rec} వచ్చాయి, ${mis} మిస్సింగ్ మరియు ${dam} డ్యామేజ్ అయ్యాయి. డిస్క్రెపెన్సీ రిపోర్ట్ నమోదు చేయనా?`;
    }
    if (isHindi) {
      return `${exp} ${product_name} आने थे। ${rec} मिले, ${mis} कम हैं और ${dam} डैमेज हैं। क्या मैं डिस्क्रेపेंसी रिपोर्ट तैयार करूँ?`;
    }
    return `${exp} ${product_name} were expected. ${rec} arrived, ${mis} are missing, and ${dam} are damaged. Shall I prepare the discrepancy report?`;
  }

  // Case 5: Excess quantity received
  if (rec > exp && exp > 0) {
    const excess = rec - exp;
    if (isTelugu) {
      return `${exp} రావాల్సి ఉండగా ${rec} వచ్చాయి (${excess} ఎక్కువ). రికార్డును ధృవీకరించడానికి ప్రివ్యూ చూడండి.`;
    }
    if (isHindi) {
      return `${exp} आने थे लेकिन ${rec} मिले (${excess} अतिरिक्त)। कृपया रिकॉर्ड सत्यापित करें।`;
    }
    return `${exp} were expected, but ${rec} were received (${excess} excess pieces). Please verify and confirm.`;
  }

  // Case 6: Perfect complete shipment
  if (isTelugu) {
    return `${rec} ${product_name} పూర్తి స్థాయిలో స్వీకరించబడ్డాయి. అన్ని పీసులు సరిపోయాయి. రికార్డును ధృవీకరించి సేవ్ చేయనా?`;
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
