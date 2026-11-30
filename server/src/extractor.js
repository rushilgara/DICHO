/**
 * DICHO Deterministic Multilingual Shipment Extraction Engine
 * Supports native Telugu script (తెలుగు), native Hindi script (हिन्दी),
 * English, transliterations, and natural code-switching.
 * 100% local, fast, predictable, and zero-cost.
 */

// Digits mapping for Indic scripts
const INDIC_DIGITS_MAP = {
  // Telugu digits: ౦ ౧ ౨ ౩ ౪ ౫ ౬ ౭ ౮ ౯
  '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4',
  '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
  // Devanagari digits: ० १ २ ३ ४ ५ ६ ७ ८ ९
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
};

// Spoken numbers map (English, Hindi, Telugu transliterated and script)
const NUMBER_WORDS = {
  'zero': 0, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
  'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20,
  'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70,
  'eighty': 80, 'ninety': 90, 'hundred': 100, 'thousand': 1000,
  // Hindi transliterated & script
  'ek': 1, 'एक': 1, 'do': 2, 'दो': 2, 'teen': 3, 'तीन': 3,
  'chaar': 4, 'चार': 4, 'paanch': 5, 'पाँच': 5, 'पांच': 5,
  'chhe': 6, 'छह': 6, 'छः': 6, 'saat': 7, 'सात': 7,
  'aath': 8, 'आठ': 8, 'nau': 9, 'नौ': 9, 'dus': 10, 'दस': 10,
  'sau': 100, 'सौ': 100, 'hazaar': 1000, 'हज़ार': 1000, 'हजार': 1000,
  // Telugu transliterated & script
  'okati': 1, 'ఒకటి': 1, 'rendu': 2, 'రెండు': 2, 'moodu': 3, 'మూడు': 3,
  'naalugu': 4, 'నాలుగు': 4, 'aidu': 5, 'ఐదు': 5,
  'aaru': 6, 'ఆరు': 6, 'yedu': 7, 'ఏడు': 7, 'enimidi': 8, 'ఎనిమిది': 8,
  'tommidi': 9, 'తొమ్మిది': 9, 'padi': 10, 'పది': 10,
  'vanda': 100, 'vandalu': 100, 'వంద': 100, 'వందలు': 100,
  'veyyi': 1000, 'vela': 1000, 'వెయ్యి': 1000, 'వేల': 1000
};

// Normalize text: collapse whitespace and convert Indic numerals to Arabic numerals
export function normalizeText(text) {
  if (!text) return '';
  let str = text.trim().replace(/\s+/g, ' ');
  for (const [indic, standard] of Object.entries(INDIC_DIGITS_MAP)) {
    str = str.split(indic).join(standard);
  }
  return str;
}

// Spoken words that only multiply a preceding number by 1000 (never standalone 1000)
const MULTIPLIER_ONLY_THOUSANDS = new Set(['vela', 'వేల']);

// Convert word phrases like "five hundred", "600", "ఆరు వందలు", "छह सौ" into numerical values
export function parseSpokenNumber(str) {
  if (!str) return null;
  let clean = normalizeText(str).toLowerCase().replace(/,/g, '');
  if (/^\d+$/.test(clean)) {
    return parseInt(clean, 10);
  }

  // Strip Telugu temporal expressions ("ఈ వేళ", "వచ్చిన వేళ", "రావాల్సిన వేళ", etc.)
  // before tokenizing so they are never mistaken for the quantity 1000.
  clean = clean.replace(
    /(?:^|[\s,.\-!?:;])(?:ఈ|ఆ|వచ్చిన|రావాల్సిన|ee|aa|vachina|ravalsina)\s+(?:వేళ|వేల|vela)(?=$|[\s,.\-!?:;])/gi,
    ' '
  ).trim();

  if (!clean) return null;

  const tokens = clean.split(/[\s-]+/);
  let total = 0;
  let current = 0;
  let matched = false;

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      current += parseInt(token, 10);
      matched = true;
    } else if (NUMBER_WORDS[token] !== undefined) {
      const val = NUMBER_WORDS[token];
      if (val === 100) {
        current = (current === 0 ? 1 : current) * 100;
        matched = true;
      } else if (val === 1000) {
        if (MULTIPLIER_ONLY_THOUSANDS.has(token) && current === 0) {
          // "వేల" / "vela" without a preceding multiplier is ambiguous/temporal, not 1000
          continue;
        }
        current = (current === 0 ? 1 : current) * val;
        total += current;
        current = 0;
        matched = true;
      } else {
        current += val;
        matched = true;
      }
    }
  }

  total += current;
  return matched ? total : null;
}

// Extract Consignment or Shipment ID
export function extractConsignmentId(text) {
  const patterns = [
    /\b(cn|consignment|shipment|lr|bol|awb|inv|invoice)[\s#:-]*([a-z0-9]{3,12})\b/i,
    /\b([a-z]{2,4}-\d{4,8})\b/i,
    /\bcn[\s-]?(\d{4,8})\b/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      if (match[2]) {
        const prefix = match[1].toUpperCase().startsWith('CN') ? 'CN' : match[1].toUpperCase();
        const num = match[2].toUpperCase().replace(/^[-#]/, '');
        return `${prefix}-${num}`;
      }
      return match[1].toUpperCase();
    }
  }

  return '';
}

// Extract Supplier Name
export function extractSupplier(text) {
  const patterns = [
    /(?:from|supplier(?:\s+is)?|vendor(?:\s+is)?|sent\s+by|dispatched\s+by|నుండి|నుంచి|से)\s+([A-Z\u0C00-\u0C7F\u0900-\u097F][a-zA-Z0-9\s&.,'-\u0C00-\u0C7F\u0900-\u097F]{2,35}?)(?=\s+(?:consignment|shipment|today|we|received|expected|having|with|delivered|arrived|\.|\,|$))/i,
    /([A-Z][a-zA-Z0-9\s&.,'-]{2,30}?)\s+(?:textiles|logistics|enterprises|industries|pvt|ltd|limited|corp|supplies|solutions)\b/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const candidate = match[1].trim().replace(/^(the|a|an)\s+/i, '');
      if (!/^(shipment|consignment|today|warehouse|truck|order|boxes|pieces|units)$/i.test(candidate)) {
        return candidate;
      }
    }
  }

  return '';
}

// Extract Product Name (multilingual)
export function extractProduct(text) {
  // Check known warehouse commodities first
  const knownGoods = [
    'Waffle T-Shirts', 'Waffle T-Shirt', 'వాఫిల్ టీ షర్ట్స్', 'వాఫిల్ టీ-షర్ట్స్', 'వాఫిల్ టీషర్టులు', 'వాఫిల్ టీ-షర్టులు', 'వాఫిల్ టీ షర్టులు', 'वॉफल टी-शर्ट', 'वाफल टी-शर्ट',
    'T-Shirts', 'T-Shirt', 'టీ-షర్ట్స్', 'టీ షర్ట్స్', 'టీషర్టులు', 'टी-शर्ट',
    'Basmati Rice', 'బాస్మతి రైస్', 'बासमती चावल', 'चावल',
    'Safety Helmets', 'Industrial Safety Helmets', 'హెల్మెట్లు', 'हेलमेट',
    'Corrugated Boxes', 'బాక్సులు', 'कार्टन', 'डिब्बे',
    'LED Bay Lights', 'LED Lights', 'లైట్లు', 'लाइट्स',
    'Cotton Kurtis', 'Denim Jeans', 'Motor Oil Cans', 'Brake Pads'
  ];

  for (const good of knownGoods) {
    if (new RegExp(good, 'i').test(text)) {
      // Return normalized English label if it matches Hindi/Telugu variant
      if (
        good === 'వాఫిల్ టీ షర్ట్స్' ||
        good === 'వాఫిల్ టీ-షర్ట్స్' ||
        good === 'వాఫిల్ టీషర్టులు' ||
        good === 'వాఫిల్ టీ-షర్టులు' ||
        good === 'వాఫిల్ టీ షర్టులు' ||
        good === 'वॉफल टी-शर्ट' ||
        good === 'वाफल टी-शर्ट'
      ) return 'Waffle T-Shirts';
      if (good === 'టీ-షర్ట్స్' || good === 'టీ షర్ట్స్' || good === 'టీషర్టులు' || good === 'टी-शर्ट') return 'T-Shirts';
      if (good === 'బాస్మతి రైస్' || good === 'बासमती चावल' || good === 'चावल') return 'Basmati Rice';
      if (good === 'హెల్మెట్లు' || good === 'हेलमेट') return 'Safety Helmets';
      return good;
    }
  }

  // Look for patterns like "shipment of X", "delivery of X", "received X", "expected X"
  const patterns = [
    /(?:expected|ordered)\s+(?:\d+\s+)?(?:pieces|pcs|units|cartons|bags|boxes\s+of\s+)?([a-zA-Z0-9\s\-/()]{3,35}?)(?=\.|\,|\s+(?:from|we|physically|counted|received|only|but|short|missing|damaged))/i,
    /(?:shipment|delivery|order|consignment)\s+of\s+(?:\d+\s+)?(?:pieces|pcs|units|cartons|bags|boxes\s+of\s+)?([a-zA-Z0-9\s\-/()]{3,40}?)(?=\.|\,|\s+(?:we|from|physically|counted|expected|received|only|but|with|short|missing|damaged|all))/i,
    /(\d+)\s+([a-zA-Z0-9\s\-/()]{3,30}?)\s+(?:రావాలి|రావాల్సింది|ఆనే\s+थे|आने\s+थे)/i,
    /(?:received|counted|unloaded|delivered)\s+(?:\d+\s+)?(?:pieces|pcs|units|cartons|bags|boxes\s+of\s+)?([a-zA-Z0-9\s\-/()]{3,35}?)(?=\.|\,|\s+(?:from|we|physically|expected|only|but|short|missing|damaged))/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      const candidate = match[2] || match[1];
      const clean = candidate.trim()
        .replace(/^(the|a|an|only)\s+/i, '')
        .replace(/\b(pieces|pcs|units|boxes|bags|cartons|items)\b/gi, '')
        .trim();
      if (clean.length > 2 && !/^(shipment|consignment|order|inventory|goods|material|in\s+good\s+condition|good\s+condition|intact|fine|damaged|missing)$/i.test(clean)) {
        return clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
    }
  }

  return 'Warehouse Shipment';
}

// Extract Expected Quantity (English, Telugu, Hindi)
export function extractExpectedQuantity(text) {
  const patterns = [
    // Telugu script: "600 waffle T-shirts రావాలి" or "600 రావాలి"
    /(\d+)\s*(?:[^\d\.\,\n]{0,35})?\s*(?:రావాలి|రావాల్సింది|రావలసినవి)/i,
    /(\d+|[a-z\u0C00-\u0C7F\s-]+?)\s*(?:pieces|pcs|units|t-shirts|boxes|bags)?\s*(?:రావాలి|రావాల్సింది|రావలసినవి)/i,
    // Hindi script: "500 चावल के बैग आने थे" or "600 टी-शर्ट आने थे" or "600 आने थे"
    /(\d+)\s*(?:[^\d\.\,\n]{0,35})?\s*(?:आने\s+थे|आना\s+था|चाहिए\s+थे|आने\s+का\s+था)/i,
    /(\d+|[a-z\u0900-\u097F\s-]+?)\s*(?:pieces|pcs|units|टी-शर्ट|बॉक्स|बैग)?\s*(?:आने\s+थे|आना\s+था|चाहिए\s+थे|आने\s+का\s+था)/i,
    // Direct English digits: "expected 600", "expected 250 cartons", "expected to receive 600"
    /(?:expected|ordered|invoice(?:\s+qty)?|bill(?:\s+quantity)?)[\s:]*(?:to\s+receive\s+)?(\d+)\b/i,
    // English patterns
    /(?:expected|ordered|invoice(?:\s+qty)?|bill(?:\s+quantity)?|ravalsindi|chahiye\s+tha|total\s+expected)[\s:]*([a-z0-9\s-]+?)(?:\s*(?:pieces|pcs|units|boxes|bags|cartons|items|nos|numbers|\.|\,|$))/i,
    /(?:shipment|delivery|consignment|order)\s+of\s+([a-z0-9\s-]+?)(?:\s*(?:pieces|pcs|units|boxes|bags|cartons|items|nos|numbers))\b/i,
    /(?:shipment|delivery|consignment)\s+of\s+(\d+)\b/i,
    /(?:delivered|received)\s+(\d+)\s*(?:bags|pieces|pcs|boxes|units|cartons)\s+(?:expected|ordered)/i,
    /(?:delivered|dispatched)\s+(\d+)\s*(?:bags|pieces|pcs|boxes|units|cartons)/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const num = parseSpokenNumber(match[1]);
      if (num !== null && num > 0) return num;
    }
  }

  return null;
}

// Extract Received / Counted Quantity (English, Telugu, Hindi)
export function extractReceivedQuantity(text) {
  const patterns = [
    // Telugu script: "500 మాత్రమే వచ్చాయి" or "500 వచ్చాయి"
    /(\d+|[a-z\u0C00-\u0C7F\s-]+?)\s*(?:మాత్రమే\s+వచ్చాయి|వచ్చాయి|వచ్చింది|అందినవి|లభించాయి)/i,
    /(?:వచ్చాయి|వచ్చింది)[\s:]*(\d+)/i,
    // Hindi script: "सिर्फ 480 मिले", "500 ही आए", "500 मिले"
    /(?:सिर्फ|केवल)\s*(\d+)\s*(?:ही\s+)?(?:मिले|आए|प्राप्त\s+हुए)?/i,
    /(\d+|[a-z\u0900-\u097F\s-]+?)\s*(?:ही\s+आए|ही\s+मिले|मिले|आए|प्राप्त\s+हुए)/i,
    /(?:मिले|आए)[\s:]*(\d+)/i,
    // Direct English digits before or after: "500 cartons received", "received 500", "counted 500", "received 245"
    /(\d+)\s*(?:pieces|pcs|units|boxes|bags|cartons|items|nos)?\s*(?:physically\s+counted|counted|received|arrived|unloaded|got|intact)\b/i,
    /(?:only\s+)?(?:received|counted|unloaded|got)\s*(?:only\s*)?(\d+)\b/i,
    // English patterns
    /(?:physically\s+counted|counted\s+only|physical\s+count|counted|physically\s+received|actual\s+received)[\s:]*(?:only\s*)?([a-z0-9\s-]+?)(?:\s*(?:pieces|pcs|units|boxes|bags|cartons|items|nos|numbers|\.|\,|$))/i,
    /(?:only\s+)?(\d+)\s*(?:pieces|pcs|units|boxes|bags|cartons)\s*(?:physically\s+counted|counted|received\s+in\s+good\s+condition|intact)/i,
    /(?:counted|good\s+condition)[\s:]*(\d+)/i,
    /(?:vachindi|vachayi|mili|aaya)[\s:]*(\d+)/i,
    /all\s+(\d+)\s*(?:pieces|pcs|units|boxes|bags|cartons)?\s*(?:physically\s+counted|received|counted|intact)/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const num = parseSpokenNumber(match[1]);
      if (num !== null && num >= 0) return num;
    }
  }

  // Secondary English
  const secondary = /(?:we\s+)?received\s+(?:only\s+)?(\d+)\s*(?:pieces|pcs|units|boxes|bags|cartons)/i;
  const match = text.match(secondary);
  if (match && match[1]) {
    const num = parseSpokenNumber(match[1]);
    if (num !== null && num >= 0) return num;
  }

  return null;
}

// Extract Missing / Short Quantity (English, Telugu, Hindi)
export function extractMissingQuantity(text) {
  const patterns = [
    // Telugu script: "100 మిస్సింగ్" or "100 తక్కువ"
    /(\d+|[a-z\u0C00-\u0C7F\s-]+?)\s*(?:pieces|pcs|పీసులు)?\s*(?:మిస్సింగ్|తక్కువ|షార్ట్|రాలేదు)/i,
    // Hindi script: "20 बैग कम हैं", "100 पीस कम हैं" or "100 मिसिंग"
    /(\d+)\s*(?:बैग|पीस|कार्टन|बॉक्स)?\s*(?:कम\s+हैं|कम\s+है|मिसिंग|गायब|शॉर्ट)/i,
    /(\d+|[a-z\u0900-\u097F\s-]+?)\s*(?:pieces|pcs|पीस|बैग)?\s*(?:कम\s+हैं|कम\s+है|मिसिंग|गायब|शॉर्ट)/i,
    // English
    /(\d+|[a-z\s-]+)\s*(?:pieces|pcs|units|boxes|bags|cartons|items)?\s*(?:are\s+)?(?:missing|short|shortage|gayab|kam|taggindi|poyindi)/i,
    /(?:missing|short|shortage|short\s+by)[\s:]*(\d+|[a-z\s-]+)/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const num = parseSpokenNumber(match[1]);
      if (num !== null && num >= 0) return num;
    }
  }

  return null;
}

// Extract Damaged Quantity (English, Telugu, Hindi)
export function extractDamagedQuantity(text) {
  const patterns = [
    // Direct English digits: "5 cartons were damaged", "5 were damaged", "5 damaged"
    /(\d+)\s*(?:cartons|boxes|pieces|pcs|bags|units)?\s*(?:were\s+)?(?:damaged|broken|punctured|torn|crushed|defective)\b/i,
    // Telugu script: "5 డ్యామేజ్" or "5 పాడయ్యాయి"
    /(\d+|[a-z\u0C00-\u0C7F\s-]+?)\s*(?:pieces|pcs|బ్యాగులు|బాక్సులు)?\s*(?:డ్యామేజ్|పాడయ్యాయి|విరిగిపోయాయి|చిరిగిపోయాయి)/i,
    // Hindi script: "5 पीस डैमेज हैं" or "5 टूटे हुए"
    /(\d+|[a-z\u0900-\u097F\s-]+?)\s*(?:pieces|pcs|पीस|बैग)?\s*(?:डैमेज\s+हैं|डैमेज|टूटे\s+हुए|खराब|फटे\s+हुए)/i,
    // English
    /(\d+|[a-z\s-]+)\s*(?:pieces|pcs|units|boxes|bags|cartons|items)?\s*(?:are\s+)?(?:damaged|broken|punctured|torn|crushed|defective|tuta\s+hua|kharab|damage\s+ayyayi|padu\s+ayyayi)/i,
    /(?:damaged|broken|defective|torn)[\s:]*(\d+|[a-z\s-]+)/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const num = parseSpokenNumber(match[1]);
      if (num !== null && num >= 0) return num;
    }
  }

  return null;
}

/**
 * Main Extraction Function
 */
export function extractShipmentRecord(transcript, audioLanguage = 'en-IN') {
  if (!transcript || typeof transcript !== 'string' || transcript.trim().length === 0) {
    return {
      success: false,
      error: 'Empty transcript provided',
      data: null,
      clarifications: ['Please speak or type your shipment description.']
    };
  }

  const raw = transcript.trim();
  const normalized = normalizeText(raw);

  const consignment_id = extractConsignmentId(normalized);
  const supplier_name = extractSupplier(normalized);
  const product_name = extractProduct(normalized) || 'Warehouse Shipment';

  let expected_quantity = extractExpectedQuantity(normalized);
  let received_quantity = extractReceivedQuantity(normalized);
  let missing_quantity = extractMissingQuantity(normalized);
  let damaged_quantity = extractDamagedQuantity(normalized);

  // If damaged is not mentioned, default to 0
  if (damaged_quantity === null) {
    damaged_quantity = 0;
  }

  // Handle "all 1200 received"
  const allMatch = normalized.match(/all\s+(\d+)\s*(?:pieces|pcs|units|boxes|bags|cartons)?/i);
  if (allMatch && expected_quantity === null) {
    expected_quantity = parseInt(allMatch[1], 10);
    if (received_quantity === null) {
      received_quantity = expected_quantity;
    }
  }

  // If expected and missing are given, calculate received:
  if (expected_quantity !== null && received_quantity === null && missing_quantity !== null) {
    received_quantity = Math.max(0, expected_quantity - missing_quantity - damaged_quantity);
  }

  // If "all X received" or "everything received intact", then expected = received
  const isExplicitComplete = /\b(all|entire|full|complete|everything|అన్నీ|సరిపోయాయి|सब|सभी)\b/i.test(normalized);
  if (expected_quantity === null && received_quantity !== null && missing_quantity === null && isExplicitComplete) {
    expected_quantity = received_quantity + damaged_quantity;
  }

  // If expected and received are known, calculate missing deterministically:
  if (expected_quantity !== null && received_quantity !== null) {
    const calculatedMissing = Math.max(0, expected_quantity - received_quantity - damaged_quantity);
    if (missing_quantity === null) {
      missing_quantity = calculatedMissing;
    }
  } else if (missing_quantity === null) {
    missing_quantity = 0;
  }

  // If received is known and expected not given, but missing is mentioned:
  if (received_quantity !== null && expected_quantity === null && missing_quantity > 0) {
    expected_quantity = received_quantity + missing_quantity + damaged_quantity;
  }

  // Defaults
  if (expected_quantity === null) expected_quantity = 0;
  if (received_quantity === null) received_quantity = 0;

  // Discrepancy & Status classification
  let discrepancy_type = 'none';
  let status = 'Complete';
  let discrepancy_message = '';

  const exp = expected_quantity;
  const rec = received_quantity;
  const mis = missing_quantity;
  const dam = damaged_quantity;

  if (mis > 0 && dam > 0) {
    discrepancy_type = 'short_and_damaged';
    status = 'Discrepancy';
    discrepancy_message = `Short shipment and damaged goods detected (${mis} missing, ${dam} damaged). Please verify with supplier.`;
  } else if (mis > 0) {
    discrepancy_type = 'short_shipment';
    status = 'Discrepancy';
    discrepancy_message = `Short shipment detected (${mis} missing). Please verify with supplier.`;
  } else if (dam > 0) {
    discrepancy_type = 'damaged_goods';
    status = 'Discrepancy';
    discrepancy_message = `Damaged goods detected (${dam} items damaged). File claim with logistics handler.`;
  } else if (exp > 0 && rec > exp) {
    discrepancy_type = 'excess_shipment';
    status = 'Discrepancy';
    discrepancy_message = `Excess quantity received (${rec - exp} extra pieces). Hold for supervisor review.`;
  } else if (exp === 0 || rec === 0) {
    status = 'Pending Review';
  }

  if (/\b(?:discrepancy|review|verify|check|hold|డిస్క్రెపెన్సీ|डिस्क्रेपेंसी)\b/i.test(normalized) && status === 'Complete') {
    status = 'Pending Review';
  }

  // Clarifications
  const clarifications = [];
  if (expected_quantity === 0) {
    clarifications.push('What is the expected quantity on the invoice?');
  }
  if (received_quantity === 0) {
    clarifications.push('How many pieces were physically counted and received?');
  }
  if (!supplier_name) {
    clarifications.push('Which supplier or vendor sent this shipment?');
  }
  if (!consignment_id) {
    clarifications.push('What is the consignment or LR / tracking number?');
  }

  const today = new Date().toISOString().split('T')[0];

  return {
    success: true,
    data: {
      consignment_id: consignment_id || '',
      product_name,
      supplier_name,
      expected_quantity,
      received_quantity,
      missing_quantity,
      damaged_quantity,
      discrepancy_type,
      discrepancy_message,
      receiving_date: today,
      notes: raw,
      status,
      transcript: raw,
      audio_language: audioLanguage
    },
    clarifications
  };
}
