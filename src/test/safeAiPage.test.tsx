import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import SafeAiPage, { Answer } from '../components/SafeAiPage'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { searchLanguages } from '../lib/searchLocales'
import { pageQuestion, closestGuideCity, suggestions, ferrySchedule, needsCity } from '../services/safeAiPage'
import { getGuideRows } from '../data/travelFaqRows'

describe('integrated local guide', () => {
  it.each(searchLanguages)('renders the entry page and resolves each suggestion when typed in %s', lang => {
    const labels = safeAiPageCopy[lang]
    const html = renderToStaticMarkup(<SafeAiPage lang={lang}/>)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html.match(/<main/g)).toHaveLength(1)
    expect(html).not.toContain('<details')
    expect(html).not.toContain('sai-new')
    expect(html).not.toContain('sai-place')
    expect(html).not.toContain('<header')
    expect(html).not.toContain('safe-ai-panel')
    expect(suggestions).toHaveLength(10)
    expect(html).toContain(labels.placeholder)
    expect(html).toContain('maxLength="300"')
    expect(html).toContain('dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '"')
    for (const topic of suggestions) {
      expect(html).toContain(renderToStaticMarkup(<span>{labels[topic]}</span>))
      const turn = pageQuestion(labels[topic], 'izmir')
      expect(turn.topic).toBe(topic === 'urgent' ? 'emergency' : topic)
      const answer = renderToStaticMarkup(<Answer lang={lang} turn={turn}/>)
      const routes = {taxi:'/taxi', transit:'/transport', exchange:'/exchange?tab=bureaux', pharmacy:'/near-me?category=pharmacy',
        visit:'/activities', dining:'/restaurants', stay:'/hotels', tours:'/tours', discover:'/cities/izmir', urgent:'/safety'}
      expect(answer).toContain('href="' + (lang === 'en' ? '' : '/' + lang) + routes[topic])
      if (topic === 'urgent') expect(answer).toContain('href="tel:112"')
      else if (topic !== 'discover') expect(answer).toContain('city=izmir')
    }
    expect(pageQuestion(labels.example, 'izmir')).toMatchObject({ topic: 'ferry', city: 'istanbul' })
    expect(new URL(ferrySchedule(lang)).hostname).toBe('sehirhatlari.istanbul')
  })
  it.each(searchLanguages)('resolves all 19 previous guide questions without showing the old FAQ in %s', lang => {
    const rows = getGuideRows(lang).filter((_, i) => i !== 9)
    expect(rows).toHaveLength(19)
    for (const row of rows) {
      const question = row[lang === 'tr' ? 0 : 1]
      const reply = pageQuestion(question)
      const answer = renderToStaticMarkup(<Answer lang={lang} turn={reply}/>)
      expect(answer, question).toContain(renderToStaticMarkup(<p>{row[lang === 'tr' ? 2 : 3]}</p>))
    }
  })
  it.each(searchLanguages)('asks for a missing city only on place-specific questions in %s', lang => {
    for (const key of suggestions) {
      const first = pageQuestion(safeAiPageCopy[lang][key])
      expect(needsCity(first)).toBe(key !== 'urgent')
      if (key !== 'urgent') {
        expect(pageQuestion('İzmir', '', first)).toEqual({...first, city:'izmir'})
        expect(pageQuestion('112', '', first).topic).toBe('emergency')
        expect(pageQuestion('test@example.org', '', first).text).toBe('')
      }
    }
  })
  it('answers without an implicit Istanbul default and prioritizes a new explicit question', () => {
    expect(pageQuestion('Bursa müzeleri')).toMatchObject({topic:'visit',city:'bursa'})
    expect(pageQuestion('Antalya turları','ankara')).toMatchObject({topic:'tours',city:'antalya'})
    expect(pageQuestion('İzmir otel','bursa')).toMatchObject({topic:'stay',city:'izmir'})
    expect(pageQuestion('Where to eat in Ankara?')).toMatchObject({topic:'dining',city:'ankara'})
    expect(needsCity(pageQuestion('Taksi ne kadar tutar?'))).toBe(true)
    expect(needsCity(pageQuestion('Kartımı kaybettim'))).toBe(false)
  })
  it('only offers the specific ferry for the matching direction, not for other needs on this route', () => {
    expect(pageQuestion('Eminonunden Kadikoye nasil giderim', 'istanbul').topic).toBe('ferry')
    expect(pageQuestion('Kadıköy’den Eminönü’ne nasıl giderim?', 'istanbul').topic).not.toBe('ferry')
    expect(pageQuestion('Eminönü Kadıköy taksi ne kadar?', 'istanbul').topic).toBe('taxi')
    expect(pageQuestion('Eminönü Kadıköy metro', 'istanbul').topic).toBe('transit')
    expect(pageQuestion('Eminönü Kadıköy 112', 'istanbul').topic).toBe('emergency')
  })
  it('uses the selected city unless a question explicitly mentions another city', () => {
    expect(pageQuestion('Taksi ne kadar tutar?', 'izmir').city).toBe('izmir')
    expect(pageQuestion('Antalya taksi ücreti', 'izmir').city).toBe('antalya')
    expect(pageQuestion('İstanbulkart nasıl alabilirim?', 'izmir').city).toBe('istanbul')
  })
  it('does not echo private details, including emergency questions', () => {
    expect(pageQuestion('Taksi test@example.org', 'istanbul')).toMatchObject({topic: 'private', text:''})
    expect(pageQuestion('112 test@example.org', 'istanbul')).toMatchObject({topic:'emergency', text:''})
    expect(pageQuestion('zzzz', 'istanbul').topic).toBe('unknown')
  })
  it('never classifies distant or impossible coordinates as a local destination', () => {
    expect(closestGuideCity(38.42, 27.1)).toBe('izmir')
    expect(closestGuideCity(0,0)).toBeUndefined()
    expect(closestGuideCity(NaN,27.1)).toBeUndefined()
  })
})
