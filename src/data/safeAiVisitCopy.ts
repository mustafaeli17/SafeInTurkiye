import type { SearchLanguage } from '../lib/searchLocales'

export type VisitDetail = 'price' | 'hours' | 'availability'

export const visitDetailCopy: Record<SearchLanguage, Record<VisitDetail, string>> = {
  tr: {
    price: 'Ziyaret tarihin için kesin giriş ücretlerini doğrulayamıyorum. Fiyatlar müzeye ve bilet türüne göre değişebilir. Her müzenin resmî bilet sayfasında tarihi, ziyaretçi kategorini ve hangi bölümlerin fiyata dâhil olduğunu kontrol et.',
    hours: 'Ziyaret günü müzenin açık olup olmadığını ve saatlerini doğrulayamıyorum. Müzenin resmî sayfasında o güne ait duyurulara ve son giriş saatine bak. Son giriş, kapanıştan daha erken olabilir.',
    availability: 'Kalan bilet sayısını anlık olarak göremiyorum. Müzenin resmî bilet sayfasında tarih, saat ve kişi sayısını seç. Kontenjan görünmüyorsa gitmeden önce gişeyi ara.',
  },
  en: {
    price: 'I can’t verify exact admission prices for your visit date. Prices can vary by museum and ticket type. Check each museum’s official ticket page for your date, visitor category and which exhibits are included.',
    hours: 'I can’t confirm whether the museum will be open on your visit date or what hours it will keep. Check the museum’s official notices for that day and the last admission time, which may be earlier than closing.',
    availability: 'I can’t see live ticket availability. Select the date, time and group size on the museum’s official ticket page. If it doesn’t show availability, call the ticket office before you go.',
  },
  de: {
    price: 'Ich kann die genauen Eintrittspreise für deinen Besuchstag nicht bestätigen. Sie können je nach Museum und Ticketart variieren. Prüfe auf der offiziellen Ticketseite jedes Museums das Datum, die Besuchergruppe und die enthaltenen Ausstellungen.',
    hours: 'Ich kann die Öffnungszeiten für deinen Besuchstag nicht bestätigen. Prüfe auf der offiziellen Museumsseite die Hinweise für diesen Tag und den letzten Einlass. Der kann vor der Schließzeit liegen.',
    availability: 'Ich kann nicht in Echtzeit sehen, ob noch Tickets verfügbar sind. Wähle auf der offiziellen Ticketseite des Museums Datum, Uhrzeit und Personenzahl. Falls keine Verfügbarkeit angezeigt wird, ruf vorab an der Kasse an.',
  },
  fr: {
    price: 'Je ne peux pas confirmer les tarifs d’entrée exacts à la date de votre visite. Ils peuvent varier selon le musée et le type de billet. Sur la billetterie officielle de chaque musée, vérifiez la date, votre catégorie de visiteur et les expositions incluses.',
    hours: 'Je ne peux pas confirmer les horaires d’ouverture le jour de votre visite. Consultez les annonces du musée pour cette date sur son site officiel. La dernière entrée peut avoir lieu avant la fermeture.',
    availability: 'Je ne peux pas vérifier les places restantes en temps réel. Sélectionnez la date, l’heure et le nombre de visiteurs sur la billetterie officielle du musée. Si les disponibilités ne s’affichent pas, appelez le guichet avant de partir.',
  },
  es: {
    price: 'No puedo confirmar el precio exacto de las entradas para la fecha de tu visita. Puede variar según el museo y el tipo de entrada. En la web oficial de cada museo, comprueba la fecha, la categoría de visitante y las exposiciones incluidas.',
    hours: 'No puedo confirmar el horario de apertura para el día de tu visita. Consulta los avisos del museo para esa fecha en su web oficial. La última entrada puede ser antes del cierre.',
    availability: 'No puedo comprobar en tiempo real si quedan entradas. Elige la fecha, la hora y el número de visitantes en la web oficial del museo. Si no aparece la disponibilidad, llama a la taquilla antes de ir.',
  },
  ar: {
    price: 'لا أستطيع تأكيد رسوم الدخول بدقة في تاريخ زيارتك. قد تختلف الأسعار حسب المتحف ونوع التذكرة. راجع صفحة التذاكر الرسمية لكل متحف وتحقّق من التاريخ وفئة الزائر والأقسام المشمولة في السعر.',
    hours: 'لا أستطيع تأكيد مواعيد فتح المتحف يوم زيارتك. راجع إعلانات ذلك اليوم على الموقع الرسمي للمتحف وتحقّق من موعد آخر دخول، فقد يسبق موعد الإغلاق.',
    availability: 'لا أستطيع معرفة عدد التذاكر المتبقية لحظيًا. اختر التاريخ والوقت وعدد الزوار على صفحة التذاكر الرسمية للمتحف. إذا لم يظهر مدى التوفّر، اتصل بشباك التذاكر قبل الذهاب.',
  },
  ru: {
    price: 'Я не могу подтвердить точную стоимость входа на дату вашего визита. Цены могут зависеть от музея и типа билета. На официальном сайте каждого музея проверьте дату, категорию посетителя и то, какие экспозиции входят в стоимость.',
    hours: 'Я не могу подтвердить часы работы музея на день вашего визита. Проверьте объявления на эту дату и время последнего входа на официальном сайте музея. Посетителей могут перестать впускать до закрытия.',
    availability: 'Я не вижу, сколько билетов осталось в продаже. На официальном сайте музея выберите дату, время и число посетителей. Если наличие билетов не указано, позвоните в кассу перед поездкой.',
  },
  zh: {
    price: '我无法核实参观当天的确切门票价格。票价可能因博物馆和票种而异。请在各馆官方购票页面核对参观日期、适用人群和门票包含的展区。',
    hours: '我无法确认参观当天的开放时间。请查看博物馆官网当天的公告和最晚入馆时间。停止入馆的时间可能早于闭馆时间。',
    availability: '我无法实时查询余票。请在博物馆官方购票页面选择日期、时段和参观人数。如果页面没有显示余票，出发前可以致电售票处确认。',
  },
}
