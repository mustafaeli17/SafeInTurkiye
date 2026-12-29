import { normalizeSearchText } from '../services/searchCities.js'

// An incidental hotel mention can be a landmark, a pickup point or a destination.
export function tripConstraint(text:string) {
  const q=normalizeSearchText(text).normalize('NFC').replace(/[أإآ]/gu,'ا').replace(/[\u064b-\u065f]/gu,'').replace(/[^\p{L}]+/gu,' ').trim()
  const hotel=/\b(?:hotel\w*|otel\w*|unterkunft|alojamiento|hebergement|check in)\b|отел|гостиниц|فندق|酒店/.test(q)
  if (/\b(?:kafe\w*|cafe\w*|coffee shop|kaffeehaus)\b|кафе|مقهى|مقاهي|咖啡/.test(q)
    && /yakin|yaninda|konum|\bnear|location|nearby|standort|nahe|quartier|pres de|geolocalisation|cerca|ubicacion|рядом|поблизости|геолокац|ближай|قريب|بجوار|بالقرب|موقع|附近|定位/.test(q)
    && !/\b(?:hotel|otel)\w* (?:near|next to|close to|cerca|pres de)|kafe\w* (?:yakin|yaninda)\w* (?:bir )?otel|отел\p{L}* рядом с кафе/u.test(q)){
    return {topic:'nearby',tip:'findCafe'} as const
  }
  if (!/\b(?:airport|private|hotel) transfers?\b/.test(q)
    && /aktarma|\btransfers?\b|\bchanges\b|umsteigen|umstieg|correspondance|transbord|пересад|تبديل|تغيير الخط|换乘/.test(q)
    && /az aktarma|aktarmasiz|fewer|fewest|avoid|minimi|less|wenig|selten|vermeid|eviter|moins|evitar|menos|меньше|миним|без пересад|اقل|تجنب|少|避免|不想/.test(q)){
    return {topic:'transit',tip:'fewTransfers'} as const
  }
  if (/\b(?:turu?|turlar\w*|tours?|excursi\w*|ausflug|visite guidee)\b|экскурс|جولة|الجولات|一日游|旅行团/.test(q)
    && /otelden|bulusma|merkezden uzak|pick ?up|meeting point|far from|abhol|treffpunkt|rendez vous|prise en charge|recogida|punto de encuentro|lejos del centro|забер|мест[ао] встреч|اصطحاب|نقطة اللقاء|接送|集合|酒店接/.test(q)){
    return {topic:'tours',tip:'tourPickup'} as const
  }
  if (hotel && /\b(?:early|erken|fruh\w*|tot|temprano)\b|ранн|рано|مبكر|早班|一早/.test(q)
    && /\b(?:flight|ucacag\w*|ucus\w*|flug|vol|vuelo)\b|рейс|رحلة|航班|飞机/.test(q)
    && /leav|check ?out|depart|ayril|cikis|abreis|auscheck|quitt|sorti|salir|salida|выезд|غادر|مغادرة|退房|离开/.test(q)){
    return {topic:'stay',tip:'earlyDeparture'} as const
  }
  if (hotel && /\b(?:gec|gece|late|spat\w*|tard|tardive|tarde|noche)\b|поздн|ночью|متاخر|ليلا|深夜|很晚|晚到/.test(q)
    && /giris|varacag|ulasacag|check ?in|arriv|komme|anreis|eincheck|lleg|приед|заезд|засел|وصول|اصل|الدخول|入住|到/.test(q)
    && !/check ?out|cikis|выезд|退房/.test(q)){
    return {topic:'stay',tip:'lateArrival'} as const
  }
}

/** A short clarification only makes sense after a late check-in question. */
export function asksAboutEmptyDesk(text:string) {
  const q=normalizeSearchText(text).normalize('NFC')
  return q.length<=125
    && /\b(?:reception|front desk|desk|empfang|rezeption|recepcion|accueil|resepsiyon\w*)\b|стойк|ресепш|الاستقبال|前台/.test(q)
    && /nobody|no one|empty|closed|unattended|n[’']t staffed|kimse|kapali|bossa|niemand|keiner|geschlossen|unbesetzt|personne|ferme|nadie|cerrad|никого|закрыт|لا يوجد|احد|أحد|没人|無人|无人/.test(q)
}
