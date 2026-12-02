import { findContact } from './contacts';
import type { AppSettings } from './store';

export const SECURITY_ACTIONS = [
  'pay',
  'send_message',
  'delete',
  'form_fill',
  'class_update',
] as const;

export const ROUTINE_ACTIONS = [
  'reminder',
  'alarm',
  'weather',
  'calendar_read',
  'settings_toggle',
  'read_notifications',
  'daily_brief',
  'clean_words',
  'memory_save',
] as const;

export type SecurityAction = (typeof SECURITY_ACTIONS)[number];
export type RoutineAction = (typeof ROUTINE_ACTIONS)[number];

export type IntentKind =
  | SecurityAction
  | RoutineAction
  | 'call'
  | 'open_app'
  | 'music'
  | 'correction'
  | 'greeting'
  | 'capabilities'
  | 'stop'
  | 'unknown';

export type SlotValue = string | number | boolean | undefined;

export interface Intent {
  kind: IntentKind;
  slots: Record<string, SlotValue>;
  confidence: number;
  requiresConfirm: boolean;
}

export interface ActionResult {
  spoken: string;
  done: boolean;
  needsConfirm?: boolean;
  confirmQuestion?: string;
}

export interface MemoryHint {
  shortTerm?: {
    lastContact?: string;
    lastAmount?: number;
    lastMethod?: string;
  };
  lastAgentReply?: string;
}

export interface LanguageKeywordTable {
  language: string;
  pay: RegExp;
  delete: RegExp;
  open_app: RegExp;
  send_message: RegExp;
  form_fill: RegExp;
  class_update: RegExp;
  capabilities: RegExp;
  stop: RegExp;
  greeting: RegExp;
  reminder: RegExp;
  call: RegExp;
  alarm: RegExp;
  timer: RegExp;
  settings_toggle: RegExp;
  calendar_read: RegExp;
  read_notifications: RegExp;
  weather: RegExp;
  search: RegExp;
  music: RegExp;
  repeat?: RegExp;
  goBack?: RegExp;
}

// ---------------------------------------------------------------------------
// Per-language keyword tables (one table per language + English/Urdu fallback)
// ---------------------------------------------------------------------------

export const ENGLISH_KEYWORDS: LanguageKeywordTable = {
  language: 'en',
  pay: /\b(?:pay for me|send money|transfer|pay)\b/i,
  delete: /\b(?:delete|remove|cancel)\b/i,
  open_app: /\b(?:open app|open)\b/i,
  send_message: /\b(?:send message|send a message|text|sms|whatsapp)\b/i,
  form_fill: /\b(?:form fill|fill form|fill out)\b/i,
  class_update: /\b(?:class update|update class|attendance)\b/i,
  capabilities: /\b(?:what can you do|capabilities|help me)\b/i,
  stop: /^(?:stop|bye|goodbye)$|\b(?:stop listening)\b/i,
  greeting: /\b(?:hello|hi|hey)\b/i,
  reminder: /\b(?:remind|reminder)\b/i,
  call: /\b(?:call|dial)\b/i,
  alarm: /\b(?:set alarm|alarm|timer)\b/i,
  timer: /\btimer\b/i,
  settings_toggle:
    /\b(?:wifi|wi-fi|flashlight|torch|do not disturb|dnd|bluetooth|silent)\b/i,
  calendar_read: /\b(?:schedule|calendar|meeting)\b/i,
  read_notifications: /\b(?:read notifications|notifications|notification|unread)\b/i,
  weather: /\b(?:weather|forecast|temperature|search)\b/i,
  search: /\bsearch\b/i,
  music: /\b(?:play music|play song|music|song)\b/i,
  repeat: /\b(?:repeat|say that again|say again)\b/i,
  goBack: /\b(?:go back|undo)\b/i,
};

export const URDU_KEYWORDS: LanguageKeywordTable = {
  language: 'ur',
  pay: /\b(?:paise bhejo|paise bhej do|payment karo|bhejo paise)\b|پیسے بھیجو|ادائیگی/i,
  delete: /\b(?:hatao|mitao|khatam)\b|ڈیلیٹ|مٹاؤ|ہٹاؤ|منسوخ/i,
  open_app: /\bkholo\b|کھولو|ایپ/i,
  send_message:
    /\b(?:message bhejo|message send karo|msg karo|text karo)\b|پیغام|میسج/i,
  form_fill: /\b(?:form bharo)\b|فارم/i,
  class_update: /حاضری/i,
  capabilities:
    /\b(?:tum kya kar sakte ho|kya kar sakte ho|madad)\b|کیا کر سکتے ہو|مدد/i,
  stop: /^(?:bas|khuda hafiz|allah hafiz|band karo|chup|بند کرو|بس)$|\b(?:band kar do)\b/i,
  greeting: /\b(?:salam|assalam|assalamu|alaikum)\b|السلام علیکم|سلام|ہیلو/i,
  reminder: /\b(?:yaad dilao|yaad dila do|yaad rakhna)\b|یاد دلاؤ|یاد/i,
  call: /\b(?:call karo|call kar do|phone lagao|phone karo)\b|کال|فون/i,
  alarm: /\b(?:alarm lagao|timer lagao)\b|الارم|ٹائمر/i,
  timer: /ٹائمر/i,
  settings_toggle: /وائی فائی|ٹارچ|خاموش|بلوٹوتھ|بلیوٹوتھ/i,
  calendar_read: /\b(?:aaj ka schedule|kal kya hai|aaj kya hai)\b|شیڈول|کیلنڈر/i,
  read_notifications: /\b(?:notification sunao)\b|نوٹیفکیشن/i,
  weather: /\b(?:mausam|mosam|barish|search karo|google karo)\b|موسم|تلاش/i,
  search: /\b(?:search karo|google karo)\b|تلاش/i,
  music: /\b(?:gaana chalao|gaana|naat)\b|گانا/i,
  repeat: /\b(?:dobara bolo|dubara bolo|phir se bolo|phir bolo)\b|دوبارہ بولو/i,
  goBack: /\bwapas\b|peeche jao|واپس/i,
};

export const PUNJABI_KEYWORDS: LanguageKeywordTable = {
  language: 'pa',
  pay: /ਪੈਸੇ ਭੇਜੋ|ਪੈਸੇ ਭੇਜ|ਭੁਗਤਾਨ|ਅਦਾਇਗੀ|\b(?:paise bhej de|paise ghal|paise ghalo|payment kar)\b/i,
  delete: /ਮਿਟਾਓ|ਹਟਾਓ|ਰੱਦ ਕਰੋ|ਡਿਲੀਟ|\b(?:hata de|mitta de|khatam kar)\b/i,
  open_app: /ਖੋਲ੍ਹੋ|ਖੋਲ੍ਹ|ਐਪ|\b(?:khol de|kholo)\b/i,
  send_message: /ਸੁਨੇਹਾ|ਮੈਸੇਜ|ਮੈਸਿਜ|\b(?:saneha|message ghal|msg bhej)\b/i,
  form_fill: /ਫਾਰਮ ਭਰੋ|ਫਾਰਮ|\b(?:form bhar)\b/i,
  class_update: /ਹਾਜ਼ਰੀ|ਕਲਾਸ ਅਪਡੇਟ|ਕਲਾਸ/i,
  capabilities: /ਕੀ ਕਰ ਸਕਦੇ ਹੋ|ਮਦਦ|\b(?:ki kar sakde o|madad karo)\b/i,
  stop: /^(?:ਰੁਕੋ|ਬੱਸ|ਬੰਦ ਕਰੋ|ਚੁੱਪ)$|\b(?:band kar de|ruk ja|bas kar)\b/i,
  greeting: /ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ਸਲਾਮ|ਹੈਲੋ|\b(?:sat sri akal|kiddan|ki haal)\b/i,
  reminder: /ਯਾਦ ਕਰਵਾਓ|ਯਾਦ ਦਿਵਾਓ|ਯਾਦ ਰੱਖਣਾ|\b(?:yaad karwa|yaad karwao|chete karwa)\b/i,
  call: /ਫ਼ੋਨ ਕਰੋ|ਫੋਨ ਕਰੋ|ਕਾਲ ਕਰੋ|ਫ਼ੋਨ|ਫੋਨ|ਕਾਲ|\b(?:phone la|phone kar|call la)\b/i,
  alarm: /ਅਲਾਰਮ|ਟਾਈਮਰ|\b(?:alarm la|timer la)\b/i,
  timer: /ਟਾਈਮਰ/i,
  settings_toggle: /ਵਾਈ-ਫਾਈ|ਵਾਈਫਾਈ|ਟਾਰਚ|ਬਲੂਟੁੱਥ|ਸਾਈਲੈਂਟ|ਪਰੇਸ਼ਾਨ ਨਾ ਕਰੋ/i,
  calendar_read: /ਕੈਲੰਡਰ|ਸ਼ਡਿਊਲ|ਅੱਜ ਕੀ ਹੈ|ਭਲਕੇ ਕੀ ਹੈ|ਮੀਟਿੰਗ|\b(?:ajj ki hai|kal ki hai)\b/i,
  read_notifications: /ਨੋਟੀਫਿਕੇਸ਼ਨ|ਸੂਚਨਾਵਾਂ|\b(?:notification suna)\b/i,
  weather: /ਮੌਸਮ|ਮੀਂਹ|ਬਾਰਿਸ਼|ਗਰਮੀ|ਸਰਦੀ|ਠੰਢ|ਧੁੱਪ|ਤਾਪਮਾਨ|ਖੋਜ|ਲੱਭੋ|\b(?:mausam|mosam|meenh|barish|garmi|sardi|thand|dhupp|labho)\b/i,
  search: /ਖੋਜ|ਲੱਭੋ|\blabho\b/i,
  music: /ਗਾਣਾ|ਗੀਤ|ਸੰਗੀਤ|\b(?:gaana chala|geet)\b/i,
  repeat: /ਦੁਬਾਰਾ ਬੋਲੋ|ਫਿਰ ਬੋਲੋ|\bdobara bol\b/i,
  goBack: /ਵਾਪਸ|ਪਿੱਛੇ ਜਾਓ|\bwapas ja\b/i,
};

export const HINDI_KEYWORDS: LanguageKeywordTable = {
  language: 'hi',
  pay: /पैसे भेजो|पैसे भेज दो|भुगतान|पेमेंट|\b(?:paise bhejo|bhugtan)\b/i,
  delete: /हटाओ|हटा दो|मिटाओ|मिटा दो|रद्द करो|डिलीट/i,
  open_app: /खोलो|खोलें|खोल दो|ऐप|\b(?:kholo|khol do)\b/i,
  send_message: /संदेश|मैसेज भेजो|मैसेज करो|मैसेज|\b(?:sandesh|message bhejo)\b/i,
  form_fill: /फॉर्म भरो|फार्म भरो|फॉर्म/i,
  class_update: /हाजिरी|उपस्थिति|क्लास अपडेट/i,
  capabilities: /क्या कर सकते हो|मदद करो|सहायता|\b(?:kya kar sakte ho|madad)\b/i,
  stop: /^(?:रुको|बस|बंद करो|अलविदा)$|\b(?:band kar do|sunna band)\b/i,
  greeting: /नमस्ते|नमस्कार|हैलो|\b(?:namaste|namaskar)\b/i,
  reminder: /याद दिलाओ|याद दिलाना|रिमाइंडर|\b(?:yaad dilao|yaad rakhna)\b/i,
  call: /फ़ोन करो|फोन करो|कॉल करो|कॉल|\b(?:phone lagao|phone karo)\b/i,
  alarm: /अलार्म|टाइमर|\b(?:alarm lagao|timer lagao)\b/i,
  timer: /टाइमर/i,
  settings_toggle:
    /वाई-फाई|वाईफाई|टॉर्च|फ्लैशलाइट|ब्लूटूथ|साइलेंट|डू नॉट डिस्टर्ब/i,
  calendar_read: /कैलेंडर|शेड्यूल|आज क्या है|कल क्या है|मीटिंग|\b(?:aaj ka schedule)\b/i,
  read_notifications: /नोटिफिकेशन|सूचनाएं|सूचना/i,
  weather: /मौसम|बारिश|तापमान|खोजो|ढूंढो|\b(?:mausam|khojo)\b/i,
  search: /खोजो|ढूंढो|\bkhojo\b/i,
  music: /गाना|संगीत|गीत|\b(?:gaana bajao|gaana chalao)\b/i,
  repeat: /दोबारा बोलो|फिर से बोलो/i,
  goBack: /वापस|पीछे जाओ/i,
};

export const ARABIC_KEYWORDS: LanguageKeywordTable = {
  language: 'ar',
  pay: /ادفع|أرسل المال|ارسل المال|تحويل أموال|تحويل اموال|حوالة|تحويل|دفع/i,
  delete: /احذف|حذف|امسح|ألغ|الغ|إلغاء|الغاء|امح/i,
  open_app: /افتح|شغل التطبيق|تطبيق/i,
  send_message: /أرسل رسالة|ارسل رسالة|ابعث رسالة|رسالة|واتساب|راسل/i,
  form_fill: /املأ النموذج|تعبئة النموذج|نموذج|استمارة/i,
  class_update: /تحديث الصف|تحديث الحصة|الحضور/i,
  capabilities: /ماذا تستطيع|ما يمكنك فعله|ساعدني|مساعدة/i,
  stop: /^(?:توقف|قف|كفى|مع السلامة|وداعا|وداعاً|إيقاف)$|توقف عن الاستماع/i,
  greeting: /مرحبا|مرحباً|أهلا|أهلاً|اهلا|السلام عليكم|سلام/i,
  reminder: /ذكرني|تذكير|نبهني/i,
  call: /اتصل|أتصل|اتصال|مكالمة|كلم/i,
  alarm: /منبه|مؤقت/i,
  timer: /مؤقت/i,
  settings_toggle: /واي فاي|بلوتوث|مصباح|كشاف|عدم الإزعاج|عدم الازعاج|صامت/i,
  calendar_read: /جدول|تقويم|مواعيد|اجتماع|أجندة|اجندة/i,
  read_notifications: /الإشعارات|الاشعارات|إشعارات|اشعارات|تنبيهات/i,
  weather: /الطقس|طقس|مطر|درجة الحرارة|ابحث|بحث/i,
  search: /ابحث|بحث/i,
  music: /موسيقى|أغنية|اغنية|شغل موسيقى|نشيد/i,
  repeat: /أعد|اعد|كرر|مرة أخرى|مرة اخرى/i,
  goBack: /رجوع|ارجع|تراجع/i,
};

export const FRENCH_KEYWORDS: LanguageKeywordTable = {
  language: 'fr',
  pay: /\b(?:payer|paie|envoyer de l['’\s]argent|virer|virement|paiement)\b/i,
  delete:
    /\b(?:supprimer|supprime|effacer|efface|annuler|annule|retirer|retire)\b/i,
  open_app:
    /\b(?:ouvrir|ouvre|lancer l['’\s]application|lance l['’\s]app|application)\b/i,
  send_message:
    /\b(?:envoyer un message|envoie un message|envoyer message|texto|message)\b/i,
  form_fill: /\b(?:remplir le formulaire|remplis le formulaire|formulaire)\b/i,
  class_update:
    /\b(?:mise à jour du cours|mise a jour du cours|statut du cours)\b|présence|presence/i,
  capabilities:
    /\b(?:que peux-tu faire|qu['’\s]est-ce que tu peux faire|aide-moi|aide)\b|capacités|capacites/i,
  stop: /(?:^|\s)(?:arrête|arrete|stop|au revoir|ferme)(?:$|\s)|\b(?:arrête d['’\s]écouter|arrete d['’\s]ecouter)\b/i,
  greeting: /\b(?:bonjour|salut|coucou|bonsoir)\b/i,
  reminder: /\b(?:rappelle-moi|rappelle|rappeler|rappel)\b/i,
  call: /\b(?:appeler|appelle|appel)\b|téléphoner|telephoner/i,
  alarm: /\b(?:alarme|minuteur)\b|réveil|reveil/i,
  timer: /\bminuteur\b/i,
  settings_toggle:
    /\b(?:wi-fi|wifi|lampe torche|torche|ne pas déranger|ne pas deranger|bluetooth|silencieux)\b/i,
  calendar_read:
    /\b(?:calendrier|emploi du temps|agenda|programme)\b|réunion|reunion/i,
  read_notifications: /\b(?:notifications|notification|non lus)\b/i,
  weather:
    /\b(?:quel temps|pluie|chercher|rechercher)\b|météo|meteo|température|temperature|prévisions|previsions/i,
  search: /\b(?:chercher|rechercher)\b/i,
  music: /\b(?:musique|chanson|jouer de la musique|mets de la musique)\b/i,
  repeat: /\b(?:répète|repete|répéter|repeter|redis)\b/i,
  goBack: /\b(?:retour|revenir|annule ça)\b/i,
};

export const SPANISH_KEYWORDS: LanguageKeywordTable = {
  language: 'es',
  pay: /\b(?:pagar|paga|enviar dinero|mandar dinero|transferir|transferencia|pago)\b/i,
  delete:
    /\b(?:eliminar|elimina|borrar|borra|cancelar|cancela|quitar|quita)\b/i,
  open_app:
    /\b(?:abrir|abre|abre la app)\b|iniciar aplicación|iniciar aplicacion/i,
  send_message:
    /\b(?:enviar mensaje|enviar un mensaje|envía un mensaje|envia un mensaje|manda un mensaje|mensaje)\b/i,
  form_fill:
    /\b(?:rellenar el formulario|llenar el formulario|rellena el formulario|formulario)\b/i,
  class_update:
    /\b(?:actualizar clase|asistencia)\b|actualización de clase|actualizacion de clase/i,
  capabilities:
    /\b(?:qué puedes hacer|que puedes hacer|capacidades|ayúdame|ayudame|ayuda)\b/i,
  stop: /(?:^|\s)(?:para|detente|basta|adiós|adios|chao)(?:$|\s)|\b(?:deja de escuchar)\b/i,
  greeting: /\b(?:hola|buenos días|buenos dias|buenas tardes|buenas noches)\b/i,
  reminder: /\b(?:recuérdame|recuerdame|recordar|recordatorio)\b/i,
  call: /\b(?:llamar|llama|llamada|marca a)\b/i,
  alarm: /\b(?:alarma|despertador|temporizador)\b|cronómetro|cronometro/i,
  timer: /\b(?:temporizador)\b|cronómetro|cronometro/i,
  settings_toggle:
    /\b(?:wi-fi|wifi|linterna|no molestar|bluetooth|silencio)\b/i,
  calendar_read: /\b(?:calendario|horario|agenda)\b|reunión|reunion/i,
  read_notifications:
    /\b(?:notificaciones|notificación|notificacion|sin leer)\b/i,
  weather:
    /\b(?:clima|tiempo|lluvia|temperatura|buscar)\b|pronóstico|pronostico/i,
  search: /\bbuscar\b/i,
  music: /\b(?:música|musica|pon música|pon musica)\b|canción|cancion/i,
  repeat: /\b(?:repite|repetir|otra vez)\b/i,
  goBack: /\b(?:volver|atrás|atras|deshacer)\b/i,
};

const NEVER_MATCH = /(?!)/;

export const BENGALI_KEYWORDS: LanguageKeywordTable = {
  language: 'bn',
  pay: NEVER_MATCH,
  delete: NEVER_MATCH,
  open_app: /খোলো|খুলুন|অ্যাপ/i,
  send_message: NEVER_MATCH,
  form_fill: NEVER_MATCH,
  class_update: NEVER_MATCH,
  capabilities: NEVER_MATCH,
  stop: NEVER_MATCH,
  greeting: NEVER_MATCH,
  reminder: NEVER_MATCH,
  call: /কল|ফোন/i,
  alarm: /অ্যালার্ম|এলার্ম|টাইমার/i,
  timer: /টাইমার/i,
  settings_toggle: NEVER_MATCH,
  calendar_read: NEVER_MATCH,
  read_notifications: NEVER_MATCH,
  weather: /আবহাওয়া|আবহাওয়া|বৃষ্টি|তাপমাত্রা/i,
  search: NEVER_MATCH,
  music: NEVER_MATCH,
};

export const TAMIL_KEYWORDS: LanguageKeywordTable = {
  language: 'ta',
  pay: NEVER_MATCH,
  delete: NEVER_MATCH,
  open_app: /திற|ஆப்/i,
  send_message: NEVER_MATCH,
  form_fill: NEVER_MATCH,
  class_update: NEVER_MATCH,
  capabilities: NEVER_MATCH,
  stop: NEVER_MATCH,
  greeting: NEVER_MATCH,
  reminder: NEVER_MATCH,
  call: /அழை|கால்|போன்/i,
  alarm: /அலாரம்|டைமர்/i,
  timer: /டைமர்/i,
  settings_toggle: NEVER_MATCH,
  calendar_read: NEVER_MATCH,
  read_notifications: NEVER_MATCH,
  weather: /வானிலை|மழை|வெப்பநிலை/i,
  search: NEVER_MATCH,
  music: NEVER_MATCH,
};

export const TURKISH_KEYWORDS: LanguageKeywordTable = {
  language: 'tr',
  pay: NEVER_MATCH,
  delete: NEVER_MATCH,
  open_app: /(?:^|\s)aç(?:$|\s|[,.!?])|uygulamayı aç|uygulama aç|\buygulama\b/i,
  send_message: NEVER_MATCH,
  form_fill: NEVER_MATCH,
  class_update: NEVER_MATCH,
  capabilities: NEVER_MATCH,
  stop: NEVER_MATCH,
  greeting: NEVER_MATCH,
  reminder: NEVER_MATCH,
  call: /\b(?:ara|telefon et)\b|çağrı/i,
  alarm: /\b(?:alarm|alarm kur)\b|zamanlayıcı|sayaç/i,
  timer: /zamanlayıcı|sayaç/i,
  settings_toggle: NEVER_MATCH,
  calendar_read: NEVER_MATCH,
  read_notifications: NEVER_MATCH,
  weather: /\b(?:hava durumu|hava)\b|yağmur|sıcaklık/i,
  search: NEVER_MATCH,
  music: NEVER_MATCH,
};

export const INDONESIAN_KEYWORDS: LanguageKeywordTable = {
  language: 'id',
  pay: NEVER_MATCH,
  delete: NEVER_MATCH,
  open_app: /\b(?:buka aplikasi|buka)\b/i,
  send_message: NEVER_MATCH,
  form_fill: NEVER_MATCH,
  class_update: NEVER_MATCH,
  capabilities: NEVER_MATCH,
  stop: NEVER_MATCH,
  greeting: NEVER_MATCH,
  reminder: NEVER_MATCH,
  call: /\b(?:telepon|panggil|hubungi)\b/i,
  alarm: /\b(?:alarm|stel alarm|atur alarm|pengatur waktu|timer)\b/i,
  timer: /\b(?:pengatur waktu|timer)\b/i,
  settings_toggle: NEVER_MATCH,
  calendar_read: NEVER_MATCH,
  read_notifications: NEVER_MATCH,
  weather: /\b(?:cuaca|prakiraan cuaca|hujan|suhu)\b/i,
  search: NEVER_MATCH,
  music: NEVER_MATCH,
};

export const SWAHILI_KEYWORDS: LanguageKeywordTable = {
  language: 'sw',
  pay: NEVER_MATCH,
  delete: NEVER_MATCH,
  open_app: /\b(?:fungua|programu)\b/i,
  send_message: NEVER_MATCH,
  form_fill: NEVER_MATCH,
  class_update: NEVER_MATCH,
  capabilities: NEVER_MATCH,
  stop: NEVER_MATCH,
  greeting: NEVER_MATCH,
  reminder: NEVER_MATCH,
  call: /\b(?:piga simu|piga|ita)\b/i,
  alarm: /\b(?:kengele|alarmu|kipima muda)\b/i,
  timer: /\b(?:kipima muda)\b/i,
  settings_toggle: NEVER_MATCH,
  calendar_read: NEVER_MATCH,
  read_notifications: NEVER_MATCH,
  weather: /\b(?:hali ya hewa|hewa|mvua|joto)\b/i,
  search: NEVER_MATCH,
  music: NEVER_MATCH,
};

export const LANGUAGE_KEYWORD_TABLES: Record<string, LanguageKeywordTable> = {
  en: ENGLISH_KEYWORDS,
  ur: URDU_KEYWORDS,
  pa: PUNJABI_KEYWORDS,
  hi: HINDI_KEYWORDS,
  ar: ARABIC_KEYWORDS,
  fr: FRENCH_KEYWORDS,
  es: SPANISH_KEYWORDS,
  bn: BENGALI_KEYWORDS,
  ta: TAMIL_KEYWORDS,
  tr: TURKISH_KEYWORDS,
  id: INDONESIAN_KEYWORDS,
  sw: SWAHILI_KEYWORDS,
};

function getActiveKeywordTables(language?: string): LanguageKeywordTable[] {
  const normalized = (language || '').trim().toLowerCase();
  const base = normalized.split('-')[0];
  const tables: LanguageKeywordTable[] = [];

  if (base && LANGUAGE_KEYWORD_TABLES[base]) {
    tables.push(LANGUAGE_KEYWORD_TABLES[base]);
  }
  if (!tables.includes(ENGLISH_KEYWORDS)) {
    tables.push(ENGLISH_KEYWORDS);
  }
  if (!tables.includes(URDU_KEYWORDS)) {
    tables.push(URDU_KEYWORDS);
  }
  return tables;
}

function matchesAnyTable(
  text: string,
  tables: LanguageKeywordTable[],
  field: keyof Omit<LanguageKeywordTable, 'language'>
): boolean {
  return tables.some((table) => {
    const pattern = table[field];
    return pattern ? pattern.test(text) : false;
  });
}

export function isSecurityAction(kind: IntentKind): kind is SecurityAction {
  return (SECURITY_ACTIONS as readonly string[]).includes(kind);
}

export function isRoutineAction(kind: IntentKind): kind is RoutineAction {
  return (ROUTINE_ACTIONS as readonly string[]).includes(kind);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function stripWakePrefix(
  text: string,
  wakeName = 'Hello Shan'
): {
  cleaned: string;
  hadWake: boolean;
} {
  const trimmed = text.trim();
  const wake = wakeName.trim().slice(0, 40).trim() || 'Hello Shan';
  const parts = wake.split(/\s+/).filter(Boolean);
  const shortName = parts[parts.length - 1] ?? wake;
  const wakeRegexSource = parts.map(escapeRegex).join('\\s+');
  const fullEndsAscii = /[a-z0-9]$/i.test(wake);
  const fullTail = fullEndsAscii
    ? '(?:$|[,:.!?،؛۔\\s]+)'
    : '[,:.!?،؛۔\\s]*';

  const fullPattern = new RegExp(`^(?:${wakeRegexSource})${fullTail}`, 'i');
  if (fullPattern.test(trimmed)) {
    return {
      cleaned: trimmed.replace(fullPattern, '').trim(),
      hadWake: true,
    };
  }

  if (shortName.length >= 2) {
    const shortEndsAscii = /[a-z0-9]$/i.test(shortName);
    const shortTail = shortEndsAscii
      ? '(?:$|[,:.!?،؛۔\\s]+)'
      : '[,:.!?،؛۔\\s]*';
    const shortPattern = new RegExp(
      `^(?:hey\\s+|hi\\s+|ok\\s+|okay\\s+|salam\\s+|bonjour\\s+|hola\\s+|namaste\\s+)?(?:${escapeRegex(shortName)})${shortTail}`,
      'i'
    );
    if (shortPattern.test(trimmed)) {
      return {
        cleaned: trimmed.replace(shortPattern, '').trim(),
        hadWake: true,
      };
    }
  }

  return { cleaned: trimmed, hadWake: false };
}

function extractAmount(text: string): number | undefined {
  const match = text.match(/(?:rs\.?|pkr|rupees|rupay)?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (!match) return undefined;
  const parsed = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function extractTimeLabel(text: string): string | undefined {
  const frenchHourMatch = text.match(/\b(\d{1,2}\s*h(?:\s*\d{2})?)\b/i);
  if (frenchHourMatch) {
    return frenchHourMatch[1].replace(/\s+/g, '');
  }
  const romanUrduMatch = text.match(
    /((?:kal|aaj|subah|shaam|raat)?\s*(?:subah|shaam|raat)?\s*\d{1,2}(?::\d{2})?\s*(?:baje|am|pm|बजे|ਵਜੇ)?)/i
  );
  if (romanUrduMatch && /\d/.test(romanUrduMatch[1])) {
    return romanUrduMatch[1].trim();
  }
  const clockMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (clockMatch) return clockMatch[1].trim();
  if (
    /\bkal\b|tomorrow|کل|कल|भलके|ਭਲਕੇ|غدا|غداً|بكرة|demain|mañana|manana/i.test(
      text
    )
  ) {
    return 'Tomorrow';
  }
  if (/\baaj\b|today|آج|आज|ਅੱਜ|اليوم|aujourd'hui|\bhoy\b/i.test(text)) {
    return 'Today';
  }
  return undefined;
}

function extractContactSlot(text: string): string | undefined {
  const contact = findContact(text);
  return contact ? contact.name : undefined;
}

function extractMethodSlot(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('jazzcash') || lower.includes('jazz cash')) return 'JazzCash';
  if (lower.includes('easypaisa') || lower.includes('easy paisa')) return 'EasyPaisa';
  if (lower.includes('nayapay') || lower.includes('naya pay')) return 'NayaPay';
  if (lower.includes('stripe')) return 'Stripe';
  if (lower.includes('paypal')) return 'PayPal';
  if (lower.includes('razorpay')) return 'Razorpay';
  if (lower.includes('safepay')) return 'Safepay';
  if (lower.includes('paddle')) return 'Paddle';
  if (lower.includes('sadabiz')) return 'SadaBiz';
  if (lower.includes('payfast')) return 'PayFast';
  if (lower.includes('raast')) return 'Raast';
  if (lower.includes('lemon squeezy') || lower.includes('lemonsqueezy')) {
    return 'Lemon Squeezy';
  }
  if (lower.includes('dpay')) return 'DPay';
  if (/\bmanual\b/.test(lower)) return 'Manual';
  return undefined;
}

function extractToggleSetting(text: string): {
  setting: string;
  state: 'on' | 'off';
} {
  const lower = text.toLowerCase();
  const isOff =
    /\b(?:off|band|disable|mute|rok|desactivar|apagar|desactiver|couper)\b|désactiver|éteindre|بند|बंद|ਬੰਦ|إيقاف|ايقاف|أطفئ|اطفئ|طفي/i.test(
      lower
    );
  const state: 'on' | 'off' = isOff ? 'off' : 'on';

  if (
    /wifi|wi-fi|وائی فائی|वाई-फाई|वाईफाई|ਵਾਈ-ਫਾਈ|ਵਾਈਫਾਈ|واي فاي/i.test(lower)
  ) {
    return { setting: 'Wi-Fi', state };
  }
  if (
    /flash\s*light|torch|ٹارچ|टॉर्च|फ्लैशलाइट|ਟਾਰਚ|torche|lampe|linterna|مصباح|كشاف/i.test(
      lower
    )
  ) {
    return { setting: 'Flashlight', state };
  }
  if (
    /do not disturb|dnd|silent|خاموش|साइलेंट|डू नॉट डिस्टर्ब|ਸਾਈਲੈਂਟ|ਪਰੇਸ਼ਾਨ ਨਾ ਕਰੋ|ne pas déranger|ne pas deranger|silencieux|no molestar|silencio|عدم الإزعاج|عدم الازعاج|صامت/i.test(
      lower
    )
  ) {
    return { setting: 'Do Not Disturb', state };
  }
  if (/bluetooth|بلوٹوتھ|بلیوٹوتھ|ब्लूटूथ|ਬਲੂਟੁੱਥ|بلوتوث/i.test(lower)) {
    return { setting: 'Bluetooth', state };
  }
  return { setting: 'Device setting', state };
}

function extractAppName(cleaned: string): string {
  const prefixMatch = cleaned.match(
    /(?:open app|open|kholo|ouvre|ouvrir|lance l'app|lancer l'application|abre la app|abre|abrir|buka aplikasi|buka|fungua|খোলো|খুলুন|திற|खोलो|खोलें|खोल दो|ਖੋਲ੍ਹੋ|ਖੋਲ੍ਹ|افتح)\s+([\p{L}\p{N}\s._-]+)$/iu
  );
  if (prefixMatch?.[1]?.trim()) {
    return prefixMatch[1].trim();
  }
  const suffixMatch = cleaned.match(
    /^([\p{L}\p{N}\s._-]+?)\s+(?:kholo|aç|uygulamayı aç|uygulama aç|খোলো|খুলুন|திற|کھولو|खोलो|खोलें|खोल दो|ਖੋਲ੍ਹੋ|ਖੋਲ੍ਹ)$/iu
  );
  if (suffixMatch?.[1]?.trim()) {
    return suffixMatch[1].trim();
  }
  return 'App';
}

function buildIntent(
  kind: IntentKind,
  slots: Record<string, SlotValue> = {},
  confidence = 0.88
): Intent {
  return {
    kind,
    slots,
    confidence,
    requiresConfirm: isSecurityAction(kind),
  };
}

export function matchIntent(
  text: string,
  settings?: Partial<AppSettings>,
  memory?: MemoryHint
): Intent {
  const { cleaned, hadWake } = stripWakePrefix(text, settings?.wakeName);

  if (!cleaned) {
    if (hadWake) {
      return buildIntent('greeting', { wakeOnly: true }, 0.98);
    }
    return buildIntent('unknown', {}, 0);
  }

  const lower = cleaned.toLowerCase();
  const tables = getActiveKeywordTables(settings?.language);

  // 1. Correction intents
  if (
    /(?:no[,\s]+)?(?:the\s+)?other\s+amount|(?:nahi[,\s]+)?(?:doosri|dusri|doosra|dusra)\s+(?:raqam|amount)|دوسری رقم/i.test(
      lower
    )
  ) {
    return buildIntent('correction', { correctionType: 'correct_amount' }, 0.95);
  }

  if (
    /(?:no[,\s]+)?(?:the\s+)?other\s+(?:method|wallet)|(?:nahi[,\s]+)?(?:doosra|dusra|doosri|dusri)\s+(?:method|wallet|tareeqa)|دوسرا طریقہ/i.test(
      lower
    )
  ) {
    return buildIntent('correction', { correctionType: 'correct_method' }, 0.95);
  }

  if (
    /no[,\s]+the other one|the other one|other one|not that one|nahi[,\s]+doosra wala|doosra wala|dusra wala|nahi doosra|دوسرا والا/i.test(
      lower
    )
  ) {
    return buildIntent('correction', { correctionType: 'other_one' }, 0.95);
  }

  if (matchesAnyTable(lower, tables, 'repeat')) {
    return buildIntent('correction', { correctionType: 'repeat' }, 0.95);
  }

  if (matchesAnyTable(lower, tables, 'goBack')) {
    return buildIntent('correction', { correctionType: 'go_back' }, 0.93);
  }

  // Explicit replacement: "Ammi, not Ahmad" / "No, JazzCash se nahi, EasyPaisa se"
  const notMatch = cleaned.match(
    /(.+?)\s*,?\s*\b(?:not|nahi|instead of)\b[\s,]+(.+)/i
  );
  if (notMatch) {
    const firstMethod = extractMethodSlot(notMatch[1]);
    const secondMethod = extractMethodSlot(notMatch[2]);
    if (firstMethod && secondMethod) {
      return buildIntent(
        'correction',
        {
          correctionType: 'replace',
          correctedMethod: secondMethod,
        },
        0.94
      );
    }

    const firstContact = findContact(notMatch[1]);
    const secondContact = findContact(notMatch[2]);
    if (firstContact && secondContact) {
      return buildIntent(
        'correction',
        {
          correctionType: 'replace',
          correctedContact: firstContact.name,
          wrongContact: secondContact.name,
        },
        0.94
      );
    }
    if (/^(?:no|nahi)\s+/i.test(cleaned)) {
      const replacement = findContact(notMatch[2]) ?? findContact(cleaned);
      if (replacement) {
        return buildIntent(
          'correction',
          {
            correctionType: 'replace',
            correctedContact: replacement.name,
            wrongContact: findContact(notMatch[1])?.name,
          },
          0.9
        );
      }
    }
  }

  const leadingNegMatch = cleaned.match(/^(?:no|not|nahi)\b[\s,]+(.+)/i);
  if (leadingNegMatch) {
    const rest = leadingNegMatch[1];
    const commaParts = rest.match(/^(.+?)\s*,\s*(.+)$/);
    if (commaParts) {
      const firstMethod = extractMethodSlot(commaParts[1]);
      const secondMethod = extractMethodSlot(commaParts[2]);
      if (firstMethod && secondMethod) {
        return buildIntent(
          'correction',
          {
            correctionType: 'replace',
            correctedMethod: secondMethod,
          },
          0.94
        );
      }
    } else {
      const firstMethodToken = rest.match(
        /(?:jazz\s*cash|easy\s*paisa|naya\s*pay|lemon\s*squeezy|stripe|paypal|razorpay|safepay|paddle|sadabiz|payfast|raast|dpay|\bmanual\b)/i
      );
      if (firstMethodToken && firstMethodToken.index !== undefined) {
        const splitAt = firstMethodToken.index + firstMethodToken[0].length;
        const firstMethod = extractMethodSlot(rest.slice(0, splitAt));
        const secondMethod = extractMethodSlot(rest.slice(splitAt));
        if (firstMethod && secondMethod) {
          return buildIntent(
            'correction',
            {
              correctionType: 'replace',
              correctedMethod: secondMethod,
            },
            0.94
          );
        }
      }
    }
  }

  if (/\b(?:i meant|mera matlab|actually)\b/i.test(lower)) {
    const phonePattern = /(?:\+?92|0)3\d{2}-?\d{7}\b/g;
    const withoutPhones = cleaned.replace(phonePattern, ' ');
    const phoneMatches = cleaned.match(phonePattern);
    const contactText =
      withoutPhones.replace(
        /(?:rs\.?|pkr|rupees|rupay)?\s*-?\d[\d,]*(?:\.\d+)?/gi,
        ' '
      ) + (phoneMatches ? ` ${phoneMatches.join(' ')}` : '');
    const contact = findContact(contactText);
    const method = extractMethodSlot(cleaned);
    const rawAmountMatch = withoutPhones.match(
      /(?:rs\.?|pkr|rupees|rupay)?\s*(-?\d[\d,]*(?:\.\d+)?)/i
    );
    const parsedRawAmount = rawAmountMatch
      ? Number(rawAmountMatch[1].replace(/,/g, ''))
      : undefined;
    const amount =
      parsedRawAmount !== undefined && Number.isFinite(parsedRawAmount)
        ? parsedRawAmount
        : extractAmount(withoutPhones);
    if (contact || method || amount !== undefined) {
      return buildIntent(
        'correction',
        {
          correctionType: 'replace',
          correctedContact: contact?.name,
          correctedMethod: method,
          correctedAmount: amount,
        },
        0.9
      );
    }
  }

  // 2. Payment intent (Security Action - never pays directly)
  if (matchesAnyTable(lower, tables, 'pay')) {
    return buildIntent(
      'pay',
      {
        contact: extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact,
        method: extractMethodSlot(cleaned),
        amount: extractAmount(cleaned),
      },
      0.95
    );
  }

  // 3. Delete / Cancel (Security Action)
  if (matchesAnyTable(lower, tables, 'delete')) {
    const cleanedTarget = cleaned
      .replace(
        /\b(?:delete|remove|cancel|hatao|mitao|karo|kar do|the|my|supprimer|supprime|effacer|efface|annuler|annule|retirer|retire|eliminar|elimina|borrar|borra|cancelar|cancela|quitar|quita)\b|डीلیٹ|مٹاؤ|ہٹاؤ|منسوخ|हटाओ|हटा दो|मिटाओ|मिटा दो|रद्द करो|डिलीट|ਮਿਟਾਓ|ਹਟਾਓ|ਰੱਦ ਕਰੋ|ਡਿਲੀਟ|احذف|حذف|امسح|ألغ|الغ|إلغاء|الغاء|امح/gi,
        ''
      )
      .trim();
    return buildIntent(
      'delete',
      { target: cleanedTarget || '7 AM alarm' },
      0.9
    );
  }

  // 4. Open app (checked before Message so "Open WhatsApp" / "WhatsApp kholo" don't match send_message)
  if (matchesAnyTable(lower, tables, 'open_app')) {
    const appName = extractAppName(cleaned);
    return buildIntent('open_app', { app: appName }, 0.87);
  }

  // 5. Message (Security Action)
  if (matchesAnyTable(lower, tables, 'send_message')) {
    const contact = extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact;
    const msgMatch = cleaned.match(
      /(?:saying|that|disant|que|diciendo|k|ke)\s+(.+)$/i
    );
    return buildIntent(
      'send_message',
      {
        contact,
        message: msgMatch ? msgMatch[1].trim() : undefined,
      },
      0.92
    );
  }

  // 6. Form fill & Class update (Security Actions)
  if (matchesAnyTable(lower, tables, 'form_fill')) {
    return buildIntent('form_fill', { formName: 'profile form' }, 0.88);
  }

  if (matchesAnyTable(lower, tables, 'class_update')) {
    return buildIntent('class_update', { topic: 'class status' }, 0.88);
  }

  // 7. Capabilities
  if (matchesAnyTable(lower, tables, 'capabilities')) {
    return buildIntent('capabilities', {}, 0.95);
  }

  // 8. Stop / Bye
  if (matchesAnyTable(lower, tables, 'stop')) {
    return buildIntent('stop', {}, 0.94);
  }

  // 8b. Clean up my words dictation (Routine - never auto-sends)
  const cleanWordsMatch = cleaned.match(
    /^(?:clean up my words|clean my words|fix my words|mere words saaf karo|mere alfaz saaf karo|alfaz saaf karo|baat saaf karo)(?:[:\s-]+(.+))?$/i
  );
  if (
    cleanWordsMatch ||
    /\b(?:clean up my words|clean my words|mere words saaf karo|mere alfaz saaf karo|alfaz saaf karo)\b|میرے الفاظ صاف کرو|الفاظ صاف کرو/i.test(
      lower
    )
  ) {
    const inlineDraft = cleanWordsMatch?.[1]?.trim() || '';
    return buildIntent(
      'clean_words',
      inlineDraft ? { draft: inlineDraft } : {},
      0.95
    );
  }

  // 8c. Daily Brief (Routine - spoken digest + Open-Meteo or cached weather)
  if (
    /\b(?:aaj ki briefing|morning briefing|daily briefing|daily brief|morning brief|briefing sunao|subah ki briefing|today'?s briefing|aaj ka khulasa)\b|آج کی بریفنگ|بریفنگ سناؤ/i.test(
      lower
    )
  ) {
    return buildIntent('daily_brief', {}, 0.95);
  }

  // 8d. About-me memory save ("mera naam ... hai", "main Lahore mein rehta hoon", "my name is ...", "I live in ...")
  if (
    /\b(?:mera naam|mera name|my name is|i live in|my city is|meri routine|my routine is|meri family|my family)\b|mein\s+(?:rehta|rehti)\s+hoon/i.test(
      lower
    )
  ) {
    return buildIntent('memory_save', { raw: cleaned }, 0.93);
  }

  // 9. Reminder (Routine) - checked before Call so "Remind me to call ..." routes to reminder
  if (matchesAnyTable(lower, tables, 'reminder')) {
    const timeLabel = extractTimeLabel(cleaned) ?? 'Today';
    const stripped = cleaned
      .replace(
        /\b(?:yaad dilao|yaad dila do|yaad karwa|yaad karwao|remind me to|remind me|reminder|set a reminder|rappelle-moi de|rappelle-moi|rappelle|rappeler|rappel|recuérdame|recuerdame|recordar|recordatorio|ka|ki|ke)\b|یاد دلاؤ|یاد|याद दिलाओ|याद दिलाना|रिमाइंडर|ਯਾਦ ਕਰਵਾਓ|ਯਾਦ ਦਿਵਾਓ|ذكرني|تذكير|نبهني/gi,
        ''
      )
      .trim();
    return buildIntent(
      'reminder',
      {
        text: stripped || cleaned,
        timeLabel,
      },
      0.93
    );
  }

  // 11. Call
  if (matchesAnyTable(lower, tables, 'call')) {
    const contact = extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact;
    return buildIntent('call', { contact }, 0.93);
  }

  // 12. Alarm / Timer (Routine)
  if (matchesAnyTable(lower, tables, 'alarm')) {
    const isTimer = matchesAnyTable(lower, tables, 'timer');
    const time = extractTimeLabel(cleaned) ?? (isTimer ? '5 minutes' : '7:00 AM');
    return buildIntent(
      'alarm',
      {
        mode: isTimer ? 'timer' : 'alarm',
        time,
      },
      0.92
    );
  }

  // 13. Settings toggles (Routine)
  if (matchesAnyTable(lower, tables, 'settings_toggle')) {
    const { setting, state } = extractToggleSetting(cleaned);
    return buildIntent('settings_toggle', { setting, state }, 0.91);
  }

  // 14. Calendar (Routine)
  if (matchesAnyTable(lower, tables, 'calendar_read')) {
    const day =
      /\bkal\b|tomorrow|کل|कल|भलके|ਭਲਕੇ|غدا|غداً|بكرة|demain|mañana|manana/i.test(
        lower
      )
        ? 'tomorrow'
        : 'today';
    return buildIntent('calendar_read', { day }, 0.92);
  }

  // 15. Read notifications (Routine)
  if (matchesAnyTable(lower, tables, 'read_notifications')) {
    return buildIntent('read_notifications', {}, 0.91);
  }

  // 15. Weather / Search (Routine)
  if (matchesAnyTable(lower, tables, 'weather')) {
    const isSearch = matchesAnyTable(lower, tables, 'search');
    return buildIntent(
      'weather',
      {
        mode: isSearch ? 'search' : 'weather',
        query: cleaned,
      },
      0.89
    );
  }

  // 16. Greeting (checked after weather/routine intents so "Mausam kiddan da hai?" routes to weather)
  if (matchesAnyTable(lower, tables, 'greeting')) {
    return buildIntent('greeting', {}, 0.92);
  }

  // 17. Music
  if (matchesAnyTable(lower, tables, 'music')) {
    return buildIntent('music', { query: cleaned }, 0.88);
  }

  return buildIntent('unknown', { raw: cleaned }, 0.2);
}
