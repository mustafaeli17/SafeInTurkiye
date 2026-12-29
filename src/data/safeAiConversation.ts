import type { SearchLanguage } from '../lib/searchLocales'

type Text = Record<SearchLanguage,string>

const greeting: Text = {
  en:'Hello! How can I help you explore Türkiye?',
  tr:'Merhaba! Türkiye gezinde sana nasıl yardımcı olabilirim?',
  de:'Hallo! Wie kann ich dir bei deiner Reise durch die Türkei helfen?',
  fr:'Bonjour ! Comment puis-je vous aider à découvrir la Turquie ?',
  es:'¡Hola! ¿Cómo puedo ayudarte a descubrir Turquía?',
  ar:'أهلًا! كيف يمكنني مساعدتك في استكشاف تركيا؟',
  ru:'Здравствуйте! Чем могу помочь вам в путешествии по Турции?',
  zh:'你好！想在土耳其探索什么？我能帮你做些什么？',
}
export function helloReply(text:string,lang:SearchLanguage) {
  const clean=text.toLowerCase().replace(/[\u064b-\u065f]/gu,'').replace(/[\p{P}\s]+/gu,' ').trim()
  if (/^(?:hello|hi|hey|good (?:morning|evening)|merhaba|selam|günaydın|hallo|guten tag|bonjour|salut|hola|buenos días|مرحبا|مرحباً|مرحبا بك|اهلا|أهلا|السلام عليكم|привет|здравствуйте|你好|您好)(?: there| safe ?ai)?$/u.test(clean)) return greeting[lang]
}
export const askArea:Text={
  en:'Where are you staying? Just the neighbourhood or city is enough.',
  tr:'Nerede kalıyorsun? Semt veya şehir adını yazman yeterli.',
  de:'Wo wohnst du gerade? Stadtteil oder Stadt genügt.',
  fr:'Où séjournez-vous ? Le quartier ou la ville suffit.',
  es:'¿Dónde te alojas? Con el barrio o la ciudad basta.',
  ar:'أين تقيم؟ يكفي ذكر الحي أو المدينة.',
  ru:'Где вы остановились? Достаточно района или города.',
  zh:'你住在哪一带？告诉我街区或城市名就好。',
}
export const hotelIntro:Text={
  en:'In Taksim, compare a stay right on the square with one by Gezi Park. Check the room rate and availability with the hotel.',
  tr:'Taksim’de meydanda veya Gezi Parkı tarafında kalabilirsin. Fiyatı ve boş oda durumunu otelden teyit et.',
  de:'Am Taksim kannst du direkt am Platz oder am Gezi-Park wohnen. Frag das Hotel nach Preisen und freien Zimmern.',
  fr:'À Taksim, comparez les hôtels sur la place et près du parc Gezi. Vérifiez le prix et les disponibilités auprès de l’hôtel.',
  es:'En Taksim puedes alojarte en la plaza o junto al parque Gezi. Confirma la tarifa y la disponibilidad con el hotel.',
  ar:'في تقسيم يمكنك المقارنة بين الإقامة في الساحة أو بجوار حديقة غيزي. تأكد من السعر وتوفر الغرف مع الفندق.',
  ru:'На Таксим можно остановиться на площади или рядом с парком Гези. Уточните цены и наличие мест в отеле.',
  zh:'在塔克西姆，可以比较广场边和盖齐公园旁的酒店。请向酒店确认房价和空房情况。',
}
export const reviewed:Text={
  en:'I couldn’t verify the AI reply. Here’s the travel guide’s advice instead.',
  tr:'Yapay zekâ yanıtını doğrulayamadım. Aşağıda rehberdeki bilgileri bulabilirsin.',
  de:'Die KI-Antwort ließ sich nicht überprüfen. Hier sind die Hinweise aus dem Reiseführer.',
  fr:'Je n’ai pas pu vérifier la réponse de l’IA. Voici les conseils du guide.',
  es:'No pude verificar la respuesta de la IA. Aquí tienes los consejos de la guía.',
  ar:'لم أتمكن من التحقق من إجابة الذكاء الاصطناعي. إليك إرشادات دليل السفر.',
  ru:'Не удалось проверить ответ ИИ. Вот рекомендации путеводителя.',
  zh:'无法核实 AI 的回答，以下是旅行指南中的建议。',
}
