// Synthetic examples shared by the server boundary and rendered-page tests.
export const pilotSamples = [
  {
    lang:'en', city:'istanbul', topic:'visit',
    question:'I have just one afternoon in Istanbul. How can I fit in a museum and lunch without crisscrossing the city?',
    answer:'Pick the museum first, then look for lunch within walking distance. That leaves more of your afternoon for the exhibits.',
  },
  {
    lang:'de', city:'antalya', topic:'stay',
    question:'Ich komme spät in Antalya an. Was sollte ich vor der Anreise mit dem Hotel klären?',
    answer:'Fragen Sie das Hotel, ob Sie noch spät einchecken können. Lassen Sie sich auch erklären, wie Sie dann ins Zimmer kommen.',
  },
  {
    lang:'fr', city:'izmir', topic:'transit',
    question:'Je voudrais visiter Izmir sans voiture. Comment préparer mes trajets en transports en commun pour éviter les correspondances ?',
    answer:'Indiquez votre point de départ et votre destination, puis choisissez votre heure de départ. Comparez les trajets en privilégiant ceux avec peu de correspondances.',
  },
  {
    lang:'es', city:'cappadocia', topic:'tours',
    question:'Quiero hacer una excursión en Capadocia. ¿Qué conviene comprobar antes de reservar si me alojo lejos del centro?',
    answer:'Comprueba si la excursión incluye la recogida en tu hotel. Si tienes que ir al punto de encuentro, revisa cómo llegar antes de reservar.',
  },
  {
    lang:'ru', city:'istanbul', topic:'nearby',
    question:'Как в Стамбуле найти кафе рядом с отелем, если я не хочу включать геолокацию?',
    answer:'Укажите район отеля вручную и выберите кафе. Так вы сможете посмотреть варианты поблизости без доступа к геолокации.',
  },
  {
    lang:'ar', city:'istanbul', topic:'dining',
    // Confirmation questions have a dedicated guide-only regression test.
    question:'كيف أختار مطعمًا لتناول العشاء مع عائلتي في إسطنبول بعد زيارة المتحف؟',
    answer:'ابحث عن مطعم في حي المتحف حتى تتجنب التنقل الطويل. راجع قائمة الطعام مع عائلتك قبل الذهاب.',
  },
  {
    lang:'zh', city:'istanbul', topic:'taxi',
    question:'我在伊斯坦布尔，想先估算去机场的出租车费。为什么实际车费可能会有差别？',
    answer:'先输入上车地点和目的地，看看预估车费。路上如果堵车，或者需要支付过路费，实际车费可能会有所不同。',
  },
  {
    lang:'tr', city:'istanbul', topic:'visit',
    question:'İstanbul’da müze ve yemek için yolda daha az vakit geçirmek istiyorum. Nasıl planlayayım?',
    answer:'Önce görmek istediğin müzeyi seç, sonra yürüyerek ulaşabileceğin bir restoran bul. Böylece yolda daha az vakit geçirirsin.',
  },
] as const
