import type { TaxiQuote } from '../services/taxiTrip'
export const copy:Record<string,[string,string,string,string,string,string,string]> = {
 tr:['Seçilen rotalar için 0–5 dakika durarak bekleme varsayımı. Trafik ve güzergâh fiyatı değiştirebilir. Geçiş ve ek ücretler hariç.','Açılış','Bekleme / saat','Tarife kontrolü','Yaklaşık karşılığı','Güncel kur doğrulanamadı.','Şehirler arası yolculuk için şehir içi tarifeyi kullanamıyoruz.'],
 en:['Assumes 0–5 minutes stopped on the available routes. Traffic and route choice may affect the fare. Tolls and extras excluded.','Start','Waiting / hour','Tariff checked','Approximate value','Current rate unavailable.','A city fare cannot be used for an intercity trip.'],
 de:['Rechenbeispiel mit 0–5 Min. Standzeit. Verkehr und Strecke können den Preis ändern. Ohne Maut und Zuschläge.','Grundpreis','Wartezeit / Std.','Tarif geprüft','Ungefährer Gegenwert','Aktueller Kurs nicht verfügbar.','Der Stadttarif gilt hier nicht für Fahrten in eine andere Provinz.'],
 es:['Se suponen de 0 a 5 min de espera en las rutas disponibles. El tráfico y el trayecto influyen. Sin peajes ni suplementos.','Bajada de bandera','Espera / hora','Tarifa revisada','Equivalencia aproximada','Tipo de cambio sin verificar.','No usamos la tarifa urbana para viajes entre provincias.'],
 fr:['Hypothèse de 0 à 5 min à l’arrêt. Le trafic et le trajet peuvent modifier le tarif. Hors péages et suppléments.','Prise en charge','Attente / heure','Tarif vérifié','Équivalent indicatif','Taux actuel indisponible.','Le tarif urbain ne peut pas servir pour un trajet entre provinces.'],
 ar:['يفترض التقدير توقفاً بين صفر وخمس دقائق. قد تختلف الأجرة بحسب الازدحام والمسار. لا يشمل الرسوم والإضافات.','فتح العداد','الانتظار بالساعة','تاريخ التحقق','ما يعادل تقريباً','تعذر التحقق من سعر الصرف.','لا نطبق تعرفة المدينة على الرحلات بين المحافظات.'],
 ru:['В расчёте заложено от 0 до 5 минут стоянки. Цена зависит от пробок и маршрута. Без дорожных сборов и доплат.','Посадка','Ожидание / ч','Тариф проверен','Примерная сумма','Актуальный курс недоступен.','Для поездок между провинциями городской тариф не применяется.'],
 zh:['按可选路线及停车等候零至五分钟估算。路况和路线会影响车费，不含通行费和附加费。','起步费','每小时等候费','费率核实日期','约合','暂时无法核实汇率。','跨省行程不能按市内费率估算。'],
}
export const intercityText=(lang:string)=>(copy[lang]??copy.en)[6]
export function routeSpan(values:number[],lang:string){
  if(!values.length)return '—'
  const format=(value:number)=>value.toLocaleString(lang,{maximumFractionDigits:1})
  const low=format(Math.min(...values)), high=format(Math.max(...values))
  return low===high?low:low+'–'+high
}
export function fareText(q:TaxiQuote,lang:string){
  const n=(v:number)=>v.toLocaleString(lang,{maximumFractionDigits:2})
  return '₺'+n(q.amount)+(q.hasRange?' – ₺'+n(q.upper):'')
}
