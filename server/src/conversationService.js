import db, { generateRecordNumber, logActivity } from './db.js';
import {
  extractShipmentRecord,
  extractExpectedQuantity,
  extractReceivedQuantity,
  extractMissingQuantity,
  extractDamagedQuantity,
  extractProduct,
  extractSupplier,
  extractConsignmentId,
  parseSpokenNumber,
  normalizeText
} from './extractor.js';

/**
 * DICHO Conversational Intelligence & Context Management Engine
 * Provides multi-turn session persistence, deterministic context retention,
 * intelligent clarification handling, and localized spoken responses
 * in native Telugu, Hindi, and Indian English scripts.
 */

// In-memory conversation session registry: Map<sessionId, SessionState>
const conversationSessions = new Map();
const MAX_SESSIONS = 500;

export function createEmptyDraft(language = 'en-IN', now = new Date().toISOString()) {
  const effectiveLang = language && language !== 'auto' ? language : 'en-IN';
  return {
    consignment_id: '',
    product_name: '',
    supplier_name: '',
    expected_quantity: 0,
    received_quantity: 0,
    missing_quantity: 0,
    damaged_quantity: 0,
    discrepancy_type: 'none',
    discrepancy_message: '',
    status: 'Pending Review',
    notes: '',
    receiving_date: now.split('T')[0],
    audio_language: effectiveLang
  };
}

export function getOrCreateSession(sessionId = null, initialLanguage = 'en-IN') {
  const sid = sessionId && typeof sessionId === 'string' && sessionId.trim()
    ? sessionId.trim()
    : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  if (conversationSessions.has(sid)) {
    return conversationSessions.get(sid);
  }

  // Prune older sessions if map exceeds capacity
  if (conversationSessions.size >= MAX_SESSIONS) {
    const oldestKey = conversationSessions.keys().next().value;
    if (oldestKey) conversationSessions.delete(oldestKey);
  }

  const now = new Date().toISOString();
  const session = {
    id: sid,
    detected_language: initialLanguage && initialLanguage !== 'auto' ? initialLanguage : 'en-IN',
    conversation_history: [],
    current_draft: createEmptyDraft(initialLanguage, now),
    missing_required_fields: ['product_name', 'expected_quantity', 'received_quantity'],
    pending_clarification: null,
    session_status: 'in_progress', // 'in_progress' | 'ready_for_review' | 'confirmed' | 'saved' | 'cancelled'
    saved_record_id: null,
    saved_record: null,
    created_at: now,
    updated_at: now
  };

  conversationSessions.set(sid, session);
  return session;
}

export function resetSession(sessionId) {
  if (sessionId && conversationSessions.has(sessionId)) {
    conversationSessions.delete(sessionId);
  }
}

export function getSession(sessionId) {
  return sessionId ? conversationSessions.get(sessionId) || null : null;
}

/**
 * Detects the dominant spoken language from transcript content.
 * Prioritizes script detection (Telugu, Devanagari) and domain keywords.
 * Never defaults to English if Telugu or Hindi script/phrasing is present.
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
    'consignment lo', 'mottham', 'matrame', 'missing unnayi', 'discrepancy ga',
    'tayaru cheyi', 'namodu cheyi', 'avunu', 'ippudu save'
  ];
  const hindiKeywords = [
    'aane the', 'aana tha', 'mili', 'mile', 'kam hai', 'kam hain', 'chahiye tha',
    'prapt hue', 'sirf', 'report banao', 'discrepancy darj', 'ab save karo', 'haan'
  ];

  if (teluguKeywords.some((kw) => lower.includes(kw))) return 'te-IN';
  if (hindiKeywords.some((kw) => lower.includes(kw))) return 'hi-IN';

  // 3. User Selection Fallback
  if (fallbackLang && fallbackLang !== 'auto') {
    if (fallbackLang.startsWith('te')) return 'te-IN';
    if (fallbackLang.startsWith('hi')) return 'hi-IN';
    return fallbackLang;
  }

  return 'en-IN';
}

/**
 * Detects high-level conversational intent: 'save' | 'confirm' | 'cancel' | 'none'
 */
export function detectIntent(transcript = '', language = 'en-IN') {
  if (!transcript || typeof transcript !== 'string') return 'none';
  const clean = transcript.trim();
  const lower = clean.toLowerCase();

  // 1. SAVE INTENT
  // Telugu: "ఇప్పుడు save చేయి", "save చేయి", "సేవ్ చేయి", "సేవ్ చెయ్యండి", "సేవ్"
  // Hindi: "अब सेव करो", "सेव करो", "सेव कर दो", "सेव कीजिए"
  // English: "save it", "save record", "save now", "save", "confirm and save"
  const teluguSave = /(?:(?:ఇప్పుడు|దయచేసి|వెంటనే)\s+)?(?:save|సేవ్)(?:\s+(?:చేయి|చెయ్యండి|చేయండి|నమోదు\s+చేయి|చేసేయ్))?|(?:రికార్డు|రిపోర్ట్)\s+(?:సేవ్|save)\s+చేయి/i;
  const hindiSave = /(?:(?:अब|कृपया)\s+)?(?:सेव|save)(?:\s+(?:करो|कर\s+दो|कीजिए|करें))?|(?:रिकॉर्ड|रिपोर्ट)\s+(?:सेव|save)\s+करो/i;
  const englishSave = /\b(?:save(?:\s+it|\s+record|\s+now|\s+this)?|confirm\s+and\s+save|now\s+save)\b/i;

  if (
    teluguSave.test(clean) ||
    hindiSave.test(clean) ||
    englishSave.test(clean) ||
    /^(?:save|సేవ్|सेव)$/i.test(clean)
  ) {
    return 'save';
  }

  // 2. CANCEL INTENT
  const teluguCancel = /(?:^|[\s,.\-!?:;])(?:వద్దు|రద్దు\s+చేయి|రద్దు|ఆపు|కాన్సిల్)(?:$|[\s,.\-!?:;])/i;
  const hindiCancel = /(?:^|[\s,.\-!?:;])(?:नहीं|रद्द\s+करो|रद्द|मत\s+करो|कैंसिल)(?:$|[\s,.\-!?:;])/i;
  const englishCancel = /\b(?:no|cancel|stop|abort|don't\s+save)\b/i;

  if (teluguCancel.test(clean) || hindiCancel.test(clean) || englishCancel.test(clean)) {
    return 'cancel';
  }

  // 3. CONFIRM INTENT (affirmative response to "shall I prepare discrepancy report / confirm record")
  // Telugu: "అవును", "అవును, తయారు చేయి", "తయారు చేయి", "నమోదు చేయి", "చేయి", "ధృవీకరించు", "సరే", "ఓకే"
  // Hindi: "हाँ", "हां", "हाँ, तैयार करो", "तैयार करो", "दर्ज करो", "ठीक है", "सही है"
  // English: "yes", "confirm", "proceed", "prepare it", "create report", "add to report", "okay", "sure"
  const teluguConfirm = /(?:^|[\s,.\-!?:;])(?:అవును|తయారు\s+చేయి|నమోదు\s+చేయి|ధృవీకరించు|సరే|ఓకే|హా|హౌను)(?:$|[\s,.\-!?:;])/i;
  const hindiConfirm = /(?:^|[\s,.\-!?:;])(?:हाँ|हां|तैयार\s+करो|बनाओ|दर्ज\s+करो|ठीक\s+है|सही\s+है|कन्फर्म)(?:$|[\s,.\-!?:;])/i;
  const englishConfirm = /\b(?:yes|confirm|proceed|prepare(?:\s+it)?|create\s+report|add\s+to\s+report|okay|sure|correct)\b/i;

  // Make sure it's not a quantity statement like "500 T-shirts రావాలి"
  const hasQuantityStatement = /\d+\s*(?:రావాలి|వచ్చాయి|మిస్సింగ్|pieces|cartons|bags|boxes|आने|मिले)/i.test(clean);

  if (!hasQuantityStatement) {
    if (teluguConfirm.test(clean) || hindiConfirm.test(clean) || englishConfirm.test(clean)) {
      return 'confirm';
    }
  }

  return 'none';
}

/**
 * Saves a validated receiving draft directly to SQLite
 */
export function saveDraftToDatabase(draft, transcript = '', language = 'en-IN') {
  const recordNumber = generateRecordNumber();
  const now = new Date().toISOString();
  const today = draft.receiving_date || now.split('T')[0];

  const stmt = db.prepare(`
    INSERT INTO receiving_records (
      record_number, product_name, supplier_name, consignment_id,
      expected_quantity, received_quantity, missing_quantity, damaged_quantity,
      discrepancy_type, receiving_date, notes, status, transcript, audio_language,
      created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    recordNumber,
    draft.product_name || 'Warehouse Shipment',
    draft.supplier_name || '',
    draft.consignment_id || '',
    draft.expected_quantity || 0,
    draft.received_quantity || 0,
    draft.missing_quantity || 0,
    draft.damaged_quantity || 0,
    draft.discrepancy_type || 'none',
    today,
    draft.notes || transcript || '',
    draft.status || 'Pending Review',
    transcript || draft.transcript || '',
    language || draft.audio_language || 'en-IN',
    now,
    now
  );

  const savedRecord = db.prepare('SELECT * FROM receiving_records WHERE id = ?').get(result.lastInsertRowid);

  // If discrepancy, create review entry
  if (savedRecord.status === 'Discrepancy' || savedRecord.missing_quantity > 0 || savedRecord.damaged_quantity > 0) {
    db.prepare(`
      INSERT INTO discrepancy_reviews (receiving_record_id, review_status, review_notes, created_at)
      VALUES (?, 'Pending Review', ?, ?)
    `).run(
      savedRecord.id,
      `Discrepancy recorded via voice receiving (${savedRecord.missing_quantity} missing, ${savedRecord.damaged_quantity} damaged)`,
      now
    );
  }

  logActivity(
    'Record Created',
    `Receiving record ${recordNumber} created`,
    `${savedRecord.product_name} - Expected: ${savedRecord.expected_quantity}, Received: ${savedRecord.received_quantity}`,
    savedRecord.status === 'Discrepancy' ? 'warning' : 'info',
    savedRecord.id
  );

  return savedRecord;
}

/**
 * Multi-Turn Conversation Processor
 * Handles incoming spoken transcript in the context of the active session.
 */
export function processConversationTurn(sessionId, rawTranscript, languageHint = 'auto', options = {}) {
  const transcript = (rawTranscript || '').trim();
  const session = getOrCreateSession(sessionId, languageHint);

  // 1. Determine dominant language:
  // If the new transcript contains native script, update detected language.
  // Otherwise, preserve the session's existing language.
  const hasTeluguScript = /[\u0C00-\u0C7F]/.test(transcript);
  const hasDevanagariScript = /[\u0900-\u097F]/.test(transcript);

  let effectiveLang = session.detected_language;
  if (hasTeluguScript) {
    effectiveLang = 'te-IN';
  } else if (hasDevanagariScript) {
    effectiveLang = 'hi-IN';
  } else if (!session.detected_language || session.detected_language === 'auto' || session.detected_language === 'en-IN') {
    effectiveLang = detectDominantLanguage(transcript, languageHint);
  }
  session.detected_language = effectiveLang;

  // Record user turn in conversation history
  session.conversation_history.push({
    role: 'user',
    text: transcript,
    timestamp: new Date().toISOString()
  });

  const intent = detectIntent(transcript, effectiveLang);
  const isTelugu = effectiveLang.startsWith('te');
  const isHindi = effectiveLang.startsWith('hi');

  // Case A: User issues a SAVE instruction ("ఇప్పుడు save చేయి", "अब सेव करो", "save it")
  if (intent === 'save') {
    if (session.session_status === 'saved' && session.saved_record) {
      const resp = isTelugu
        ? `రికార్డు ఇప్పటికే ${session.saved_record.record_number} నంబర్‌తో సేవ్ చేయబడింది.`
        : isHindi
        ? `रिकॉर्ड पहले ही ${session.saved_record.record_number} के रूप में सेव हो चुका है।`
        : `Record is already saved as ${session.saved_record.record_number}.`;

      session.conversation_history.push({ role: 'assistant', text: resp, timestamp: new Date().toISOString() });
      return {
        success: true,
        action: 'already_saved',
        session_id: session.id,
        record: session.saved_record,
        data: session.current_draft,
        detected_language: effectiveLang,
        assistant_response: resp,
        session_status: session.session_status
      };
    }

    // Must have a product and some count to save
    if (
      session.current_draft.product_name &&
      (session.current_draft.expected_quantity > 0 || session.current_draft.received_quantity > 0)
    ) {
      const savedRecord = saveDraftToDatabase(session.current_draft, transcript, effectiveLang);
      session.session_status = 'saved';
      session.saved_record_id = savedRecord.id;
      session.saved_record = savedRecord;
      session.pending_clarification = null;

      const resp = isTelugu
        ? `రిసీవింగ్ రికార్డు ${savedRecord.record_number} విజయవంతంగా సేవ్ చేయబడింది. Discrepancies మరియు రికార్డుల జాబితాలో భద్రపరచబడింది.`
        : isHindi
        ? `रिसीविंग रिकॉर्ड ${savedRecord.record_number} सफलतापूर्वक सेव कर दिया गया है। यह रिकॉर्ड्स और डिस्क्रेपेंसी लिस्ट में दर्ज हो चुका है।`
        : `Receiving record ${savedRecord.record_number} confirmed and saved successfully.`;

      session.conversation_history.push({ role: 'assistant', text: resp, timestamp: new Date().toISOString() });

      return {
        success: true,
        action: 'saved',
        session_id: session.id,
        record: savedRecord,
        data: session.current_draft,
        detected_language: effectiveLang,
        assistant_response: resp,
        session_status: 'saved'
      };
    } else {
      const resp = isTelugu
        ? 'సేవ్ చేయడానికి ముందు దయచేసి వస్తువు పేరు మరియు పరిమాణం వివరాలు చెప్పండి.'
        : isHindi
        ? 'सेव करने से पहले कृपया उत्पाद का नाम और मात्रा बताएं।'
        : 'Please specify the product name and quantities before saving.';

      session.conversation_history.push({ role: 'assistant', text: resp, timestamp: new Date().toISOString() });
      return {
        success: false,
        action: 'needs_data',
        session_id: session.id,
        data: session.current_draft,
        detected_language: effectiveLang,
        assistant_response: resp,
        session_status: session.session_status
      };
    }
  }

  // Case B: User issues a CONFIRM instruction ("అవును, తయారు చేయి", "हाँ, तैयार करो", "yes prepare it")
  if (intent === 'confirm') {
    if (
      session.current_draft.product_name &&
      (session.current_draft.expected_quantity > 0 || session.current_draft.received_quantity > 0)
    ) {
      session.session_status = 'confirmed';
      session.pending_clarification = 'save_record';

      const d = session.current_draft;
      const resp = isTelugu
        ? `డిస్క్రెపెన్సీ రిపోర్ట్ సిద్ధంగా ఉంది. ${d.expected_quantity > 0 ? `${d.expected_quantity} ఆర్డర్ చేయగా, ` : ''}${d.received_quantity} వచ్చాయి (${d.missing_quantity > 0 ? `${d.missing_quantity} మిస్సింగ్` : ''}${d.damaged_quantity > 0 ? `${d.damaged_quantity} డ్యామేజ్` : ''}). ఇప్పుడు రికార్డును సేవ్ చేయనా?`
        : isHindi
        ? `डिस्क्रेपेंसी रिपोर्ट तैयार कर दी गई है। ${d.expected_quantity > 0 ? `${d.expected_quantity} आने थे और ` : ''}${d.received_quantity} मिले (${d.missing_quantity > 0 ? `${d.missing_quantity} कम` : ''}${d.damaged_quantity > 0 ? `${d.damaged_quantity} डैमेज` : ''})। क्या अब रिकॉर्ड सेव करूँ?`
        : `Discrepancy report prepared for ${d.product_name}. Expected ${d.expected_quantity}, received ${d.received_quantity} (${d.missing_quantity} missing). Shall I save this record now?`;

      session.conversation_history.push({ role: 'assistant', text: resp, timestamp: new Date().toISOString() });

      return {
        success: true,
        action: 'confirmed',
        session_id: session.id,
        data: session.current_draft,
        detected_language: effectiveLang,
        assistant_response: resp,
        session_status: 'confirmed',
        pending_clarification: 'save_record'
      };
    }
  }

  // Case C: User cancels
  if (intent === 'cancel') {
    session.session_status = 'cancelled';
    session.pending_clarification = null;

    const resp = isTelugu
      ? 'సరే, రికార్డు నమోదు రద్దు చేయబడింది.'
      : isHindi
      ? 'ठीक है, रिकॉर्ड प्रक्रिया रद्द कर दी गई है।'
      : 'Understood, the record action has been cancelled.';

    session.conversation_history.push({ role: 'assistant', text: resp, timestamp: new Date().toISOString() });

    return {
      success: true,
      action: 'cancelled',
      session_id: session.id,
      data: session.current_draft,
      detected_language: effectiveLang,
      assistant_response: resp,
      session_status: 'cancelled'
    };
  }

  // Case D: User provides shipment information or answers a clarification question
  // 1. Extract fields from the new turn:
  const newExt = extractShipmentRecord(transcript, effectiveLang);

  // Determine whether this turn begins a new independent shipment intake
  const isClosedSession = session.session_status === 'saved' || session.session_status === 'cancelled';
  const prevDraft = session.current_draft;
  const hasNewSpecificProduct = Boolean(
    newExt.data?.product_name &&
    newExt.data.product_name !== 'Warehouse Shipment' &&
    prevDraft.product_name &&
    prevDraft.product_name !== 'Warehouse Shipment' &&
    newExt.data.product_name.toLowerCase() !== prevDraft.product_name.toLowerCase()
  );
  const isCompleteNewStatement = Boolean(
    !session.pending_clarification &&
    prevDraft.expected_quantity > 0 &&
    prevDraft.received_quantity > 0 &&
    newExt.data?.expected_quantity > 0 &&
    newExt.data?.received_quantity > 0
  );

  if (isClosedSession || hasNewSpecificProduct || isCompleteNewStatement) {
    session.current_draft = createEmptyDraft(effectiveLang);
    session.pending_clarification = null;
    session.session_status = 'in_progress';
    session.saved_record_id = null;
    session.saved_record = null;
    session.missing_required_fields = ['product_name', 'expected_quantity', 'received_quantity'];
  }

  const draft = session.current_draft;

  // 2. Intelligent merge logic:
  // If user is specifically answering a pending clarification:
  if (session.pending_clarification === 'expected_quantity') {
    const parsedExp = extractExpectedQuantity(transcript) ?? parseSpokenNumber(transcript);
    if (parsedExp !== null && parsedExp > 0) {
      draft.expected_quantity = parsedExp;
    }
  } else if (session.pending_clarification === 'received_quantity') {
    const parsedRec = extractReceivedQuantity(transcript) ?? parseSpokenNumber(transcript);
    if (parsedRec !== null && parsedRec >= 0) {
      draft.received_quantity = parsedRec;
    }
  }

  // Product name merge: Only overwrite if new extraction found a specific product
  if (newExt.data && newExt.data.product_name && newExt.data.product_name !== 'Warehouse Shipment') {
    draft.product_name = newExt.data.product_name;
  } else if (!draft.product_name && newExt.data?.product_name) {
    draft.product_name = newExt.data.product_name;
  }

  // Expected quantity merge: Only overwrite if new extraction has positive expected
  if (newExt.data && newExt.data.expected_quantity > 0) {
    draft.expected_quantity = newExt.data.expected_quantity;
  }

  // Received quantity merge: Only overwrite if new extraction has positive received
  if (newExt.data && newExt.data.received_quantity > 0) {
    draft.received_quantity = newExt.data.received_quantity;
  }

  // Damaged quantity merge
  if (newExt.data && newExt.data.damaged_quantity > 0) {
    draft.damaged_quantity = newExt.data.damaged_quantity;
  }

  // Explicit missing quantity mention
  if (newExt.data && newExt.data.missing_quantity > 0) {
    draft.missing_quantity = newExt.data.missing_quantity;
  }

  // Supplier name merge
  if (newExt.data && newExt.data.supplier_name) {
    draft.supplier_name = newExt.data.supplier_name;
  }

  // Consignment ID merge
  if (newExt.data && newExt.data.consignment_id) {
    draft.consignment_id = newExt.data.consignment_id;
  }

  // Notes concatenation
  if (draft.notes) {
    draft.notes = `${draft.notes} | ${transcript}`;
  } else {
    draft.notes = transcript;
  }
  draft.transcript = draft.notes;
  draft.audio_language = effectiveLang;

  // 3. Deterministic Quantity and Discrepancy Calculation:
  // missing_quantity = max(0, expected_quantity - received_quantity - damaged_quantity)
  if (draft.expected_quantity > 0 && draft.received_quantity > 0) {
    draft.missing_quantity = Math.max(0, draft.expected_quantity - draft.received_quantity - draft.damaged_quantity);
  } else if (newExt.data && newExt.data.missing_quantity > 0) {
    draft.missing_quantity = newExt.data.missing_quantity;
  }

  // 4. Status and Discrepancy Type Classification:
  const exp = draft.expected_quantity;
  const rec = draft.received_quantity;
  const mis = draft.missing_quantity;
  const dam = draft.damaged_quantity;

  if (mis > 0 && dam > 0) {
    draft.discrepancy_type = 'short_and_damaged';
    draft.status = 'Discrepancy';
    draft.discrepancy_message = `Short shipment and damaged goods detected (${mis} missing, ${dam} damaged). Please verify with supplier.`;
  } else if (mis > 0) {
    draft.discrepancy_type = 'short_shipment';
    draft.status = 'Discrepancy';
    draft.discrepancy_message = `Short shipment detected (${mis} missing). Please verify with supplier.`;
  } else if (dam > 0) {
    draft.discrepancy_type = 'damaged_goods';
    draft.status = 'Discrepancy';
    draft.discrepancy_message = `Damaged goods detected (${dam} items damaged). File claim with logistics handler.`;
  } else if (exp > 0 && rec > exp) {
    draft.discrepancy_type = 'excess_shipment';
    draft.status = 'Discrepancy';
    draft.discrepancy_message = `Excess quantity received (${rec - exp} extra pieces). Hold for supervisor review.`;
  } else if (exp > 0 && rec === exp && dam === 0) {
    draft.discrepancy_type = 'none';
    draft.status = 'Complete';
    draft.discrepancy_message = '';
  } else {
    draft.status = 'Pending Review';
  }

  // 5. Intelligent Clarification Determination:
  // Only ask for required information that is missing!
  // Supplier and Consignment ID are optional and do not block report generation.
  const missingRequired = [];
  if (!draft.product_name || draft.product_name === 'Warehouse Shipment') {
    missingRequired.push('product_name');
  }
  if (draft.expected_quantity === 0) {
    missingRequired.push('expected_quantity');
  }
  if (draft.received_quantity === 0) {
    missingRequired.push('received_quantity');
  }
  session.missing_required_fields = missingRequired;

  if (missingRequired.includes('expected_quantity')) {
    session.pending_clarification = 'expected_quantity';
    session.session_status = 'in_progress';
  } else if (missingRequired.includes('received_quantity')) {
    session.pending_clarification = 'received_quantity';
    session.session_status = 'in_progress';
  } else if (missingRequired.includes('product_name')) {
    session.pending_clarification = 'product_name';
    session.session_status = 'in_progress';
  } else if (draft.status === 'Discrepancy') {
    session.pending_clarification = 'confirm_discrepancy_report';
    session.session_status = 'ready_for_review';
  } else {
    session.pending_clarification = 'confirm_complete_record';
    session.session_status = 'ready_for_review';
  }

  // 6. Generate contextual assistant response:
  const assistant_response = generateAssistantResponse(
    draft,
    effectiveLang,
    newExt.clarifications || []
  );

  session.conversation_history.push({
    role: 'assistant',
    text: assistant_response,
    timestamp: new Date().toISOString()
  });

  return {
    success: true,
    action: 'extracted',
    session_id: session.id,
    data: draft,
    detected_language: effectiveLang,
    assistant_response,
    session_status: session.session_status,
    pending_clarification: session.pending_clarification,
    clarifications: newExt.clarifications
  };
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

  // Case 1: Damaged goods discrepancy (even if expected quantity wasn't stated yet)
  if (dam > 0 && mis === 0) {
    if (isTelugu) {
      return `${rec > 0 ? `${rec} ` : ''}${product_name} వచ్చాయి, కానీ అందులో ${dam} డ్యామేజ్ అయ్యాయి. ఈ డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా?`;
    }
    if (isHindi) {
      return `${rec > 0 ? `${rec} ` : ''}${product_name} प्राप्त हुए, लेकिन उनमें से ${dam} डैमेज हैं। क्या मैं डिस्क्रेपेंसी रिपोर्ट तैयार करूँ?`;
    }
    return `Received ${rec} ${product_name}, and ${dam} are damaged. I am preparing the damaged goods discrepancy report. Please verify and confirm.`;
  }

  // Case 2: Clarification needed when expected or received quantity is not stated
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

  // Case 3: Short shipment discrepancy
  if (mis > 0 && dam === 0) {
    if (isTelugu) {
      return `${exp} ${product_name} రావాల్సి ఉండగా, ${rec} మాత్రమే వచ్చాయి. ${mis} పీసులు తక్కువగా ఉన్నట్లు గుర్తించాను. ఈ డిస్క్రెపెన్సీ రిపోర్ట్ తయారు చేయనా?`;
    }
    if (isHindi) {
      return `${exp} ${product_name} आने थे, लेकिन सिर्फ ${rec} मिले। ${mis} पीस कम हैं। क्या मैं डिस्क्रेपेंसी रिपोर्ट तैयार करूँ?`;
    }
    return `I understood that ${exp} ${product_name} were expected and ${rec} were received. That means ${mis} pieces are missing. I am preparing the discrepancy report. Please verify and confirm.`;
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
