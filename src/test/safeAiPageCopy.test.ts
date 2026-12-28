import { describe, expect, it } from 'vitest';
import { safeAiPageCopy } from '../data/safeAiPageCopy';
import { exchangeCopy } from '../lib/exchangeCopy';
import { searchLanguages } from '../lib/searchLocales';

describe('integrated Safe AI page copy', () => {
  it('keeps the approved Turkish greeting, questions and ferry conversation', () => {
    expect(safeAiPageCopy.tr).toMatchObject({
      hello: 'Merhaba, ben',
      intro: 'Türkiye’de seyahatinle ilgili ne merak ediyorsun?',
      newChat: 'Yeni sohbet',
      location: 'Konumumu kullan',
      placeholder: 'Safe AI’a sor…',
      faq: 'Sık sorulanlar',
      taxi: 'Taksi ne kadar tutar?',
      transit: 'Hangi toplu taşıma hattına binmeliyim?',
      exchange: 'Nerede döviz bozdurabilirim?',
      pharmacy: 'Yakında eczane var mı?',
      visit: 'Bugün nereleri gezebilirim?',
      dining: 'Yakınımda nerede yemek yiyebilirim?',
      stay: 'Nerede kalabilirim?',
      urgent: 'Türkiye’de acil durumda ne yapmalıyım?',
      tours: 'Hangi turlara katılabilirim?', discover: 'Bu şehirde neleri keşfedebilirim?',
      example: 'Eminönü’nden Kadıköy’e nasıl giderim?',
      ferry: 'Kadıköy vapuruna binebilirsin. Yola çıkmadan önce sefer saatlerini kontrol et.',
      schedule: 'Sefer saatlerine bak',
      disclaimer: 'Safe AI hata yapabilir. Önemli bilgileri doğrula.',
    });
  });

  it.each(searchLanguages)('has complete, distinct prompts and the real exchange tab label in %s', lang => {
    const copy = safeAiPageCopy[lang];
    expect(Object.keys(copy).sort()).toEqual(Object.keys(safeAiPageCopy.tr).sort());
    for (const value of Object.values(copy)) expect(value.trim()).not.toBe('');
    const prompts = [copy.taxi, copy.transit, copy.exchange, copy.pharmacy, copy.visit, copy.dining, copy.stay, copy.tours, copy.discover, copy.urgent];
    expect(new Set(prompts).size).toBe(10);
    expect(new Set([copy.visitAnswer, copy.diningAnswer, copy.stayAnswer]).size).toBe(3);
    expect(copy.toursAnswer).not.toBe(copy.discoverAnswer);
    expect(copy.exchangeAnswer).toContain(exchangeCopy[lang][6]);
  });
});
