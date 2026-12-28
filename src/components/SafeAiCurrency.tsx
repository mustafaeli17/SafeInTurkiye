import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { guideCopy } from '../data/safeAiCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { mentionedSearchCity } from '../services/searchCities'
import {
  readCurrencyQuote, safeAiCurrencyQuery, type CurrencyQuery, type CurrencyQuote,
} from '../services/safeAiCurrency'

const copy: Record<SearchLanguage, [string, string, string, string, string, string]> = {
  tr: ['Referans kuru kontrol ediyorum…', 'Kur tarihi', 'İstanbul saatiyle kontrol', 'Yaklaşık tutardır. Banka veya döviz bürosunun kuru ve komisyonu farklı olabilir.', 'Kuru şu anda doğrulayamıyorum. Lütfen biraz sonra tekrar dene.', 'Son kur yedi günden eski. Güncel tutarı doğrulayamıyorum.'],
  en: ['Checking the reference rate…', 'Rate date', 'Checked in Istanbul time', 'This is an estimate. Banks and exchange offices may use different rates and charge fees.', 'I can’t verify the rate right now. Please try again later.', 'The latest rate is over seven days old. I can’t verify a current amount.'],
  de: ['Ich prüfe den Referenzkurs…', 'Kursdatum', 'Geprüft zur Ortszeit in Istanbul', 'Der Betrag ist ein Richtwert. Banken und Wechselstuben können andere Kurse und Gebühren berechnen.', 'Ich kann den Kurs gerade nicht prüfen. Versuch es später erneut.', 'Der letzte Kurs ist über sieben Tage alt. Ich kann den aktuellen Betrag nicht bestätigen.'],
  fr: ['Je vérifie le taux de référence…', 'Date du taux', 'Vérifié à l’heure d’Istanbul', 'Ce montant est indicatif. Les taux et les frais des banques et bureaux de change peuvent varier.', 'Je ne peux pas vérifier le taux pour le moment. Réessayez plus tard.', 'Le dernier taux date de plus de sept jours. Je ne peux pas confirmer le montant actuel.'],
  es: ['Estoy consultando el tipo de referencia…', 'Fecha del tipo de cambio', 'Consulta en hora de Estambul', 'Es un importe aproximado. Los bancos y las casas de cambio pueden aplicar otros tipos y comisiones.', 'Ahora no puedo verificar el tipo de cambio. Vuelve a intentarlo más tarde.', 'El último tipo de cambio tiene más de siete días. No puedo confirmar el importe actual.'],
  ar: ['أتحقّق من سعر الصرف المرجعي…', 'تاريخ سعر الصرف', 'وقت التحقّق بتوقيت إسطنبول', 'المبلغ تقريبي. قد تختلف أسعار الصرف والعمولات لدى البنوك ومكاتب الصرافة.', 'لا أستطيع التحقّق من سعر الصرف الآن. حاول مرة أخرى لاحقًا.', 'مرّ أكثر من سبعة أيام على آخر سعر صرف متاح. لا أستطيع تأكيد المبلغ الحالي.'],
  ru: ['Проверяю справочный курс…', 'Дата курса', 'Время проверки по Стамбулу', 'Сумма ориентировочная. Банки и обменные пункты могут применять другие курсы и взимать комиссию.', 'Сейчас не удаётся проверить курс. Попробуйте позже.', 'Последнему курсу больше семи дней. Не могу подтвердить текущую сумму.'],
  zh: ['正在查询参考汇率…', '汇率日期', '查询时间（伊斯坦布尔当地时间）', '金额仅供参考。银行和兑换点的实际汇率及手续费可能不同。', '暂时无法核实汇率，请稍后再试。', '最新汇率已超过七天，暂时无法核实当前金额。'],
}

type Props = { lang: SearchLanguage; query: CurrencyQuery }
type Status = CurrencyQuote | 'loading' | 'unavailable'

export function CurrencyAnswer({ lang, query, quote, city }: Props & { quote: Status; city?: string }) {
  const [loading, dateLabel, checkedLabel, note, unavailable, stale] = copy[lang]
  const tool = sectionPath('currency') + (city ? '?city=' + encodeURIComponent(city) : '')
  const amount = query.amount.toLocaleString(lang, { maximumFractionDigits: 2 })
  const target = query.to === 'TRY' ? 'TL' : query.to
  const value = typeof quote === 'object' ? quote.converted : null
  const result = value?.toLocaleString(lang, {
    minimumFractionDigits: 2, maximumFractionDigits: value < 0.01 ? 8 : 2,
  })

  return <article className="safe-ai-answer sai-direct" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    {result ? <>
      <p><output dir="ltr"><strong>{amount} {query.from} ≈ {result} {target}</strong></output></p>
      <p>{note}</p>
    </> : <p role="status">
      <bdi dir="ltr">{query.amount} {query.from} → {target}</bdi>{' '}
      {quote === 'loading' ? loading : quote === 'unavailable' ? unavailable : stale}
    </p>}
    {typeof quote === 'object' && <div className="sai-trial-note">
      {dateLabel}{' '}<time dateTime={quote.date}>
        {new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(quote.date + 'T00:00:00Z'))}
      </time>
      <br/>{checkedLabel}{' '}<time dateTime={quote.checkedAt.toISOString()}>
        {new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(quote.checkedAt)}
      </time>
    </div>}
    <div className="safe-ai-actions">
      <a href={localizePath(tool, lang)}>{guideCopy[lang].tools.currency} <ArrowUpRight size={16} aria-hidden="true"/></a>
      {typeof quote === 'object' && <a href={quote.sourceUrl} target="_blank" rel="noopener noreferrer">
        <bdi dir="ltr">{quote.source}</bdi> <ArrowUpRight size={16} aria-hidden="true"/>
      </a>}
    </div>
  </article>
}

function LiveConversion({ lang, query, city }: Props & { city?: string }) {
  const [quote, setQuote] = useState<Status>('loading')
  const { amount, from, to } = query
  useEffect(() => {
    const request = new AbortController()
    void readCurrencyQuote({ amount, from, to }, request.signal)
      .then(result => { if (!request.signal.aborted) setQuote(result) })
      .catch(() => { if (!request.signal.aborted) setQuote('unavailable') })
    return () => request.abort()
  }, [amount, from, to])
  return <CurrencyAnswer lang={lang} query={query} quote={quote} city={city}/>
}

export function SafeAiCurrency({ question, lang }: { question: string; lang: SearchLanguage }) {
  const query = safeAiCurrencyQuery(question)
  if (!query) return null
  return <LiveConversion key={[query.amount, query.from, query.to].join('-')}
    query={query} lang={lang} city={mentionedSearchCity(question)}/>
}
