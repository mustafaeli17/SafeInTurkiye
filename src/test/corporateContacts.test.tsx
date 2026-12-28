import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

const mailboxes = ['info', 'support', 'partnerships', 'marketing', 'social']
  .map(role => role + '@safeinturkiye.com')
const roles = {
  tr: ['Genel sorular', 'Destek', 'İş ortaklıkları', 'Pazarlama', 'Sosyal medya'],
  en: ['General enquiries', 'Support', 'Partnerships', 'Marketing', 'Social media'],
  de: ['Allgemeine Anfragen', 'Kundenservice', 'Partnerschaften', 'Marketing', 'Soziale Medien'],
  fr: ['Questions générales', 'Assistance', 'Partenariats', 'Marketing', 'Réseaux sociaux'],
  es: ['Consultas generales', 'Asistencia', 'Colaboraciones', 'Marketing', 'Redes sociales'],
  ar: ['استفسارات عامة', 'الدعم', 'الشراكات', 'التسويق', 'التواصل الاجتماعي'],
  ru: ['Общие вопросы', 'Поддержка', 'Партнёрство', 'Маркетинг', 'Социальные сети'],
  zh: ['一般咨询', '用户支持', '商务合作', '市场推广', '社交媒体'],
}
const recipients = (html: string) => Array.from(html.matchAll(/href="mailto:([^"]+)"/g), match => match[1])

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('keeps the former contact and topic selector when explicitly switched off', async () => {
  vi.stubEnv('VITE_CORPORATE_CONTACTS', 'false')
  const { default: SiteInformation } = await import('../components/SiteInformation')
  const page = renderToStaticMarkup(<SiteInformation page="contact" initialLanguage="tr"/>)
  expect(recipients(page)).toEqual(['elimust503@gmail.com'])
  expect(page).toContain('Teknik sorun')
  expect(page).not.toContain('@safeinturkiye.com')
})

it.each(Object.keys(roles))('keeps emergency access and all five mailboxes in static %s contact HTML', async lang => {
  const { SearchGuide } = await import('../components/SearchGuide')
  const html = renderToStaticMarkup(<SearchGuide path="/contact" lang={lang} standalone/>)
  expect(recipients(html)).toEqual(mailboxes)
  expect(html.match(/href="tel:112"/g)).toHaveLength(1)
  expect(html).not.toContain('@gmail.com')
})

it('defaults to all five corporate recipients when the flag is omitted', async () => {
  vi.stubEnv('VITE_CORPORATE_CONTACTS', undefined)
  const { default: SiteInformation } = await import('../components/SiteInformation')
  expect(recipients(renderToStaticMarkup(<SiteInformation page="contact"/>))).toEqual(mailboxes)
})

it.each(Object.entries(roles))('pairs each %s department with its own mailbox and keeps emergency access', async (lang, labels) => {
  vi.stubEnv('VITE_CORPORATE_CONTACTS', 'true')
  const { default: SiteInformation } = await import('../components/SiteInformation')
  const page = renderToStaticMarkup(<SiteInformation page="contact" initialLanguage={lang}/>)
  expect(recipients(page)).toEqual(mailboxes)
  expect(page).not.toContain('@gmail.com')
  expect(page.match(/href="tel:112"/g)).toHaveLength(1)
  expect(page).toContain('dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '"')
  const links = Array.from(page.matchAll(/<a [^>]*href="mailto:[^"]+"[^>]*>(.*?)<\/a>/gs), match => match[1])
  for (const [index, label] of labels.entries()) {
    expect(links[index]).toContain(label)
    expect(links[index]).toContain('<bdi dir="ltr">' + mailboxes[index] + '</bdi>')
  }
})

it('routes general information and reservation support separately without exposing the private receipt token', async () => {
  vi.stubEnv('VITE_CORPORATE_CONTACTS', 'true')
  const { default: SiteInformation } = await import('../components/SiteInformation')
  const { default: ReservationReceipt } = await import('../components/ReservationReceipt')
  for (const page of ['about', 'terms', 'privacy'] as const) {
    expect(recipients(renderToStaticMarkup(<SiteInformation page={page}/>))).toEqual(['info@safeinturkiye.com'])
  }
  const html = renderToStaticMarkup(<ReservationReceipt requestId="test-id" receiptToken="private-token"
    reference="SIT-2026-1234567" lang="tr" expires={Date.now() + 10000}/>)
  expect(recipients(html)).toEqual(['support@safeinturkiye.com?subject=SIT-2026-1234567'])
  expect(html).not.toContain('private-token')
})
