import { describe, expect, it } from 'vitest'
import { arrivalAirports } from '../lib/arrivalAirports'
import { safeTaxiTrip, taxiExamples } from '../services/safeTaxiPlaces'

describe('known taxi reference points', () => {
  it('uses the existing landside passenger points and Turkish tariff provinces', () => {
    expect(taxiExamples).toHaveLength(3)
    expect(taxiExamples[2]).toEqual(safeTaxiTrip('AYT → Kaleiçi'))
    expect(taxiExamples[0].origin).toMatchObject({ ...arrivalAirports.IST.point, city: 'İstanbul' })
    expect(taxiExamples[1].origin).toMatchObject({ ...arrivalAirports.ADB.point, city: 'İzmir', district: 'Gaziemir' })
    expect(taxiExamples[1].destination).toMatchObject({ city: 'İzmir', district: 'Konak' })
  })

  it.each([
    'İstanbul Havalimanı’ndan Sultanahmet’e taksi ne kadar?',
    "İstanbul Havalimanı'ndan Sultanahmet'e taksi ücreti",
    'istanbul havalimanindan sultanahmete taksi kaç tl?',
    'Merhaba, İstanbul Havalimanı’ndan Sultanahmet’e sarı taksiyle gitmek yaklaşık kaç Türk lirası tutar?',
    'İstanbul Havalimanı’ndan Sultanahmet’e taksiyle gidersem ne kadar öderim?',
    'IST → Sultanahmet',
    'How much is a taxi from Istanbul Airport to Sultanahmet?',
    'Was kostet ein Taxi vom Flughafen Istanbul nach Sultanahmet?',
    'Combien coûte un taxi de l’aéroport d’Istanbul à Sultanahmet ?',
    '¿Cuánto cuesta un taxi del aeropuerto de Estambul a Sultanahmet?',
    'Сколько стоит такси из аэропорта Стамбула до Султанахмета?',
    'كم تكلفة التاكسي من مطار إسطنبول إلى السلطان أحمد؟',
    '从伊斯坦布尔机场到苏丹艾哈迈德打车多少钱？',
    'Taxi to Sultanahmet from Istanbul Airport',
    'Sultanahmet’e İstanbul Havalimanı’ndan taksi kaç lira?',
  ])('keeps the direction in %s', question => {
    expect(safeTaxiTrip(question)).toEqual(taxiExamples[0])
  })

  it.each([
    'İzmir Adnan Menderes Havalimanı’ndan Konak’a taksi ne kadar?',
    'İzmir’de ADB’den Konak Meydanı’na taksi kaç TL?',
    'Taxi from Izmir Airport to Konak',
    'ADB -> Konak',
  ])('recognizes the İzmir example in %s', question => {
    expect(safeTaxiTrip(question)).toEqual(taxiExamples[1])
  })

  it.each([
    ['Taksimden Kadıköy’e taksi kaç TL?', 'Taksim', 'Kadıköy Meydanı', 'İstanbul'],
    ['Kadıköy’den SAW’a taksi ne kadar?', 'Kadıköy Meydanı', 'Sabiha Gökçen Havalimanı', 'İstanbul'],
    ['Wie teuer ist ein Taxi von SAW nach Taksim?', 'Sabiha Gökçen Havalimanı', 'Taksim', 'İstanbul'],
    ['Taksim’den İstanbul Havalimanına taksi ücreti', 'Taksim', 'İstanbul Havalimanı', 'İstanbul'],
    ['Taxi from SAW to IST', 'Sabiha Gökçen Havalimanı', 'İstanbul Havalimanı', 'İstanbul'],
    ['Konak’tan ADB’ye taksi kaç lira?', 'Konak Meydanı', 'İzmir Adnan Menderes Havalimanı', 'İzmir'],
    ['Taxi from Alsancak to Çeşme', 'Alsancak Gar', 'Çeşme', 'İzmir'],
    ['Esenboğa’dan Kızılay’a taksi kaç TL?', 'Ankara Esenboğa Havalimanı', 'Kızılay', 'Ankara'],
    ['Taxi from Antalya Airport to Kaleiçi', 'Antalya Havalimanı', 'Kaleiçi (Hadrian Kapısı)', 'Antalya'],
    ['Taxi from BJV to Bodrum', 'Milas-Bodrum Havalimanı', 'Bodrum Merkez', 'Muğla'],
  ])('resolves %s', (question, origin, destination, city) => {
    expect(safeTaxiTrip(question)).toMatchObject({ origin:{name:origin, city}, destination:{name:destination, city} })
  })

  it.each([
    'Taksim', 'To Sultanahmet', 'Taksim Kadıköy', 'Taksi Taksim ile Kadıköy arası',
    'İstanbul’dan Sultanahmet’e taksi', 'İstanbul’da havalimanından Taksim’e taksi',
    'Taxi from airport to Taksim', 'Taxi from IST to Istanbul', 'Taxi from ADB to Taksim',
    'Taksimden Konaka taksi ücreti', 'IST to Taksim in Ankara', 'İzmir’de Taksim’den Kadıköy’e',
    'Taxi from Taksim to Taksim', 'IST to Istanbul Airport', 'Taxi from Taksim to Kadıköy via SAW',
    'Taxi from Taksim to Kadıköy via Beşiktaş', 'Taxi from IST via Taksim to Kadıköy',
    'Taxi from IST to Taksim or Sultanahmet', 'Taxi from IST to Taksim or the hotel',
    'Taxi from IST to my hotel in Sultanahmet', 'Taxi from IST to Taksim Hilton',
    'Taxi from IST to Taksim and back', 'Taxi from IST from Taksim', 'Taxi to IST to Taksim',
    'Taksimden Kadıköyden taksi', 'IST to Sultanahmet by bus', 'Metro from IST to Taksim',
    '112 acil yardım IST to Taksim', 'Call 5551234567 for taxi from IST to Taksim',
    'Taxi from IST to Taksim, me@example.org', 'Taxi from Taksim to Kadıköy 15. Sokak',
  ])('does not guess an unsupported route in %s', question => {
    expect(safeTaxiTrip(question)).toBeNull()
  })
})
