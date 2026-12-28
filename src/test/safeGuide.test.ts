import { describe, expect, it } from 'vitest';
import { getGuideRows } from '../data/travelFaqRows';
import { hasPrivateData, localTopic } from '../services/safeGuide';

describe('local travel guide', () => {
  it.each(['tr', 'en', 'de', 'fr', 'es', 'ar', 'ru', 'zh'])('recognizes all visible FAQ questions in %s', lang => {
    const questions = getGuideRows(lang).filter((_, index) => index !== 9).map(row => row[lang === 'tr' ? 0 : 1]);
    expect(questions.map(localTopic)).toEqual([
      'istanbulCard', 'ankaraCard', 'izmirCard', 'antalyaCard', 'departures', 'meter', 'currency',
      'location', 'booking', 'openingHours', 'sights', 'balloons', 'availability', 'emergency',
      'earthquake', 'lostCard', 'bookingLink', 'accessibility', 'offline',
    ]);
    expect(questions.filter(hasPrivateData)).toEqual([]);
  });

  it.each([
    'Ambulans çağırın, yakınımda eczane var mı?', 'I need help right now!', 'Call 112 near my hotel',
    'Hilfe! Ich brauche einen Krankenwagen!', 'Au secours !', '¡Necesito una ambulancia!',
    'اتصل بـ١١٢', 'Нужна скорая!', '快叫救护车！', 'Yardım edin!', 'SOS',
    'Help me please!', 'Ich brauche dringend Hilfe!', 'Aidez-moi, vite !', '¡Socorro!',
    'النجدة من فضلك', 'Помогите мне!', '请帮我报警', 'Polisi arayın!', 'Yangın var!',
    'Call the fire brigade', 'Someone is not breathing', 'J’ai besoin d’aide !',
  ])('prioritizes emergency help for %s', question => {
    expect(localTopic(question)).toBe('emergency');
  });

  it.each([
    ['earthquake', 'Yakınımda deprem oldu, ne yapayım?'],
    ['emergency', 'Depremden sonra ambulans lazım'],
    ['istanbulCard', 'İSTANBULKART nereden alınır?'],
    ['ankaraCard', 'Başkent Kart nerede satılıyor?'],
    ['izmirCard', 'İzmirim Kart nasıl yüklenir?'],
    ['antalyaCard', 'Where can I buy a bus card in Antalya?'],
    ['lostCard', "İstanbul'da banka kartımı kaybettim"],
    ['bookingLink', 'Is the payment link for my reservation safe?'],
    ['booking', 'Rezervasyonum onaylandı mı?'],
    ['meter', 'Taksimetre neden daha pahalı?'],
    ['departures', 'What time is the last metro?'],
    ['currency', '100 Euro kaç TL?'],
    ['pharmacy', 'Yakınımda nöbetçi eczane var mı?'],
    ['pharmacy', 'أين أقرب صيدلية؟'],
    ['taxi', "Taksim'den havalimanına taksi ücreti hesapla"],
    ['taxi', 'Сколько стоит такси до аэропорта?'],
    ['transit', 'How do I get to the airport by public transport?'],
    ['transit', '怎么坐地铁去机场？'],
    ['nearby', 'Yakınımdaki ATM’leri bul'],
    ['nearby', 'Was gibt es in meiner Nähe?'],
    ['location', 'Konumumu bulamıyor, izinleri nasıl açarım?'],
    ['offline', 'İnternet bağlantım kesildi'],
    ['currency', 'Euro kuru nedir?'],
    ['pharmacy', 'I need help finding the nearest pharmacy'],
    ['transit', 'ÖPNV vom Flughafen'],
    ['transit', 'Toplu taşımayla nasıl gidebilirim?'],
    ['transit', '¿Cómo puedo ir en transporte público?'],
    ['transit', 'Comment utiliser les transports en commun ?'],
    ['sights', 'What should I see in Istanbul?'],
    ['openingHours', 'What time do nearby restaurants close?'],
    ['bookingLink', 'Bu rezervasyon sitesi güvenli mi?'],
    ['availability', 'Otel fiyatları ve müsaitlik kesin mi?'],
  ])('routes to %s for %s', (topic, question) => {
    expect(localTopic(question)).toBe(topic);
  });

  it.each([
    '', '???', 'asdfasdf', 'What is the capital of France?', 'Ankara hava nasıl?', 'Taksim nerede?',
    'I lost my luggage in Istanbul', 'Where is my birthday card?', 'Can you help me learn English?',
    'Can I open a bank account?', 'How do I exchange my shoes?', 'What is the price of a painting?',
    'Why does this link not work?', 'İstanbul’da kredi kartı geçiyor mu?', 'How many meters in a mile?',
    'How do I train my dog?', 'I need help with homework', 'Can you write a taxi driver poem?',
    'How do I get a job at a pharmacy?', 'How do I learn to drive a bus?', 'How do I become a taxi driver?',
    'How do I close my card account?', 'Where is the nearest star?', 'Ankara Kartal maçı kaçta?',
    'Is there a wildlife reservation in Turkey?', 'Is the euro the currency of Germany?',
  ])('does not guess at unrelated questions like %s', question => {
    expect(localTopic(question)).toBeNull();
  });
});

describe('private data stays local', () => {
  it.each([
    'user+guide@example.test', 'user @ example.test', '+90 (555) 123 45 67', '٠٥٥٥١٢٣٤٥٦٧',
    '4111-1111-1111-1111', 'TR00 0000 0000 0000 0000 0000 00', 'Pasaport no: U1234567',
    'passport AB123456', 'PNR: XYZTUV', 'Rezervasyon kodum A3B45Q', 'Booking ref: ABC-123',
    'Confirmation number 123456', 'رقم الحجز: AB9034', '预订号：AC6342', 'PIN: 3471',
    'şifrem deneme!', 'My password is example', '41.00824, 28.97836', 'https://example.test/?token=foo',
    'My name is Alex Example', 'Ev adresim Örnek Sokak No: 1', 'PNR: abcdef', 'A3B4D5',
    'API key: example-only', 'TR12 3456 7890 1234 5678 9012 34', 'رقم جواز السفر: a123456',
    'T.C. kimlik numaram 00000000000', '011 222 33 44', '预订号：ＡＢＣ１２３',
  ])('flags sensitive content in %s', question => {
    expect(hasPrivateData(question)).toBe(true);
  });

  it.each([
    'How do I call 112?', 'Is my booking confirmed?', 'What if I lose my passport?',
    'Rezervasyon kodumu nerede bulurum?', 'Kartımı kaybettim', '2 adults and 3 children',
    '100 EUR kaç TL?', 'Metro M2 saat 22:30’da açık mı?', 'Is there a bus on 2026-12-27?',
    'WHERE IS MY PASSPORT?', 'I lost my PASSPORT', 'Is my booking for 2026-12-27 confirmed?',
  ])('allows a general question like %s', question => {
    expect(hasPrivateData(question)).toBe(false);
  });
});
