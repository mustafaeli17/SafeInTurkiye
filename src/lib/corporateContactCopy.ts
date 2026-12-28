import type { SearchLanguage } from './searchLocales'
import type { corporateMailboxes } from './siteOperator'

export type ContactRole = keyof NonNullable<typeof corporateMailboxes>
type ContactCopy = Record<ContactRole, [label: string, purpose: string]>
export const corporateContactCopy: Record<SearchLanguage, ContactCopy> = {
  tr: {
    info: ['Genel sorular', 'SafeInTürkiye hakkında sorularınız ve önerileriniz.'],
    support: ['Destek', 'Teknik sorunlar, hatalı yer bilgileri ve mevcut rezervasyon talepleri.'],
    partnerships: ['İş ortaklıkları', 'İşletme başvuruları ve ortak proje önerileri.'],
    marketing: ['Pazarlama', 'Reklam, sponsorluk ve kampanya teklifleri.'],
    social: ['Sosyal medya', 'İçerik önerileri ve sosyal medya iş birlikleri.'],
  },
  en: {
    info: ['General enquiries', 'Questions and suggestions about SafeInTürkiye.'],
    support: ['Support', 'Technical issues, incorrect place details and existing reservation requests.'],
    partnerships: ['Partnerships', 'Business listings and proposals for joint projects.'],
    marketing: ['Marketing', 'Advertising, sponsorships and campaign proposals.'],
    social: ['Social media', 'Content ideas and collaborations with creators.'],
  },
  de: {
    info: ['Allgemeine Anfragen', 'Fragen und Anregungen zu SafeInTürkiye.'],
    support: ['Kundenservice', 'Technische Probleme, falsche Ortsangaben und bestehende Reservierungsanfragen.'],
    partnerships: ['Partnerschaften', 'Unternehmenseinträge und gemeinsame Projekte.'],
    marketing: ['Marketing', 'Werbung, Sponsoring und Kampagnenvorschläge.'],
    social: ['Soziale Medien', 'Ideen für Beiträge und Kooperationen mit Kreativen.'],
  },
  fr: {
    info: ['Questions générales', 'Questions et suggestions concernant SafeInTürkiye.'],
    support: ['Assistance', 'Problèmes techniques, erreurs sur un lieu et suivi des demandes de réservation.'],
    partnerships: ['Partenariats', 'Référencement d’établissements et projets communs.'],
    marketing: ['Marketing', 'Publicité, parrainage et propositions de campagnes.'],
    social: ['Réseaux sociaux', 'Idées de publications et collaborations avec des créateurs.'],
  },
  es: {
    info: ['Consultas generales', 'Preguntas y sugerencias sobre SafeInTürkiye.'],
    support: ['Asistencia', 'Problemas técnicos, datos incorrectos de lugares y seguimiento de solicitudes de reserva.'],
    partnerships: ['Colaboraciones', 'Registro de establecimientos y propuestas de proyectos conjuntos.'],
    marketing: ['Marketing', 'Publicidad, patrocinios y propuestas de campañas.'],
    social: ['Redes sociales', 'Ideas de contenido y colaboraciones con creadores.'],
  },
  ar: {
    info: ['استفسارات عامة', 'أسئلة واقتراحات حول موقع SafeInTürkiye.'],
    support: ['الدعم', 'المشكلات التقنية وتصحيح معلومات الأماكن ومتابعة طلبات الحجز السابقة.'],
    partnerships: ['الشراكات', 'إدراج الأنشطة التجارية واقتراح مشاريع مشتركة.'],
    marketing: ['التسويق', 'الإعلانات والرعاية ومقترحات الحملات التسويقية.'],
    social: ['التواصل الاجتماعي', 'أفكار للمحتوى والتعاون مع صنّاع المحتوى.'],
  },
  ru: {
    info: ['Общие вопросы', 'Вопросы и предложения по работе SafeInTürkiye.'],
    support: ['Поддержка', 'Технические проблемы, ошибки в описаниях мест и ранее отправленные заявки на бронирование.'],
    partnerships: ['Партнёрство', 'Размещение информации о компании и совместные проекты.'],
    marketing: ['Маркетинг', 'Реклама, спонсорство и предложения по проведению кампаний.'],
    social: ['Социальные сети', 'Идеи для публикаций и сотрудничество с авторами.'],
  },
  zh: {
    info: ['一般咨询', '有关 SafeInTürkiye 的问题和建议。'],
    support: ['用户支持', '技术问题、地点信息纠错和已提交的预订申请查询。'],
    partnerships: ['商务合作', '商家入驻与合作项目提案。'],
    marketing: ['市场推广', '广告投放、赞助和营销活动提案。'],
    social: ['社交媒体', '内容创意与创作者合作。'],
  },
}
