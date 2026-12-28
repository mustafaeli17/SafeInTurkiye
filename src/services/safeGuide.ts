import { normalizeSearchText } from './searchCities.js';

export const safeTopics = [
  'istanbulCard', 'ankaraCard', 'izmirCard', 'antalyaCard', 'departures', 'meter', 'currency',
  'location', 'booking', 'openingHours', 'sights', 'balloons', 'availability', 'emergency',
  'earthquake', 'lostCard', 'bookingLink', 'accessibility', 'offline', 'pharmacy', 'taxi', 'transit', 'nearby',
] as const;
export type SafeTopic = typeof safeTopics[number];

// Handle Arabic digits, vowel marks and formatting characters before matching in either runtime.
function normalize(text: string) {
  return normalizeSearchText(text)
    .replace(/[\p{Cf}\u0640]|[\u064b-\u065f]/gu, '')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
}

function transportCard(q: string): SafeTopic | null {
  if (/\bistanbul ?kart(?!al)|\bistanbul card\b|伊斯坦布尔卡|اسطنبول كارت|بطاقة اسطا?نبول/.test(q)) return 'istanbulCard';
  if (/\b(?:baskent|ankara) ?kart(?!al)/.test(q)) return 'ankaraCard';
  if (/\bizmir(?:im)? ?kart(?!al)/.test(q)) return 'izmirCard';
  if (/\bantalya ?kart(?!al)/.test(q)) return 'antalyaCard';

  if (!/(?:ulasim|otobus|metro) kart|(?:transport|travel|transit|metro|bus) card|verkehrskarte|(?:carte|tarjeta) de transport|транспортн\S* карт|بطاقة (?:مواصلات|النقل)|交通卡|公交卡/.test(q)) return null;
  if (/\b(?:istanbul|estambul)\b|стамбул|اسطا?نبول|伊斯坦布尔/.test(q)) return 'istanbulCard';
  if (/\bankara\b|анкар|انقرة|انقره|安卡拉/.test(q)) return 'ankaraCard';
  if (/\b(?:izmir|esmirna)\b|измир|ازمير|伊兹密尔/.test(q)) return 'izmirCard';
  if (/\bantalya\b|антал|انطاليا|安塔利亚/.test(q)) return 'antalyaCard';
  return null;
}

export function localTopic(question: string): SafeTopic | null {
  const q = normalize(question).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const matches = (...patterns: RegExp[]) => patterns.some(pattern => pattern.test(q));

  // Explicit requests for rescue take precedence even when another topic is mentioned.
  if (matches(
    /(?:^|\D)112(?!\d)|\b(?:sos|acil|ambulans\w*|itfaiye|ambulances?|ambulancias?|emergenc(?:y|ies|ias?)|notfall\w*|notruf\w*|krankenwagen|rettungsdienst|urgences?)\b/,
    /^(?:please )?(?:help(?: me)?|i need help|yardim|hilfe|ayuda|imdat)(?: please| (?:right )?now)?$/,
    /yardim (?:edin|cagir|lazim)|polis[i]? (?:ara|cagir)|yangin var|nefes alam|call for help|call (?:the )?(?:police|fire brigade)|not breathing|can t breathe/,
    /au secours|aidez moi|besoin d aide|appeler la police|socorro|necesito ayuda|llamar a la policia|brauche (?:dringend )?hilfe|polizei rufen/,
    /экстренн|скорую|скорая|скорои помощи|помогите|вызвать полицию|اسعاف|طواري|حالة طار|انقذوني|ساعدوني|النجدة|اتصل بالشرطة|紧急|救护车|救命|急救|报警/,
  )) return 'emergency';
  if (matches(/deprem|earthquake|erdbeben|seisme|tremblement de terre|terremoto|землетряс|زلزال|هزة ارضية|地震/)) return 'earthquake';

  const card = transportCard(q);
  if (card) return card;
  if (matches(/\bkart\w*|\bcards?\b|bankkarte|kreditkarte|\bcarte\b|tarjeta|карт|بطاق|银行卡|信用卡/)
    && matches(/kayb|kayip|calin|dondur|\b(?:lost|lose|stolen|freeze)\b|verlor|verlust|gestohlen|perd|vole|pierdo|roba|потер|укра|فقد|سرق|ضاعت|丢|被盗/)) return 'lostCard';

  const booking = matches(/rezervasyon|\bbooking|reserv(?:a|ierung)|buchung|брон|حجز|预订|预约/);
  if ((booking || matches(/odeme|payment|zahlung|paiement|pago|оплат|دفع|付款/))
    && matches(/baglanti|site\S* guven|link|lien|enlace|ссыл|رابط|链接/)) return 'bookingLink';
  if (matches(/erisilebilir|tekerlekli sandalye|accessib|wheelchair|step free|barrierefrei|rollstuhl|accesib|fauteuil roulant|silla de ruedas|маломобильн|инвалидн|سهولة الوصول|كرسي متحرك|无障碍|轮椅/)) return 'accessibility';
  if (matches(/cevrimdisi|offline|hors ligne|sin conexion|офлаин|دون اتصال|无法上网|离线|没有网络/)
    || (matches(/internet|интернет|انترنت/) && matches(/kesil|yok|olma|kop|los[esit]|without|no |fehlend|ohne|coupure|sans|pierdo|sin |отсутств|без |انقطاع|بدون/))) return 'offline';
  const nearby = matches(/yakinim|yakindaki|en yakin\b|near me|nearby|in (?:der|meiner) nahe|a proximite|pres de moi|cerca de mi|рядом|поблизости|بالقرب|قريب مني|اقرب|附近/);
  const lookingFor = nearby || matches(/\b(?:nearest|closest|where|find|open|around|need|looking for)\b/);
  if (matches(/eczane|pharmacie\b|apotheke|farmacia|аптек|صيدلي|药房|药店/)
    || (matches(/\bpharmac(?:y|ies)\b/) && (lookingFor || matches(/^pharmac(?:y|ies)\b|on duty/)))) return 'pharmacy';
  if (matches(/konum|location|standort|position|localisation|ubicacion|геолокац|موقعي|定位/)
    && matches(/bulunam|calism|izin|not |can t|cannot|permission|unable|nicht|introuvable|ne fonctionne|no se|не работа|разрешен|تعذر|اذن|无法|权限/)) return 'location';
  if (matches(/son (?:sefer|metro|otobus|vapur)|aktarma ucret|last (?:departure|train|metro|bus|ferry|tram)|letzte\w* (?:abfahrt|zug|bus|bahn)|dernier (?:depart|train|metro|bus)|ultima salida|ultimo (?:tren|autobus|metro)|последн\S* (?:реис|поезд|автобус)|اخر رحلة|末班|换乘费用/)) return 'departures';

  if (matches(/\bsari (?:araba|araca|aracla|arabaya|arabada|arabayla)\b/) &&
      matches(/yol paras|ucret|kac lira|ne kadar (?:tutar|oder|yazar)/) &&
      !matches(/kirala|satilik|benzin|yakit/)) return 'taxi';
  const taxi = matches(/\b(?:taksi(?:yle|ye|ler|nin|den)?|taxi(?:s|fahrt|preis|kosten)?|yellow cab)\b|такси(?!м)|تاكسي|تكسي|سيارة اجرة|出租车|打车/);
  if (matches(/taksimetre|taximeter|taxameter|taximetro|таксометр|计价器/)
    || (taxi && matches(/farkli|differ|meter\b|abweich|varia|отлич|العداد|يختلف/))) return 'meter';
  if (taxi && (lookingFor || matches(
    /^taxi$|\btaksi|how much|cost|fare|price|estimate|calculate|airport|taxi (?:to|from)|(?:take|get|book) a taxi/,
    /taxi(?:fahrt|preis|kosten)|kostet|flughafen|prix|combien|aeroport|cuanto|precio|tarifa?\b|aeropuerto|такси|تاكسي|تكسي|سيارة اجرة|出租车|打车/,
  ))) return 'taxi';
  if (matches(
    /doviz|(?:referans|euro|dolar|sterlin|usd|eur) kur|exchange rate|^currency$|currency (?:exchange|rate|converter)|exchange (?:money|office|bureau)|reference rate/,
    /wechselkurs|referenzkurs|wechselstube|taux de (?:change|reference)|bureau de change|tipo de (?:cambio|referencia)|casa de cambio/,
    /обменник|валют|справочныи курс|صرافة|سعر الصرف|تحويل العملات|汇率|换汇|兑换点/,
    /\b(?:euro|eur|dolar|dollar|usd|gbp|try|tl|lira)\b (?:kac|to|in|into) (?:euro|eur|dolar|dollar|usd|gbp|try|tl|lira)\b/,
  )) return 'currency';
  if (matches(
    /saat kacta (?:ac|kapan)|acik mi|calisma saat|open (?:right )?now|opening hours|(?:what time|when) do(?:es)? .{1,50} (?:open|close)\b/,
    /offnungszeiten|jetzt geoffnet|ouverts? maintenant|horaires d ouverture|abiert[oa]s? ahora|horario de apertura|открыт\S* .*сеичас|ساعات العمل|مفتوح\S* الان|营业/,
  )) return 'openingHours';
  if (matches(/kapadok|cappado|kappadok|capadoc|каппадок|كابادوك|卡帕多奇/)
    && matches(/balon|balloon|ballon|montgolfier|globo|шар|مناطيد|منطاد|热气球/)) return 'balloons';
  if (matches(/gezilecek|nere(?:yi|leri) gez|places to visit|sightseeing|what (?:to|should i) (?:see|visit)|sehenswurdig|lieux a visiter|que visiter|lugares que visitar|que ver en|места для посещения|что посмотреть|اماكن الزيارة|游览|景点/)) return 'sights';
  if (matches(/fotograf|musaitlik|photos?|fotos?|фото|الصور|照片/)
    && matches(/fiyat|garanti|price|availability|preis|verfugbarkeit|prix|disponib|precio|наличие|цены|الاسعار|التوفر|价格/)) return 'availability';
  if (booking && matches(/talep|kesin|onay|durum|request|status|confirm|my (?:booking|reservation)|bestatigt|anfrage|demande|solicitud|заявк|подтверж|طلب|مؤكد|申请|确认/)) return 'booking';

  if (matches(
    /toplu tasima|\b(?:ulasim|metro|otobus|tren|vapur|tramvay|marmaray|ferry|tram|subway|transit|transports?|transporte|autobus|bahn|nahverkehr|opnv)\b/,
    /общественн\S* транспорт|метро|автобус|مواصلات|النقل العام|مترو|حافل|地铁|公交|公共交通/,
  ) || (matches(/\b(?:bus|train)\b/) && (lookingFor || matches(/^(?:bus|train)$|station|route|airport|take|catch|stop|from|ticket|schedule|to the/)))) return 'transit';
  if (nearby || matches(/(?:nearest|closest) (?:atm|hospital|bank|restaurant|shop|cafe)/)) return 'nearby';
  return null;
}

export function hasPrivateData(question: string): boolean {
  if (/\bsk-[a-z0-9_-]{10,}|\bbearer\s+\S+|-----BEGIN .*PRIVATE KEY/i.test(question)) return true;
  const q = normalize(question);
  if (/\b(?:my name is|my address is|adim|adresim|api[ _-]?key)\b|je m appelle|me llamo|mein name ist|меня зовут|اسمي |我叫/.test(q)) return true;
  if (/@|https?:\/\/|www\.|\b(?:iban|cvv|cvc|password|passwort|contrasena|sifrem|otp)\b|mot de passe|пароль|كلمة المرور|密码/.test(q)) return true;
  if (/(?:\bpin\b|sifre|verification code|dogrulama kod|رمز التحقق|验证码)\D{0,16}\d{3,}/.test(q)) return true;
  if (/-?\d{1,2}\.\d{3,}\s*[,; ]\s*-?\d{1,3}\.\d{3,}/.test(q)) return true;

  // Keep ordinary travel dates usable. Treat formatted phone, card and ID numbers as private.
  const withoutDates = q.replace(/\b(?:\d{4}[-/]\d\d[-/]\d\d|\d\d[./-]\d\d[./-]\d{4})\b/g, '');
  if (/\d(?:[ .()+-]*\d){6}/.test(withoutDates)) return true;
  if (/\b[a-z]{1,3}\d{5,}\b|\bpnr\s*[:#-]?\s*[a-z0-9]{6}\b/.test(q)) return true;
  if (/\b(?=[A-Z0-9]{6}\b)(?=[A-Z]*\d)(?=\d*[A-Z])[A-Z0-9]+\b/.test(question)) return true;

  const identifier = /pasaport|passport|reisepass|passeport|pasaporte|паспорт|جواز|护照|kimlik|\bpnr\b|rezervasyon|booking|reserv(?:ation|a|ierung)|confirmation|buchung|брон|حجز|预订|订单/.test(q);
  if (!identifier) return false;
  // Booking references may be entirely alphabetic, or combine letters, digits and hyphens.
  return /(?:code|ref|no|number|kodum?|nummer|رقم|号)\s*[:#-]?\s*\b[A-Z]{5,10}\b/.test(question)
    || /\b(?=[a-z0-9-]{4,}\b)[a-z-]*\d/.test(withoutDates);
}
