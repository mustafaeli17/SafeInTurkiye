import SearchAlternatives from './SearchAlternatives';
import {matchesGuide} from '../services/homeSearch';
import { useEffect, useState } from 'react';
import { getGuideRows } from '../data/travelFaqRows';

const ui: Record<string, string[]> = {
  es: ['Información práctica sobre transporte, dinero, ubicación y reservas.', 'Buscar preguntas…', 'Información oficial', 'No hay preguntas que coincidan con tu búsqueda.'],
  tr: ['Ulaşım, para, konum ve rezervasyon hakkında pratik rehber.', 'Sorularda ara…', 'Resmî bilgi', 'Bu arama için soru bulunamadı.'],
  en: ['Practical guidance on transport, money, location and bookings.', 'Search questions…', 'Official information', 'No questions match your search.'],
  zh: ['交通、换汇、定位和预订实用指南。', '搜索问题…', '官方信息', '未找到匹配的问题。'],
  ar: ['دليل عملي للمواصلات والصرف والموقع والحجز.', 'ابحث في الأسئلة…', 'المعلومات الرسمية', 'لا توجد أسئلة تطابق البحث.'],
  de: ['Praktische Hinweise zu Verkehr, Geld, Standort und Buchungen.', 'Fragen durchsuchen…', 'Offizielle Informationen', 'Keine passende Frage gefunden.'],
  fr: ['Conseils pratiques sur les transports, l’argent, la localisation et les réservations.', 'Rechercher une question…', 'Informations officielles', 'Aucune question correspondante.'],
  ru: ['Практические советы о транспорте, деньгах, геолокации и бронировании.', 'Поиск по вопросам…', 'Официальная информация', 'Подходящих вопросов нет.'],
};
export function TransportCardGuide({ city, lang }: { city: string; lang: string }) {
  const index = ({ 'İstanbul': 0, Ankara: 1, 'İzmir': 2, Antalya: 3 } as Record<string, number>)[city];
  if (index === undefined) return null;
  const row = getGuideRows(lang)[index];
  return <section className="bg-white p-5 rounded-2xl border border-sky-100 space-y-3"><h2 className="font-bold">{row[lang === 'tr' ? 0 : 1]}</h2><p className="text-sm text-slate-600">{row[lang === 'tr' ? 2 : 3]}</p><a className="text-sky-700 underline text-sm" href={row[4]} target="_blank" rel="noreferrer">{(ui[lang] ?? ui.en)[2]}</a></section>;
}

export default function TravelFaq({ lang, initialQuery = '' }: { lang: string; initialQuery?: string; }) {
  const [query, setQuery] = useState(initialQuery);
  useEffect(()=>setQuery(initialQuery),[initialQuery]);
  const [topic, setTopic] = useState(-1);
  const topicLabels = ({ es: ['Transporte', 'Dinero', 'Cerca de mí', 'Reservas', 'Actividades'], en: ['Transport', 'Money', 'Near me', 'Bookings', 'Activities'], tr: ['Ulaşım', 'Para', 'Yakınımda', 'Rezervasyon', 'Aktiviteler'], de: ['Verkehr', 'Geld', 'In der Nähe', 'Buchungen', 'Aktivitäten'], fr: ['Transports', 'Argent', 'À proximité', 'Réservations', 'Activités'], ar: ['المواصلات', 'المال', 'بالقرب مني', 'الحجوزات', 'الأنشطة'], ru: ['Транспорт', 'Деньги', 'Рядом', 'Бронирования', 'Развлечения'], zh: ['交通', '换汇', '附近', '预订', '活动'] } as Record<string, string[]>)[lang] ?? ['Transport', 'Money', 'Near me', 'Bookings', 'Activities'];
  const topicRows = [[0,1,2,3,4,5,19], [6,16], [7,10,14,15,18], [8,9,13,17], [11,12,18]];
  const tr = lang === 'tr';
  const labels = ui[lang] ?? ui.en;
  const title = ({ es: 'Preguntas frecuentes', tr: 'Sık sorulan sorular', en: 'Frequently asked questions', de: 'Häufige Fragen', fr: 'Questions fréquentes', ar: 'الأسئلة الشائعة', zh: '常见问题', ru: 'Частые вопросы' } as Record<string,string>)[lang] ?? 'Frequently asked questions';
  const items = getGuideRows(lang).filter((row, index) => index !== 9 && (topic === -1 || topicRows[topic].includes(index)) && matchesGuide(row.slice(0,4).join(' '),query));
  return <main dir={lang === 'ar' ? 'rtl' : 'ltr'} className="reference-page reference-guides max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-4 pb-24">
    <h1 className="text-3xl font-extrabold">{title}</h1>
    <p className="text-sm text-slate-600">{labels[0]}</p>
    <input value={query} onChange={e => setQuery(e.target.value)} placeholder={labels[1]} aria-label={title} className="w-full p-3 bg-white border border-sky-100 rounded-xl" />
    <div className="reference-guide-topics">{topicLabels.map((label,index) => <button key={label} aria-pressed={topic === index} onClick={() => setTopic(topic === index ? -1 : index)}><span aria-hidden="true">{['🚇','💵','📍','🛏️','🎟️'][index]}</span>{label}</button>)}</div>
    {items.map(row => <details key={row[0]} className="rounded-2xl bg-white border border-sky-100 p-4"><summary className="font-bold cursor-pointer">{row[tr ? 0 : 1]}</summary><p className="text-sm text-slate-600 mt-3 leading-relaxed">{row[tr ? 2 : 3]}</p>{row[4] && <a href={row[4]} target="_blank" rel="noreferrer" className="inline-block mt-3 text-sky-700 underline text-sm">{labels[2]}</a>}</details>)}
    {!items.length && <><p>{labels[3]}</p><SearchAlternatives lang={lang}/></>}
  </main>;
}
