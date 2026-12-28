/// <reference types="vite/client" />
// Name explicitly approved for public display by the site owner.
// Do not substitute a proposed brand for a registered legal entity.
export const siteOperatorName='Mustafa Kaan Eli';
// The previous contact is only used for an explicit rollback.
export const corporateContactsEnabled = import.meta.env.VITE_CORPORATE_CONTACTS !== 'false';
const currentEmail = corporateContactsEnabled ? '' : 'elimust503@gmail.com';
export const corporateMailboxes = corporateContactsEnabled ? {
  info: 'info@safeinturkiye.com',
  support: 'support@safeinturkiye.com',
  partnerships: 'partnerships@safeinturkiye.com',
  marketing: 'marketing@safeinturkiye.com',
  social: 'social@safeinturkiye.com',
} as const : null;
export const generalEmail = corporateMailboxes?.info ?? currentEmail;
export const supportEmail = corporateMailboxes?.support ?? currentEmail;
export const operatorLabel:Record<string,string>={en:'Site operated by',tr:'Siteyi yöneten kişi',de:'Verantwortlich für die Website',fr:'Responsable du site',es:'Responsable del sitio',ar:'المسؤول عن الموقع',ru:'Сайт управляется',zh:'网站运营者'};
export const operatorContact:Record<string,string>={
 en:'Restaurant reservation requests remain closed. No support hours or response time are guaranteed. For emergencies in Türkiye call 112; this website is not an emergency service.',
 tr:'Restoran rezervasyon talepleri kapalıdır. Destek saatleri veya yanıt süresi garantisi verilmez. Türkiye’de acil durumlarda 112’yi arayın; bu site acil yardım hizmeti değildir.',
 de:'Restaurantanfragen bleiben geschlossen. Supportzeiten und Antwortzeiten werden nicht garantiert. Bei Notfällen in Türkiye wählen Sie 112; diese Website ist kein Notdienst.',
 fr:'Les demandes de réservation au restaurant restent fermées. Aucun horaire ni délai de réponse n’est garanti. En cas d’urgence en Türkiye, appelez le 112 ; ce site n’est pas un service d’urgence.',
 es:'Las solicitudes de reserva en restaurantes siguen cerradas. No se garantizan horarios ni plazos de respuesta. Para emergencias en Türkiye llama al 112; este sitio no es un servicio de emergencia.',
 ar:'لا تزال طلبات حجز المطاعم مغلقة. لا نضمن ساعات دعم أو مدة استجابة. للطوارئ في تركيا اتصل بالرقم 112؛ هذا الموقع ليس خدمة طوارئ.',
 ru:'Заявки на бронирование ресторанов закрыты. Часы поддержки и сроки ответа не гарантируются. В экстренной ситуации в Турции звоните 112; сайт не является экстренной службой.',
 zh:'餐厅预订申请仍然关闭。目前不承诺支持服务时间或回复时限。在土耳其遇紧急情况请拨打112；本网站不是紧急救援服务。',
};
