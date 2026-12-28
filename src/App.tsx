import TaxiHero from './components/TaxiHero';
import CityHighlightPhoto from './components/CityHighlightPhoto';
import './components/CityGuidePage.css';
import {cityGuideDesignCopy} from './lib/cityGuideDesignCopy';
import NearMeHero from './components/NearMeHero';
import {headerLabels,navigationUi} from './lib/navigationUi';
import {citiesDetailedData} from './data/originalCityDetails';
import {localizePath,parseLocalePath} from './lib/searchLocales';
import {searchPage,searchPageSchema} from './lib/searchPages';
import {SearchGuide} from './components/SearchGuide';
import {updateSearchHead} from './lib/seo';
import AccessibleDialog from './components/AccessibleDialog';
import {accessRecoveryCopy,authCopy} from './lib/authCopy';
import {
Bot,
Building2,
ArrowRight,
BusFront,
Compass,
CalendarDays,
ChevronDown,
Hotel,
Loader2,
Lock,
MapPin,
Menu,
Navigation2,
PhoneCall,
Shield,
ShieldCheck,
Ticket,
Utensils,
X
} from 'lucide-react';
import { lazy,Suspense,useCallback,useEffect,useRef,useState } from 'react';
const siteLogo='/brand-logo.webp';
import CityArtwork from './components/CityArtwork';
import HomeButton from './components/HomeButton';
import type {ComponentProps} from 'react';
const NearbyPlacesComponent=lazy(()=>import('./components/NearbyPlaces'));
function NearbyPlaces(props:ComponentProps<typeof NearbyPlacesComponent>){return <Suspense fallback={<PageLoading lang={props.lang}/>}><NearbyPlacesComponent {...props}/></Suspense>;}
import PageLoading from './components/PageLoading';
const SafeRouteMap=lazy(()=>import('./components/TaxiRouteMap'));
const CityWalkGuide=lazy(()=>import('./components/CityWalkGuide'));
import PhotoCredits from './components/PhotoCredits';
import SponsoredBusinesses from './components/SponsoredBusinesses';
import TravelHome from './components/TravelHome';
import { WeatherCard } from './components/WeatherCard';
import citiesEs from './data/citiesEs.json';
import citiesTr from './data/citiesTr.json';
import citiesZh from './data/citiesZh.json';
import cityGuides from './data/cityGuides.json';
import gaziantepCopy from './data/gaziantepCopy.json';
import { useSupabaseAuth } from './hooks/useSupabaseAuth';
import { useSafeAiPilotAccess, usePilotHomeQuestion } from './hooks/useSafeAiPilotAccess';
import { pilotBuild } from './services/safeAiPilot';
import { navigateTo,updateLocationQuery,useBrowserLocation } from './lib/browserNavigation';
import { cityDisplayName,cityLocale } from './lib/cityLocale';
import { findCityGuide,openCityGuide } from './lib/cityNavigation';
import { cityTransportText } from './lib/cityTransportCopy';
import { destinationRegion,destinationSlug,discoveryCity } from './lib/discoveryNavigation';
import { saveLanguagePreference } from './lib/languagePreference';
import { cityPath,publicCities } from './lib/publicRoutes';
import { regionalDescription } from './lib/regionalDescription';
import { pilotGuidePath,sectionFromPath,sectionPath,transferIntent,type Section } from './lib/sectionNavigation';
import {changedTaxiVenue,readVenueDestination} from './lib/venueDestination';
import {mentionedSearchCity} from './services/searchCities';
import {homeSearchDestination,wantsNearby} from './services/homeSearch';
import {cityHighlightHref,highlightDescription} from './lib/cityHighlights';
import { siteInformation } from './lib/siteInformation';
import { supabaseConfigured } from './lib/supabaseConfig';
import { loadTaxiTrip, type TaxiQuote } from './services/taxiTrip';
import { taxiExamples } from './services/safeTaxiPlaces';
import { FareAssumptions, MeterInfo, TaxiConversion } from './components/TaxiQuote';
import { fareText, intercityText, routeSpan } from './lib/taxiQuoteFormat';
import { setTransitHandoff } from './lib/transitHandoff';
import { addressSearchText } from './lib/addressSearchCopy';
import { trackProduct } from './lib/productMetrics';
import { taxiCityFromAddress,taxiReferenceCity,taxiUnavailableText } from './lib/taxiCity';
import { taxiCompareTransit,taxiMinimumCopy,taxiBudgetCopy,taxiDetailsCopy,taxiEstimateCopy,taxiIntroCopy } from './lib/taxiCopy';
import { taxiErrorText,type TaxiErrorKey } from './lib/taxiErrors';
import {taxiCalculationMapNotice,taxiRouteNotice} from './lib/taxiRouteNotice';
import {taxiMapKey} from './lib/mapEnvironment';
import SearchContext from './components/SearchContext';
import TransitAddressInput from './components/TransitAddressInput';
import { toursLabel } from './lib/viatorCopy';
import { directoryText } from './lib/visitorDirectory';
const CurrencyRates = lazy(()=>import('./components/CurrencyRates'));
const SafetyTips = lazy(()=>import('./components/SafetyTips'));
const EmergencyCardLink = lazy(()=>import('./components/SafetyTips').then(module=>({default:module.EmergencyCardLink})));
const TransitPlanner = lazy(()=>import('./components/TransitPlanner'));
const ViatorTours = lazy(()=>import('./components/ViatorTours'));
const TravelFaq = lazy(()=>import('./components/TravelFaq'));
const localGuide = import.meta.env.DEV && import.meta.env.MODE === 'safe-ai';
// Keep this condition next to the dynamic import. Resolving an imported flag
// after chunk discovery can leave the private page in ordinary build output.
const SafeAiScreen = (import.meta.env.DEV && import.meta.env.MODE === 'safe-ai') ||
  (import.meta.env.VITE_SAFE_AI_PILOT === 'true' && import.meta.env.MODE !== 'safe-ai')
  ? lazy(() => import('./components/SafeAiPage')) : null;
const guideMark = localGuide || pilotBuild
  ? new URL('./assets/safe-ai/Safe-AI-Marti.svg', import.meta.url).href : '';
const TransportCardGuide = lazy(()=>import('./components/TravelFaq').then(module=>({default:module.TransportCardGuide})));
const ContentAdmin = lazy(()=>import('./components/ContentAdmin'));

// ============================================================================
// 1. TİP TANIMLARI & 6 DİLLİ SÖZLÜK SİSTEMİ
// ============================================================================
type SupportedLang = 'en' | 'tr' | 'de' | 'fr' | 'ar' | 'ru' | 'zh' | 'es';

interface Coordinates {
  lat: number;
  lng: number;
}

interface RouteGeometryPoint {
  lat: number;
  lng: number;
}



// Tam Çalışan Çeviri Sözlüğü
const dict: Record<SupportedLang, Record<string, string>> = {
  es: {heroTitle:'Explora Türkiye con confianza',heroSub:'Información local práctica para viajar por Türkiye.',searchPlaceholder:'¿Qué necesitas? Taxi, metro, farmacia…',popCities:'Ciudades populares',popCitiesSub:'Descubre los destinos de Türkiye',viewAll:'Ver todo',aiHelpTitle:'¿Necesitas ayuda?',aiHelpSub:'Consulta nuestras guías y preguntas frecuentes.',startChat:'Ver preguntas',explore:'Explorar',assistant:'Preguntas frecuentes',taxi:'Tarifa de taxi',transit:'Transporte',currency:'Cambio de divisas',cityWeather:'Ciudades y tiempo',hotels:'Hoteles',dining:'Restaurantes',activities:'Actividades',nearMe:'Cerca de mí',emergency:'112 Emergencias'},
  en: {
    heroTitle: 'Explore Türkiye with confidence',
    heroSub: 'Taxi estimates, station guides, dated reference rates, and practical city information.',
    searchPlaceholder: 'What do you need help with? (e.g. Taksim taxi, M11 Metro, pharmacy)',
    popCities: 'Popular Cities',
    popCitiesSub: "Explore Türkiye's most visited destinations",
    viewAll: 'View all',
    aiHelpTitle: 'Need instant help?',
    aiHelpSub: 'Chat with our AI Travel Assistant for verified rates and transit guides.',
    startChat: 'Start Chat',
    explore: 'Explore',
    assistant: 'AI Assistant',
    taxi: 'Taxi Fare',
    transit: 'Transit Navigator',
    currency: 'Exchange',
    cityWeather: 'Cities & Weather',
    hotels: 'Hotels',
    dining: 'Dining',
    activities: 'Activities',
    nearMe: 'Near Me',
    emergency: '112 SOS'
  },
  tr: {
    heroTitle: 'Türkiye’yi güvenle keşfedin',
    heroSub: 'Gerçek zamanlı UKOME taksi tarifeleri, toplu taşıma rotaları, döviz kurları ve acil yardım.',
    searchPlaceholder: 'Neye ihtiyacınız var? (örn. Taksim taksi, M2 Metro, eczane)',
    popCities: 'Popüler Şehirler',
    popCitiesSub: 'Türkiye’nin en çok ziyaret edilen destinasyonları',
    viewAll: 'Tümünü gör',
    aiHelpTitle: 'Anında yardıma mı ihtiyacınız var?',
    aiHelpSub: 'Onaylı fiyatlar ve ulaşım rotaları için Yapay Zeka Asistanımızla görüşün.',
    startChat: 'Sohbeti Başlat',
    explore: 'Keşfet',
    assistant: 'Yapay Zeka Asistan',
    taxi: 'Taksi Ücreti',
    transit: 'Toplu Taşıma',
    currency: 'Döviz (Exchange)',
    cityWeather: 'Şehirler & Hava',
    hotels: 'Oteller',
    dining: 'Yeme & İçme',
    activities: 'Aktiviteler',
    nearMe: 'Yakınımda',
    emergency: '112 Acil'
  },
  de: {
    heroTitle: 'Reisen Sie mit Vertrauen durch die Türkei',
    heroSub: 'Offizielle UKOME-Taxitarife, ÖPNV-Strecken, Wechselkurse und 24/7 Notfallhilfe.',
    searchPlaceholder: 'Wobei benötigen Sie Hilfe? (z.B. Taxi, Metro, Apotheke)',
    popCities: 'Beliebte Städte',
    popCitiesSub: 'Entdecken Sie die meistbesuchten Reiseziele',
    viewAll: 'Alle ansehen',
    aiHelpTitle: 'Brauchen Sie Hilfe?',
    aiHelpSub: 'Chatten Sie mit unserem KI-Assistenten für verifizierte Tarife.',
    startChat: 'Chat starten',
    explore: 'Entdecken',
    assistant: 'KI-Assistent',
    taxi: 'Taxipreis',
    transit: 'ÖPNV Navigator',
    currency: 'Wechselkurs',
    cityWeather: 'Städte & Wetter',
    hotels: 'Hotels',
    dining: 'Restaurants',
    activities: 'Aktivitäten',
    nearMe: 'In der Nähe',
    emergency: '112 Notruf'
  },
  fr: {
    heroTitle: 'Explorez la Turquie en toute confiance',
    heroSub: 'Tarifs officiels UKOME, transports publics, cours de change et assistance 24/7.',
    searchPlaceholder: 'De quoi avez-vous besoin ? (ex: taxi, métro, pharmacie)',
    popCities: 'Villes Populaires',
    popCitiesSub: 'Découvrez les destinations les plus visitées',
    viewAll: 'Voir tout',
    aiHelpTitle: 'Besoin d’aide ?',
    aiHelpSub: 'Discutez avec notre assistant IA pour des conseils fiables.',
    startChat: 'Démarrer le chat',
    explore: 'Explorer',
    assistant: 'Assistant IA',
    taxi: 'Tarif Taxi',
    transit: 'Navig. Transport',
    currency: 'Change',
    cityWeather: 'Villes & Météo',
    hotels: 'Hôtels',
    dining: 'Gastronomie',
    activities: 'Activités',
    nearMe: 'À Proximité',
    emergency: '112 Urgences'
  },
  ar: {
    heroTitle: 'استكشف تركيا بكل ثقة وأمان',
    heroSub: 'أسعار التاكسي الرسمية، خطوط المواصلات العامة، وأسعار الصرف الحية.',
    searchPlaceholder: 'بماذا تحتاج للمساعدة؟ (مثل: تاكسي، مترو، صيدلية)',
    popCities: 'المدن الشهيرة',
    popCitiesSub: 'استكشف الوجهات الأكثر زيارة في تركيا',
    viewAll: 'عرض الكل',
    aiHelpTitle: 'هل تحتاج مساعدة فورية؟',
    aiHelpSub: 'تحدث مع مساعد السفر الذكي للتعرف على الطرق والأسعار.',
    startChat: 'ابدأ المحادثة',
    explore: 'استكشاف',
    assistant: 'المساعد الذكي',
    taxi: 'أجرة التاكسي',
    transit: 'المواصلات',
    currency: 'الصرافة',
    cityWeather: 'المدن والطقس',
    hotels: 'الفنادق',
    dining: 'المطاعم',
    activities: 'الأنشطة',
    nearMe: 'بالقرب مني',
    emergency: '112 طوارئ'
  },
  ru: {
    heroTitle: 'Путешествуйте по Турции уверенно',
    heroSub: 'Официальные тарифы на такси UKOME, маршруты транспорта и курсы валют.',
    searchPlaceholder: 'Чем вам помочь? (например: такси, метро, аптека)',
    popCities: 'Популярные Города',
    popCitiesSub: 'Самые посещаемые направления Турции',
    viewAll: 'Смотреть все',
    aiHelpTitle: 'Нужна помощь?',
    aiHelpSub: 'Задайте вопрос нашему ИИ-помощнику для проверенных тарифов.',
    startChat: 'Начать чат',
    explore: 'Обзор',
    assistant: 'ИИ Помощник',
    taxi: 'Тариф такси',
    transit: 'Транспорт',
    currency: 'Обмен валют',
    cityWeather: 'Города и погода',
    hotels: 'Отели',
    dining: 'Рестораны',
    activities: 'Активный отдых',
    nearMe: 'Рядом со мной',
    emergency: '112 Экстренно'
  },
  zh: {
    heroTitle: '放心探索土耳其',
    heroSub: '带来源标注的出租车参考价、交通指南、汇率和实用城市信息。',
    searchPlaceholder: '你需要什么帮助？（例如：出租车、地铁、药房）',
    popCities: '热门城市', popCitiesSub: '探索土耳其最受欢迎的目的地', viewAll: '查看全部',
    aiHelpTitle: '需要即时帮助？', aiHelpSub: '询问旅行助手，获取有来源的旅行信息。', startChat: '开始聊天',
    explore: '探索', assistant: '旅行助手', taxi: '出租车费用', transit: '公共交通', currency: '汇率', cityWeather: '城市与天气',
    hotels: '酒店', dining: '餐饮', activities: '活动', nearMe: '附近', emergency: '112 紧急电话'
  }
};

const pageCopy: Record<SupportedLang, Record<string, string>> = {
  es: { more:'Más',safety:'Guía de seguridad',back:'Volver al inicio',taxiTitle:'Calculadora de taxi',taxiSub:'Calcula una estimación según la distancia por carretera y la tarifa de referencia.',origin:'Desde',destination:'Hasta',locate:'Usar mi ubicación',calculate:'Calcular ruta y tarifa',estimate:'Precio estimado',distance:'Distancia por carretera',duration:'Duración estimada',miss:'No te pierdas en',hotelsTitle:'Hoteles',night:'noche',book:'Solicitar estancia',diningTitle:'Restaurantes en Türkiye',hours:'Horario',average:'Promedio',reserve:'Solicitar mesa',activitiesTitle:'Lugares que visitar',activitiesSub:'Explora museos, cine, ocio y propuestas para el verano y el invierno.',details:'Información / solicitud',safetySub:'Consejos prácticos para un viaje más seguro y tranquilo.',emergencyTitle:'Emergencias',emergencyText:'En Türkiye, llama al 112 para ambulancias, bomberos y policía.',taxiSafety:'Pide que usen el taxímetro y guarda el recibo.',useful:'Lugares útiles',usefulText:'Encuentra farmacias, comisarías, cajeros y paradas de taxi cercanos.',cityTransport:'Transporte urbano',noTraffic:'No hay datos de tráfico en directo conectados.' },
  en: { more: 'More', safety: 'Safety guide', back: 'Back to home', taxiTitle: 'Taxi fare calculator', taxiSub: 'Estimate the fare with road distance and the dated official municipal tariff.', origin: 'From (origin)', destination: 'To (destination)', locate: 'Use current location', calculate: 'Calculate route & fare', estimate: 'Estimated fare range', distance: 'Road distance', duration: 'Estimated duration', miss: "Don't miss in", hotelsTitle: 'Hotels', night: 'night', book: 'Request stay', diningTitle: 'Restaurants in Türkiye', hours: 'Hours', average: 'Average', reserve: 'Request table', activitiesTitle: 'Places to visit', activitiesSub: 'Browse museums, cinema, entertainment, summer and winter ideas separately.', details: 'Details / request', safetySub: 'Practical essentials for a safer, calmer trip.', emergencyTitle: 'Emergency', emergencyText: 'Call 112 for ambulance, fire and police emergencies in Türkiye.', taxiSafety: 'Ask for the meter to be used and keep your receipt.', useful: 'Useful places', usefulText: 'Find published pharmacies, police desks, ATMs and taxi ranks nearby.', cityTransport: 'Getting around', noTraffic: 'Live traffic data is not connected; no fixed traffic percentage is shown.' },
  tr: { more: 'Daha fazla', safety: 'Güvenlik rehberi', back: 'Ana sayfaya dön', taxiTitle: 'Taksi ücreti hesaplama', taxiSub: 'Yol mesafesi ve tarihli resmî belediye tarifesiyle tahmini ücret hesaplayın.', origin: 'Nereden', destination: 'Nereye', locate: 'Konumumu kullan', calculate: 'Rota ve ücreti hesapla', estimate: 'Tahmini ücret aralığı', distance: 'Yol mesafesi', duration: 'Tahmini süre', miss: 'Kaçırmayın:', hotelsTitle: 'Oteller', night: 'gece', book: 'Konaklama talebi', diningTitle: 'Türkiye’de restoranlar', hours: 'Saatler', average: 'Ortalama', reserve: 'Masa talebi', activitiesTitle: 'Gezilecek yerler', activitiesSub: 'Müze, sinema, eğlence, yaz ve kış seçeneklerini ayrı inceleyin.', details: 'Bilgi / talep', safetySub: 'Daha güvenli ve sakin bir gezi için temel bilgiler.', emergencyTitle: 'Acil durum', emergencyText: 'Türkiye’de ambulans, itfaiye ve polis için 112’yi arayın.', taxiSafety: 'Taksimetrenin açılmasını isteyin ve fişinizi saklayın.', useful: 'Yararlı yerler', usefulText: 'Yakındaki kayıtlı eczane, polis noktası, ATM ve taksi duraklarını bulun.', cityTransport: 'Şehir içi ulaşım', noTraffic: 'Canlı trafik verisi bağlı değil; sabit trafik yüzdesi gösterilmiyor.' },
  de: { more: 'Mehr', safety: 'Sicherheit', back: 'Zur Startseite', taxiTitle: 'Taxipreis berechnen', taxiSub: 'Schätzung mit Straßenentfernung und datiertem amtlichem Tarif.', origin: 'Von', destination: 'Nach', locate: 'Standort verwenden', calculate: 'Route & Preis berechnen', estimate: 'Geschätzter Preis', distance: 'Straßenentfernung', duration: 'Geschätzte Dauer', miss: 'Nicht verpassen in', hotelsTitle: 'Hotels', night: 'Nacht', book: 'Unterkunft anfragen', diningTitle: 'Restaurants in Türkiye', hours: 'Öffnungszeiten', average: 'Durchschnitt', reserve: 'Tisch anfragen', activitiesTitle: 'Sehenswürdigkeiten und Freizeit', activitiesSub: 'Museen, Kino, Unterhaltung sowie Sommer- und Winterideen.', details: 'Details / Anfrage', safetySub: 'Praktische Grundlagen für eine sichere Reise.', emergencyTitle: 'Notfall', emergencyText: 'Rufen Sie in Türkiye für Rettung, Feuerwehr und Polizei 112 an.', taxiSafety: 'Taxameter einschalten lassen und Beleg aufbewahren.', useful: 'Nützliche Orte', usefulText: 'Apotheken, Polizei, Geldautomaten und Taxistände in der Nähe finden.', cityTransport: 'Nahverkehr', noTraffic: 'Keine Live-Verkehrsdaten; es wird kein fester Prozentsatz angezeigt.' },
  fr: { more: 'Plus', safety: 'Sécurité', back: 'Retour à l’accueil', taxiTitle: 'Calcul du tarif taxi', taxiSub: 'Estimation selon la distance routière et le tarif municipal officiel daté.', origin: 'Départ', destination: 'Destination', locate: 'Utiliser ma position', calculate: 'Calculer trajet et tarif', estimate: 'Fourchette estimée', distance: 'Distance routière', duration: 'Durée estimée', miss: 'À ne pas manquer à', hotelsTitle: 'Hôtels', night: 'nuit', book: 'Demander un séjour', diningTitle: 'Restaurants en Türkiye', hours: 'Horaires', average: 'Moyenne', reserve: 'Demander une table', activitiesTitle: 'Lieux à découvrir', activitiesSub: 'Musées, cinéma, loisirs et idées d’été ou d’hiver.', details: 'Détails / demande', safetySub: 'L’essentiel pour un voyage plus serein.', emergencyTitle: 'Urgence', emergencyText: 'Appelez le 112 pour ambulance, pompiers et police en Türkiye.', taxiSafety: 'Demandez le compteur et gardez le reçu.', useful: 'Lieux utiles', usefulText: 'Trouvez pharmacies, police, distributeurs et stations de taxi.', cityTransport: 'Se déplacer', noTraffic: 'Pas de trafic en direct ; aucun pourcentage fixe n’est affiché.' },
  ar: { more: 'المزيد', safety: 'دليل الأمان', back: 'العودة للرئيسية', taxiTitle: 'حاسبة أجرة التاكسي', taxiSub: 'تقدير حسب مسافة الطريق والتعرفة البلدية الرسمية المؤرخة.', origin: 'من', destination: 'إلى', locate: 'استخدم موقعي', calculate: 'احسب الطريق والأجرة', estimate: 'نطاق الأجرة التقديري', distance: 'مسافة الطريق', duration: 'المدة المقدرة', miss: 'لا تفوّت في', hotelsTitle: 'الفنادق', night: 'ليلة', book: 'طلب إقامة', diningTitle: 'مطاعم تركيا', hours: 'الساعات', average: 'المتوسط', reserve: 'طلب طاولة', activitiesTitle: 'أماكن تستحق الزيارة', activitiesSub: 'المتاحف والسينما والترفيه وأنشطة الصيف والشتاء.', details: 'التفاصيل / طلب', safetySub: 'أساسيات عملية لرحلة أكثر أمانًا.', emergencyTitle: 'طوارئ', emergencyText: 'اتصل بـ112 للإسعاف والإطفاء والشرطة في تركيا.', taxiSafety: 'اطلب تشغيل العداد واحتفظ بالإيصال.', useful: 'أماكن مفيدة', usefulText: 'اعثر على الصيدليات والشرطة وأجهزة الصراف ومواقف التاكسي.', cityTransport: 'التنقل في المدينة', noTraffic: 'بيانات المرور المباشرة غير متصلة ولا نعرض نسبة ثابتة.' },
  ru: { more: 'Ещё', safety: 'Безопасность', back: 'На главную', taxiTitle: 'Расчёт стоимости такси', taxiSub: 'Оценка по дорожному расстоянию и датированному муниципальному тарифу.', origin: 'Откуда', destination: 'Куда', locate: 'Моё местоположение', calculate: 'Рассчитать маршрут и цену', estimate: 'Примерная стоимость', distance: 'Расстояние', duration: 'Примерное время', miss: 'Не пропустите в', hotelsTitle: 'Отели', night: 'ночь', book: 'Запросить проживание', diningTitle: 'Рестораны Турции', hours: 'Часы', average: 'Среднее', reserve: 'Запросить столик', activitiesTitle: 'Что посмотреть', activitiesSub: 'Музеи, кино, развлечения, летние и зимние идеи.', details: 'Подробнее / запрос', safetySub: 'Практические основы безопасной поездки.', emergencyTitle: 'Экстренная помощь', emergencyText: 'В Турции звоните 112 для скорой, пожарной и полиции.', taxiSafety: 'Попросите включить счётчик и сохраните чек.', useful: 'Полезные места', usefulText: 'Найдите аптеки, полицию, банкоматы и стоянки такси.', cityTransport: 'Транспорт', noTraffic: 'Онлайн-данные трафика не подключены; фиксированный процент не показывается.' },
  zh: { more: '更多', safety: '安全指南', back: '返回首页', taxiTitle: '出租车费用计算', taxiSub: '根据道路距离和注明日期的官方市政资费估算。', origin: '出发地', destination: '目的地', locate: '使用当前位置', calculate: '计算路线和费用', estimate: '预计费用范围', distance: '道路距离', duration: '预计时间', miss: '不可错过：', hotelsTitle: '酒店', night: '晚', book: '申请住宿', diningTitle: '土耳其餐厅', hours: '营业时间', average: '平均', reserve: '申请订桌', activitiesTitle: '景点与活动', activitiesSub: '分别浏览博物馆、影院、娱乐以及夏季和冬季活动。', details: '详情 / 申请', safetySub: '让旅程更安全从容的实用基础信息。', emergencyTitle: '紧急情况', emergencyText: '在土耳其需要救护车、消防或警察时拨打112。', taxiSafety: '请司机打表并保留收据。', useful: '实用地点', usefulText: '查找附近公开登记的药房、警察、ATM和出租车站。', cityTransport: '市内交通', noTraffic: '尚未接入实时交通数据，不显示固定拥堵百分比。' },
};

const footerCopy: Record<SupportedLang, { signIn: string; source: string; privacy: string; terms: string; rights: string }> = {
  es: {signIn:'Iniciar sesión',source:'Tarifas de taxi, guías de transporte, tipos de cambio de referencia e información de ciudades con sus fuentes.',privacy:'Política de privacidad',terms:'Condiciones de uso',rights:'Todos los derechos reservados.'},
  en: { signIn: 'Sign in', source: 'Source-labelled taxi tariffs, transit guides, reference rates and city information.', privacy: 'Privacy policy', terms: 'Terms of service', rights: 'All rights reserved.' },
  tr: { signIn: 'Giriş yap', source: 'Kaynağı belirtilmiş taksi tarifeleri, ulaşım rehberleri, referans kurlar ve şehir bilgileri.', privacy: 'Gizlilik politikası', terms: 'Kullanım koşulları', rights: 'Tüm hakları saklıdır.' },
  de: { signIn: 'Anmelden', source: 'Taxitarife, Verkehrshinweise, Referenzkurse und Stadtinformationen mit Quellen.', privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', rights: 'Alle Rechte vorbehalten.' },
  fr: { signIn: 'Se connecter', source: 'Tarifs taxi, guides de transport, cours de référence et informations urbaines avec sources.', privacy: 'Confidentialité', terms: 'Conditions d’utilisation', rights: 'Tous droits réservés.' },
  ar: { signIn: 'تسجيل الدخول', source: 'تعرفات تاكسي وأدلة مواصلات وأسعار مرجعية ومعلومات مدن موثقة بالمصادر.', privacy: 'سياسة الخصوصية', terms: 'شروط الاستخدام', rights: 'جميع الحقوق محفوظة.' },
  ru: { signIn: 'Войти', source: 'Тарифы такси, транспортные справочники, курсы и сведения о городах с указанием источников.', privacy: 'Конфиденциальность', terms: 'Условия использования', rights: 'Все права защищены.' },
  zh: { signIn: '登录', source: '提供标注来源的出租车资费、交通指南、参考汇率和城市信息。', privacy: '隐私政策', terms: '服务条款', rights: '保留所有权利。' },
};

// ============================================================================
// 2. RESMİ TARİFELER & DÖVİZ
// ============================================================================


// ============================================================================
// 3. ASLA ÇÖKMEYEN İNTERAKTİF HARİTA (Leaflet CDN)
// ============================================================================

// ============================================================================
// 4. ANA BİLEŞEN
// ============================================================================
export default function App({initialLanguage}:{initialLanguage?:string} = {}) {
  const {session,isStaff,role,signIn,signOut,loading:authLoading,accessError,retry:retryAccess} = useSupabaseAuth();
  const pilotAccess = useSafeAiPilotAccess(accessError ? undefined : session?.user.id, authLoading);
  const SafeAiPage = localGuide || pilotAccess ? SafeAiScreen : null;
  const mockDataEnabled = import.meta.env.VITE_ENABLE_MOCK_DATA === 'true';
  const browserLocation=useBrowserLocation();
  const [rawBrowserPath,browserQuery='']=browserLocation.split('?');
  const {path:browserPath,lang:urlLanguage}=parseLocalePath(rawBrowserPath);
  const [adminOpen,setAdminOpen]=useState(()=>typeof window!=='undefined'&&window.location.hash.split('?')[0]==='#admin');
  const activeTab:'home'|'city'|Section|'admin'=adminOpen?'admin':browserPath.startsWith('/cities/')?'city':sectionFromPath(browserPath,pilotBuild)??'home';
  const regionSlug=destinationRegion(new URLSearchParams(browserQuery).get('city')??'');
  const queryCity=publicCities.find(c=>c.slug===regionSlug);
  const cityRoute=browserPath.replace(/\/$/,'');
  const selectedCityName=publicCities.find(c=>cityPath(c.name)===cityRoute)?.name??queryCity?.name??'İstanbul';
  const setActiveTab = (tab:typeof activeTab) => {
    setAdminOpen(tab==='admin');
    if(tab==='admin'){if(window.location.hash!=='#admin')window.location.assign('#admin');return;}
    const path=tab==='city'?cityPath(selectedCityName):sectionPath(tab,!!pilotAccess);
    const city=destinationSlug(discoveryCity(browserQuery,selectedCityName));
    const carryCity=!(SafeAiPage && tab==='assistant' && activeTab!=='city' && !queryCity)
    const target=carryCity&&tab!=='home'&&tab!=='city'&&city?path+'?city='+city:path;
    navigateTo(target);
  };
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [activeTab]);
  const lang=(initialLanguage??urlLanguage) as SupportedLang;
  const setLang=(next:SupportedLang)=>navigateTo(window.location.pathname+window.location.search+window.location.hash,{language:next,scroll:false,state:window.history.state??{}});
  const pilotUrl = pilotBuild && browserPath.replace(/\/$/,'') === '/safe-ai';
  const privateGuide = pilotBuild && activeTab === 'assistant' && (pilotUrl || pilotAccess !== false);
  const [homeQuestion, setHomeQuestion] = usePilotHomeQuestion(pilotAccess, activeTab === 'assistant');
  const searchQuery=privateGuide ? homeQuestion : new URLSearchParams(browserQuery).get('q')??'';
  useEffect(() => {
    if (!pilotBuild || activeTab !== 'assistant') return;
    const target = pilotGuidePath(browserPath, pilotAccess, queryCity?.slug);
    if (target) navigateTo(target, {replace:true, scroll:false});
  }, [activeTab, browserPath, browserQuery, pilotAccess, queryCity?.slug]);
  useEffect(() => {
    if (!pilotUrl) return;
    const marker = document.getElementById('pilot-robots') ?? document.createElement('meta');
    marker.id = 'pilot-robots';
    marker.setAttribute('name', 'robots');
    marker.setAttribute('content', 'noindex');
    if (!marker.isConnected) document.head.appendChild(marker);
    return () => marker.remove();
  }, [pilotUrl]);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const mobileMenuPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const trigger = mobileMenuButton.current;
    const panel = mobileMenuPanel.current;
    const desktop = window.matchMedia('(min-width: 80rem)');
    const close = () => setMobileMenuOpen(false);
    const outside = (event: Event) => {
      const path = event.composedPath();
      if (!trigger || !panel || path.includes(trigger) || path.includes(panel)) return;
      close();
      if (event.target instanceof Element && event.target.hasAttribute('data-mobile-menu-backdrop')) {
        trigger.focus({preventScroll: true});
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      close();
      trigger?.focus({preventScroll: true});
    };
    panel?.querySelector('button')?.focus({preventScroll: true});
    document.addEventListener('click', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    desktop.addEventListener('change', close);
    window.addEventListener('popstate', close);
    return () => {
      document.removeEventListener('click', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      desktop.removeEventListener('change', close);
      window.removeEventListener('popstate', close);
    };
  }, [mobileMenuOpen]);

  // Dil Metinleri Helper Fonksiyonu
  const tr = useCallback((k: string) => k === 'assistant' ? (SafeAiPage ? 'Safe AI' : { es:'Preguntas frecuentes',en: 'Travel FAQ', tr: 'Sık Sorulan Sorular', de: 'Reisefragen', fr: 'Questions fréquentes', ar: 'الأسئلة الشائعة', zh: '常见问题', ru: 'Частые вопросы' }[lang]) : dict[lang]?.[k] || dict.en[k] || k, [lang,SafeAiPage]);
  const page = useCallback((key: string) => pageCopy[lang]?.[key] ?? pageCopy.en[key] ?? key, [lang]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    saveLanguagePreference(lang);
    if(activeTab==='admin')return;
    // Keep the public guide canonical, alternates and schema even in the restricted build.
    const path=activeTab==='city'?cityPath(selectedCityName):sectionPath(activeTab);
    const meta=searchPage(path,lang);
    const title = pilotAccess && activeTab === 'assistant' ? 'Safe AI · ' + meta.title : meta.title;
    updateSearchHead(path,lang,title,meta.description,searchPageSchema(path,lang));
  }, [lang,activeTab,selectedCityName,pilotAccess]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  useEffect(() => {
    // Staff access can be verified in another tab without submitting this form.
    if (!isStaff || !authModalOpen) return;
    setAuthModalOpen(false);
    setAuthEmail('');
    setAuthPassword('');
    setAuthError(null);
  }, [isStaff, authModalOpen]);
  function closeSignIn(){
    if(authBusy)return;
    setAuthModalOpen(false);setAuthPassword('');setAuthError(null);
  }
  async function submitSignIn(){
    if(authBusy)return;
    setAuthBusy(true);setAuthError(null);
    try{
      const {error}=await signIn(authEmail.trim(),authPassword);
      if(error){setAuthError(authCopy[lang][error.code==='invalid_credentials'?7:6]);return;}
      setAuthPassword('');setAuthModalOpen(false);
      if(window.location.hash.split('?')[0]!=='#admin')setActiveTab('admin');
    }catch{setAuthError(authCopy[lang][6]);}
    finally{setAuthBusy(false);}
  }
  async function leaveAccount(){
    if(authBusy)return;
    setAuthBusy(true);setAuthError(null);
    try{const {error}=await signOut();if(error)throw error;}
    catch{setAuthError(accessRecoveryCopy[lang].signOutError);}
    finally{setAuthBusy(false);}
  }
  useEffect(() => {
    const openAdmin = () => {
      const open=window.location.hash.split('?')[0]==='#admin';setAdminOpen(open);
      if(open&&!session&&!authLoading&&!accessError)setAuthModalOpen(true);
    };
    openAdmin();
    window.addEventListener('hashchange', openAdmin);
    return () => window.removeEventListener('hashchange', openAdmin);
  }, [session,authLoading,accessError]);
  const handleGlobalSearch = (input = searchQuery) => {
    const query = input.trim().slice(0,160);
    if (!query) return;
    const destination=homeSearchDestination(query);
    if(pilotAccess && destination.section==='assistant'){
      const city=mentionedSearchCity(query);
      setHomeQuestion(query);
      navigateTo(sectionPath('assistant',true)+(city?'?city='+city:''));
      return;
    }
    if(activeTab==='home')navigateTo('/?'+new URLSearchParams({q:query}),{replace:true,scroll:false});
    const newCity=findCityGuide(query);
    if(newCity){openCityGuide(newCity.slug,lang);return;}
    const low = query.toLocaleLowerCase('tr-TR');
    const mentionedCity = publicCities.find(city => city.slug===mentionedSearchCity(query));
    const navigateSearch=(section:Section,category?:string)=>{const params=new URLSearchParams({q:query});if(mentionedCity)params.set('city',mentionedCity.slug);if(category){params.set('category',category);params.set('lookup','1');if(wantsNearby(query))params.set('near','1');}if(transferIntent(query))params.set('intent','transfer');navigateTo(`${sectionPath(section)}?${params}`);};
    setActivityCategory('All');
    const cityMatch = Object.keys(citiesDetailedData).find(city => city.toLocaleLowerCase('tr-TR') === low || city.toLowerCase().replace(/i̇/g, 'i') === query.toLowerCase());
    if (cityMatch) { navigateTo(cityPath(cityMatch)); return; }
    navigateSearch(destination.section,'category' in destination ? destination.category : undefined);
  };

  // Taksi Durumları
  const [detectedTaxiCity, setDetectedTaxiCity] = useState<string>('');
  const [taxiOriginText, setTaxiOriginText] = useState('');
  const [taxiDestText, setTaxiDestText] = useState('');
  const [taxiOriginCoords, setTaxiOriginCoords] = useState<(Coordinates & {mapQuery?:string;provider?:'google';district?:string}) | null>(null);
  const [taxiDestCoords, setTaxiDestCoords] = useState<(Coordinates & {mapQuery?:string;provider?:'google';city?:string}) | null>(null);
  const taxiClass = 'Yellow';

  const [isTaxiLocating, setIsTaxiLocating] = useState(false);
  const [isTaxiRouting, setIsTaxiRouting] = useState(false);
  const [taxiSelections,setTaxiSelections] = useState<Partial<Record<'origin'|'destination',Promise<unknown>>>>({});
  const resolvingTaxiAddress = Boolean(taxiSelections.origin || taxiSelections.destination);
  function trackTaxiSelection(field:'origin'|'destination',pending?:Promise<unknown>) {
    setTaxiSelections(current => current[field]===pending ? current : {...current,[field]:pending});
    if (!pending) return;
    const finish = () => setTaxiSelections(current => current[field]===pending ? {...current,[field]:undefined} : current);
    void pending.then(finish,finish);
  }
  const [taxiRouteError, setTaxiRouteError] = useState<TaxiErrorKey | 'unavailable' | null>(null);
  const taxiErrorField = taxiRouteError==='missingPlaces' ? (!taxiOriginCoords?'origin':'destination')
    : taxiRouteError==='unsupported' || taxiRouteError==='locationFailed' ? 'origin' : null;
  function reportTaxiFieldError(error:'missingPlaces'|'unsupported'|'locationFailed',field:'origin'|'destination') {
    setTaxiRouteError(error);
    requestAnimationFrame(()=>document.getElementById('taxi-'+field)?.focus());
  }
  const referenceTaxiCity = taxiReferenceCity(detectedTaxiCity);
  const destinationCity = taxiDestCoords?.city ?? (queryCity?.slug==='cappadocia'?'Nevşehir':queryCity?.name ?? '');
  const differentProvinces = !!destinationCity && !!referenceTaxiCity && destinationCity!==referenceTaxiCity;
  const taxiAbort=useRef<AbortController|null>(null);
  useEffect(()=>()=>taxiAbort.current?.abort(),[]);

  const [taxiRouteResult, setTaxiRouteResult] = useState<{
    distances: number[];
    durations: number[];
    distanceKm: number;
    durationMinutes: number;
    geometry: RouteGeometryPoint[];
    source: string;
  } | null>(null);

  const [fareCalculation, setFareCalculation] = useState<TaxiQuote | null>(null);
  const taxiRequest = useRef(0);
  useEffect(() => {
    taxiRequest.current++;
    taxiAbort.current?.abort();
    setFareCalculation(null);
    setTaxiRouteResult(null);
    setIsTaxiRouting(false);
    setTaxiRouteError(null);
  }, [taxiOriginCoords, taxiDestCoords, taxiClass, detectedTaxiCity]);

  const taxiOriginLookupId = useRef(0);
  const lastTaxiVenue = useRef<string|null>(null);
  useEffect(()=>{
    const change=changedTaxiVenue(activeTab,browserQuery,lastTaxiVenue.current);
    if(!change) return;
    const {destination,signature}=change;
    lastTaxiVenue.current=signature;
    taxiOriginLookupId.current++;
    setIsTaxiLocating(false);
    setTaxiSelections({});
    setTaxiOriginText('');
    setTaxiOriginCoords(null);
    setDetectedTaxiCity('');
    setTaxiDestText(destination?.label??'');
    setTaxiDestCoords(destination);
  },[activeTab,browserQuery]);
  const handleTaxiCurrentLocation = () => {
    const lookupId = ++taxiOriginLookupId.current;
    if (!navigator.geolocation) {
      reportTaxiFieldError('unsupported','origin');
      return;
    }
    setIsTaxiLocating(true);
    setTaxiRouteError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (lookupId !== taxiOriginLookupId.current) return;
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&zoom=16&accept-language=tr`, {signal: AbortSignal.timeout(8000)});
          if (lookupId !== taxiOriginLookupId.current) return;
          if (res.ok) {
            const data = await res.json();
            if (lookupId !== taxiOriginLookupId.current) return;
            setTaxiOriginText(data.display_name || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
            setTaxiOriginCoords({...coords, district:data.address?.county ?? data.address?.town});
            setDetectedTaxiCity(taxiCityFromAddress(data.address?.country_code, data.address?.province ?? data.address?.state));
          } else {
            setTaxiOriginText(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
            setTaxiOriginCoords(coords);
            setDetectedTaxiCity('');
          }
        } catch {
          if (lookupId !== taxiOriginLookupId.current) return;
          setTaxiOriginText(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
          setTaxiOriginCoords(coords);
          setDetectedTaxiCity('');
        } finally {
          if (lookupId === taxiOriginLookupId.current) setIsTaxiLocating(false);
        }
      },
      () => {
        if (lookupId !== taxiOriginLookupId.current) return;
        setIsTaxiLocating(false);
        reportTaxiFieldError('locationFailed','origin');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCalculateTaxiRoute = async () => {
    const request = ++taxiRequest.current;
    setTaxiRouteError(null);
    setTaxiRouteResult(null);
    setFareCalculation(null);

    if (!taxiOriginCoords || !taxiDestCoords) {
      reportTaxiFieldError('missingPlaces',!taxiOriginCoords?'origin':'destination');
      return;
    }

    setIsTaxiRouting(true);
    trackProduct('taxi_search',lang);

    try {
      taxiAbort.current?.abort();
      const controller=new AbortController();
      taxiAbort.current=controller;
      const {road,quote}=await loadTaxiTrip(
        {...taxiOriginCoords,city:referenceTaxiCity},
        {...taxiDestCoords,city:destinationCity},taxiClass.toUpperCase(),controller.signal);
      if (request !== taxiRequest.current || controller.signal.aborted) return;
      setIsTaxiRouting(false);
      setTaxiRouteResult(road);
      setFareCalculation(quote);
      if(!quote) setTaxiRouteError('unavailable');
      trackProduct(quote?'taxi_estimate':'taxi_no_fare',lang);
    } catch (error) {
      if (request !== taxiRequest.current) return;
      setIsTaxiRouting(false);
      const reason=error instanceof Error?error.message:'';
      setTaxiRouteError(reason==='NO_ROUTE'?'noRoute':reason==='ROUTE_FAILED'?'routeFailed':'network');
      trackProduct('taxi_error',lang);
    }
  };

  const [activityCategory, setActivityCategory] = useState('All');

  const regionalCity=cityGuides.find(city=>city.name===selectedCityName);
  const localizedGaziantep = regionalCity?.slug==='gaziantep' ? gaziantepCopy[lang as keyof typeof gaziantepCopy] : undefined;
  const baseCityInfo = regionalCity ? {
    name:regionalCity.name,tagline:localizedGaziantep?.tagline??regionalCity.focus,

    lat:regionalCity.lat,lng:regionalCity.lng,
    localTip:regionalDescription(regionalCity, lang),
    highlights:(localizedGaziantep?.places??regionalCity.places).map(name=>({name,detail:''})),
  } : citiesDetailedData[selectedCityName] || citiesDetailedData['İstanbul'];
  const currentCityInfo=lang==='tr'?{...baseCityInfo,...citiesTr[selectedCityName as keyof typeof citiesTr]}:lang==='zh'?{...baseCityInfo,...citiesZh[selectedCityName as keyof typeof citiesZh]}:lang==='es'?{...baseCityInfo,...citiesEs[selectedCityName as keyof typeof citiesEs]}:{...baseCityInfo,...cityLocale(selectedCityName,lang)};

  if (!supabaseConfigured && !mockDataEnabled) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <section className="max-w-md bg-white border border-slate-200 rounded-3xl p-8 text-center shadow-sm">
          <ShieldCheck className="w-10 h-10 text-[#087FFF] mx-auto mb-4" />
          <h1 className="text-xl font-extrabold text-slate-900">SafeInTürkiye is not configured</h1>
          <p className="mt-3 text-sm text-slate-600">Set the public Supabase URL and anon key to show verified content. Demo data is disabled by default.</p>
        </section>
      </main>
    );
  }

  if(activeTab==='admin'&&isStaff)return <div className="min-h-screen bg-[#F0F7FB]" lang="tr" dir="ltr">
    {authError&&<p role="alert" className="text-center text-red-700">{authError}</p>}
    <Suspense fallback={<PageLoading lang={lang}/>}><ContentAdmin role={role} onSignOut={leaveAccount} signingOut={authBusy} siteHref={localizePath('/',lang)}/></Suspense>
  </div>;

  return (
    <div className="min-h-screen bg-[#F0F7FB] text-[#0A2540] font-['Inter',sans-serif] flex flex-col justify-between">

      {/* ====================================================================
          NAVBAR (TAŞMAYI ÖNLEYEN & TÜM SAYFALARI DESTEKLEYEN YAPI)
      ==================================================================== */}
      <div>
        <a className="site-skip-link" href="#page-content" onClick={event=>{event.preventDefault();document.getElementById('page-content')?.focus();}}>{headerLabels[lang][1]}</a>
        {mobileMenuOpen && <div aria-hidden="true" data-mobile-menu-backdrop="" className="xl:hidden fixed inset-0 z-[59] bg-slate-950/20" />}
        <header className={`sticky top-0 ${mobileMenuOpen ? 'z-[60]' : 'z-40'} bg-white border-b border-sky-100 shadow-sm`}>
          <div className="max-w-7xl mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">

            {/* Logo */}
            <a href={localizePath('/',lang)} onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();setActiveTab('home');}}} className="flex items-center cursor-pointer shrink-0" aria-label={`SafeInTürkiye · ${page('back')}`}>
              <img src={siteLogo} alt="SafeInTürkiye" className="h-7 w-auto max-w-[100px] object-contain sm:h-10 sm:max-w-[185px]" />
            </a>

            {/* Menü Butonları */}
            <nav className="hidden xl:flex items-center gap-1.5 text-[13px] font-bold text-slate-600">
              <button
                onClick={() => setActiveTab('home')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'home' ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                }`}
              >
                {tr('explore')}
              </button>

              <button
                onClick={() => setActiveTab('assistant')}
                aria-current={activeTab === 'assistant' ? 'page' : undefined}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer font-extrabold ${
                  SafeAiPage ? 'whitespace-nowrap text-slate-900 hover:bg-sky-50 aria-[current=page]:bg-sky-100' :
                    activeTab === 'assistant' ? 'bg-[#087FFF] text-white shadow-sm shadow-sky-500/20' : 'bg-sky-50 text-[#087FFF] hover:bg-sky-100'
                }`}
              >
                {SafeAiPage ? <><img src={guideMark} alt="" width="22" height="22"/><bdi>Safe <span className="text-blue-700">AI</span></bdi></> : <><Bot className="w-4 h-4" /> {tr('assistant')}</>}
              </button>

              <button
                onClick={() => setActiveTab('taxi')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'taxi' ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                }`}
              >
                {tr('taxi')}
              </button>

              <button
                onClick={() => setActiveTab('transit')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'transit' ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                }`}
              >
                {tr('transit')}
              </button>

              <button
                onClick={() => setActiveTab('currency')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'currency' ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                }`}
              >
                {tr('currency')}
              </button>

              <button
                onClick={() => setActiveTab('city')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'city' ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                }`}
              >
                {tr('cityWeather')}
              </button>

              {/* Sığmayanlar için "More" Açılır Menüsü */}
              <div className="relative">
                <button
                  onClick={() => setMoreDropdownOpen(!moreDropdownOpen)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    ['stay', 'food', 'experiences', 'nearme', 'safety'].includes(activeTab) ? 'text-[#087FFF] bg-sky-50 font-extrabold' : 'hover:text-[#087FFF] hover:bg-slate-50'
                  }`}
                >
                  <span>{page('more')}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {moreDropdownOpen && (
                  <div className="absolute top-full right-0 mt-1 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 z-50 flex flex-col space-y-0.5 text-[12px]">
                    <button onClick={() => { setActiveTab('stay'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Hotel className="w-4 h-4 text-[#087FFF]" /> {tr('hotels')}
                    </button>
                    <button onClick={() => { setActiveTab('food'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-[#087FFF]" /> {tr('dining')}
                    </button>
                    <button onClick={() => { setActiveTab('experiences'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-[#087FFF]" /> {tr('activities')}
                    </button>
                    <button onClick={() => { setActiveTab('tours'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-[#087FFF]" /> {toursLabel(lang)}
                    </button>
                    <button onClick={() => { setActiveTab('nearme'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Navigation2 className="w-4 h-4 text-[#087FFF]" /> {tr('nearMe')}
                    </button>
                    <button onClick={() => { setActiveTab('safety'); setMoreDropdownOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-slate-700 font-bold flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#087FFF]" /> {page('safety')}
                    </button>
                  </div>
                )}
              </div>

              {isStaff && (
                <button onClick={() => setActiveTab('admin')} className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer hover:bg-slate-800">
                  CMS Studio
                </button>
              )}
            </nav>

            {/* Dil ve SOS (112 Acil Arama Aktif) */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button ref={mobileMenuButton} type="button" aria-label={navigationUi[lang][mobileMenuOpen?1:0]} aria-expanded={mobileMenuOpen} aria-controls={mobileMenuOpen ? 'mobile-navigation' : undefined} onClick={() => setMobileMenuOpen(value => !value)} className="xl:hidden w-11 h-11 rounded-xl bg-sky-50 text-[#087FFF] flex items-center justify-center">
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <div className={SafeAiPage ? 'relative' : 'contents'}>
              {SafeAiPage && <span aria-hidden="true" className="sm:hidden absolute inset-0 flex gap-1 items-center justify-center pointer-events-none text-xs font-bold text-slate-800">{lang.toUpperCase()}<ChevronDown size={14}/></span>}
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLang)}
                aria-label={headerLabels[lang][0]}
                className={`h-11 ${SafeAiPage ? 'w-[56px] max-sm:appearance-none max-sm:text-transparent [&>option]:text-slate-700' : 'w-[72px]'} px-1 sm:w-auto sm:px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] sm:text-[12px] font-bold text-slate-700 cursor-pointer hover:bg-sky-50`}
              >
                <option value="en">English (EN)</option>
                <option value="tr">Türkçe (TR)</option>
                <option value="de">Deutsch (DE)</option>
                <option value="fr">Français (FR)</option>
                <option value="ar">العربية (AR)</option>
                <option value="ru">Русский (RU)</option>
                <option value="zh">中文 (简体)</option>
                <option value="es">Español (ES)</option>
              </select>
              </div>

              <a
                href="tel:112"
                aria-label={tr('emergency')}
                className="flex items-center justify-center gap-1.5 min-w-11 px-2 sm:px-3.5 h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[12px] font-extrabold shadow-md shadow-red-600/20 active:scale-95 transition-all cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span className="sm:hidden">112</span>
                <span className="hidden sm:inline">{tr('emergency')}</span>
              </a>
            </div>
          </div>
          {mobileMenuOpen && <nav ref={mobileMenuPanel} id="mobile-navigation" aria-label={navigationUi[lang][0]} className="xl:hidden absolute inset-x-0 top-full max-h-[calc(100dvh-65px)] overflow-y-auto overscroll-contain border-t border-sky-100 bg-white px-4 py-3 shadow-md grid grid-cols-2 gap-2 text-[12px] font-bold">
            {([
              ['assistant', tr('assistant')], ['taxi', tr('taxi')], ['transit', tr('transit')], ['currency', tr('currency')], ['city', tr('cityWeather')], ['nearme', tr('nearMe')], ['stay', tr('hotels')], ['food', tr('dining')], ['experiences', tr('activities')], ['tours',toursLabel(lang)], ['safety', page('safety')],
            ] as const).map(([tab, label]) => <button key={tab} type="button" aria-current={activeTab === tab ? 'page' : undefined} onClick={() => { setActiveTab(tab); setMobileMenuOpen(false); }} className={`min-h-11 rounded-xl px-3 py-2 text-start ${activeTab === tab ? 'bg-sky-50 text-[#087FFF]' : 'bg-slate-50 text-slate-700'}`}>
              {tab === 'assistant' && SafeAiPage ? <><img src={guideMark} className="inline-block me-1.5" alt="" width="21" height="21"/><bdi className="text-slate-900">Safe <span className="text-blue-700">AI</span></bdi></> : label}
            </button>)}
            {isStaff && <button type="button" onClick={() => { setActiveTab('admin'); setMobileMenuOpen(false); }} className="min-h-11 rounded-xl px-3 py-2 text-start bg-slate-900 text-white">CMS Studio</button>}
          </nav>}
        </header>
        <div id="page-content" tabIndex={-1}>
        {activeTab!=='home' && activeTab!=='taxi' && <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3"><HomeButton lang={lang} currentPage={({assistant:tr('assistant'),transit:tr('transit'),currency:tr('currency'),city:cityDisplayName(selectedCityName,lang),nearme:tr('nearMe'),stay:page('hotelsTitle'),food:page('diningTitle'),experiences:page('activitiesTitle'),tours:toursLabel(lang),safety:page('safety'),admin:'CMS Studio'} as Record<string,string>)[activeTab]} onClick={()=>{setActiveTab('home');setMobileMenuOpen(false);window.scrollTo(0,0);}}/></div>}
        {!(SafeAiPage&&activeTab==='assistant')&&activeTab!=='home'&&activeTab!=='tours'&&searchQuery&&!(new URLSearchParams(browserQuery).has('place')&&['stay','food','experiences','nearme','currency'].includes(activeTab))&&<SearchContext query={searchQuery} city={new URLSearchParams(browserQuery).get('city')??undefined} transfer={new URLSearchParams(browserQuery).get('intent')==='transfer'} resultsSearch={new URLSearchParams(browserQuery).get('lookup')==='1'} lang={lang}/>}

        {/* ====================================================================
            PAGE 1: EXPLORE
        ==================================================================== */}
        {activeTab==='city'&&<SponsoredBusinesses context="city" city={selectedCityName} lang={lang}/>}
        {activeTab === 'home' && <TravelHome
          lang={lang}
          assistantMark={SafeAiPage ? guideMark : ''}
          initialQuery={searchQuery}
          chooseSearch={new URLSearchParams(browserQuery).get('choose')==='1'}
          cities={publicCities.map(city=>({key:city.name,name:city.name}))}
          onNavigate={setActiveTab}
          onCity={city => navigateTo(cityPath(city))}
          onSearch={query => handleGlobalSearch(query)}
          onCategory={category => { setActivityCategory(category); setActiveTab('experiences'); }}
        />}

        {/* ====================================================================
            PAGE 2: AI TRAVEL ASSISTANT
        ==================================================================== */}
        {activeTab === 'assistant' && <Suspense fallback={<PageLoading lang={lang}/>}>
          {SafeAiPage ? <SafeAiPage key={searchQuery} lang={lang} initialQuery={searchQuery} city={queryCity?.slug}/> : privateGuide && pilotAccess === null ? <PageLoading lang={lang}/> : <TravelFaq lang={lang} initialQuery={searchQuery} />}
        </Suspense>}

        {/* ====================================================================
            PAGE 3: TAKİ HESAPLAYICI
        ==================================================================== */}
        {activeTab === 'taxi' && (
          <main className="reference-page reference-taxi taxi-redesign max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24">
            <HomeButton lang={lang} currentPage={page('taxiTitle')} onClick={()=>{setActiveTab('home');setMobileMenuOpen(false);window.scrollTo(0,0);}}/>

            <TaxiHero title={page('taxiTitle')} description={taxiIntroCopy[lang]} />
            <div className="taxi-workspace">
              <div className="taxi-form-panel">

                <div className="relative">
                  <div className="flex justify-between items-center mb-1">
                    <span />
                    <button
                      type="button"
                      onClick={handleTaxiCurrentLocation}
                      disabled={isTaxiLocating}
                      className="text-[11px] font-bold text-[#087FFF] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isTaxiLocating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation2 className="w-3 h-3" />}
                      {page('locate')}
                    </button>
                  </div>
                  <TransitAddressInput id="taxi-origin" label={page('origin')} value={taxiOriginText} selected={!!taxiOriginCoords} googleProvided={taxiOriginCoords?.provider==='google'} locale={lang} placeholder={page('origin')}
                    error={taxiErrorField==='origin' && taxiRouteError && taxiRouteError!=='unavailable' ? taxiErrorText(lang,taxiRouteError) : undefined}
                    onSelectionPending={pending=>trackTaxiSelection('origin',pending)}
                    onChange={value=>{setTaxiRouteError(null);trackTaxiSelection('origin');taxiOriginLookupId.current++;setIsTaxiLocating(false);setTaxiOriginText(value);setTaxiOriginCoords(null);setDetectedTaxiCity('')}}
                    onSelect={place=>{taxiOriginLookupId.current++;setIsTaxiLocating(false);setTaxiOriginText(place.label);setTaxiOriginCoords(place);setDetectedTaxiCity(place.city)}} />
                </div>
                <TransitAddressInput id="taxi-destination" label={page('destination')} value={taxiDestText} selected={!!taxiDestCoords} googleProvided={taxiDestCoords?.provider==='google'} locale={lang} placeholder={page('destination')}
                  error={taxiErrorField==='destination' ? taxiErrorText(lang,'missingPlaces') : undefined}
                  onSelectionPending={pending=>trackTaxiSelection('destination',pending)}
                  onChange={value=>{setTaxiRouteError(null);trackTaxiSelection('destination');setTaxiDestText(value);setTaxiDestCoords(null)}} onSelect={place=>{setTaxiDestText(place.label);setTaxiDestCoords(place)}} />

                <button
                  type="button"
                  onClick={handleCalculateTaxiRoute}
                  disabled={isTaxiLocating || isTaxiRouting || resolvingTaxiAddress}
                  aria-busy={isTaxiLocating || isTaxiRouting || resolvingTaxiAddress}
                  className="w-full h-11 bg-[#087FFF] hover:bg-[#0284C7] text-white font-bold rounded-xl text-[13px] shadow-sm cursor-pointer disabled:cursor-wait disabled:opacity-80 transition-all active:scale-98 flex items-center justify-center gap-2"
                >
                  {(isTaxiRouting || resolvingTaxiAddress) && <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />}
                  {resolvingTaxiAddress ? addressSearchText(lang,'loading') : page('calculate')}
                </button>


              </div>

              <div className="flex flex-wrap gap-2 px-1 text-xs">
                {taxiExamples.map(({origin,destination},index)=><button type="button" key={origin.name} disabled={isTaxiRouting || resolvingTaxiAddress}
                  className="min-h-10 rounded-full border border-blue-100 bg-white px-3 text-blue-700 hover:bg-sky-50"
                  onClick={()=>{
                    taxiOriginLookupId.current++;setIsTaxiLocating(false);
                    setTaxiOriginText(origin.name);setTaxiOriginCoords(origin);setDetectedTaxiCity(origin.city);
                    setTaxiDestText(destination.name);setTaxiDestCoords(destination);
                  }}>{index===0?'IST':'ADB'} → {destination.name}</button>)}
              </div>
              <section className="taxi-result-panel" aria-live="polite">
                {taxiRouteError && !taxiErrorField && <p role={taxiRouteError === 'unavailable' ? 'status' : 'alert'} className="text-sm text-slate-700 bg-sky-50 rounded-xl p-3">{taxiRouteError === 'unavailable' ? (differentProvinces?intercityText(lang):taxiUnavailableText(lang)) : taxiErrorText(lang, taxiRouteError)}</p>}
                {taxiRouteResult && !fareCalculation && <div className="grid grid-cols-2 gap-2 rounded-xl bg-sky-50 p-3 text-sm" aria-live="polite"><p>{page('distance')}<br /><strong>{taxiRouteResult.distanceKm.toLocaleString(lang,{maximumFractionDigits:1})} km</strong></p><p>{page('duration')}<br /><strong>~{taxiRouteResult.durationMinutes} min</strong></p></div>}
                {taxiRouteResult && fareCalculation && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="p-4 bg-sky-50 rounded-2xl border border-sky-100 space-y-2">
                      <div className="reference-estimate-title"><span>{taxiEstimateCopy[lang][0]}</span><img className="taxi-estimate-car" src="/photos/taxi-hero-cutout.webp" alt="" width="900" height="600" aria-hidden="true"/></div>
                      <span className="text-3xl font-black text-slate-900">
                        {taxiDetailsCopy[lang][1]} <bdi dir="ltr">{fareText(fareCalculation,lang)}</bdi>
                      </span>
                      <FareAssumptions quote={fareCalculation} lang={lang}/>
                      <TaxiConversion quote={fareCalculation} lang={lang}/>
                      {fareCalculation.minimumFare!==undefined&&<p className="taxi-minimum-note"><span>{taxiMinimumCopy[lang][0]} <strong>{new Intl.NumberFormat(lang,{style:'currency',currency:'TRY',maximumFractionDigits:2}).format(fareCalculation.minimumFare)}</strong></span><small>{taxiMinimumCopy[lang][1]}</small></p>}
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-sky-200/60 text-[12px]">
                        <div>
                          <span className="text-slate-400 block text-[10px]">{page('distance')}</span>
                          <bdi dir="ltr" className="font-bold text-slate-800">{routeSpan(taxiRouteResult.distances,lang)} km</bdi>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">{page('duration')}</span>
                          <bdi dir="ltr" className="font-bold text-slate-800">~{routeSpan(taxiRouteResult.durations,lang)} {lang==='tr'?'dk':'min'}</bdi>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {taxiRouteResult && (taxiRouteError==='unavailable' || referenceTaxiCity==='İstanbul') && taxiOriginCoords && taxiDestCoords && <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 px-4 font-semibold text-blue-700" onClick={()=>{
                  setTransitHandoff({origin:{label:taxiOriginText,lat:taxiOriginCoords.lat,lng:taxiOriginCoords.lng},destination:{label:taxiDestText,lat:taxiDestCoords.lat,lng:taxiDestCoords.lng}});
                  const originCity=publicCities.find(city=>city.name===referenceTaxiCity || (referenceTaxiCity==='Nevşehir' && city.slug==='cappadocia'));
                  navigateTo(sectionPath('transit')+(originCity?'?city='+originCity.slug:''));
                }}><BusFront size={18} aria-hidden="true"/>{fareCalculation?taxiCompareTransit[lang]:tr('transit')} <ArrowRight size={16} aria-hidden="true"/></button>}
                {taxiRouteResult && <details className="text-sm leading-relaxed text-slate-600"><summary className="min-h-11 cursor-pointer">{taxiDetailsCopy[lang][0]}</summary>
                  {fareCalculation && <><p>{fareCalculation.source}</p><MeterInfo lang={lang} quote={fareCalculation}/>{fareCalculation.sourceUrls?.map(url=><a key={url} className="block underline py-1" href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname} ↗</a>)}<p>{fareCalculation.verified?taxiDetailsCopy[lang][2]:taxiBudgetCopy[lang]}</p></>}
                  <p>{taxiMapKey(window.location.hostname,import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY,import.meta.env.VITE_GOOGLE_MAPS_PREVIEW_BROWSER_KEY)?taxiRouteNotice[lang]:taxiCalculationMapNotice[lang]}</p>
                </details>}
              </section>
              <div className="taxi-map-panel">
                <Suspense fallback={<PageLoading lang={lang}/>}>
                <SafeRouteMap
                  title={dict[lang].taxi}
                  originCoords={taxiOriginCoords}
                  destCoords={taxiDestCoords}
                  geometry={taxiRouteResult ? taxiRouteResult.geometry : null}
                  color="#087FFF"
                />
                </Suspense>
              </div>
            </div>
            <aside className="catalog-editorial-note"><a className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#087FFF] px-6 py-3 font-bold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700" href="https://www.bitaksi.com/home" target="_blank" rel="noopener noreferrer">🚕 {directoryText(lang, 3)} ↗</a><p className="mt-2">{directoryText(lang, 4)}</p></aside>

            <SearchGuide path={browserPath} lang={lang}/>
          </main>
        )}

        {/* ====================================================================
            PAGE 4: TOPLU TAŞIMA (TRANSIT - DÜZELTİLDİ VE AKTİF)
        ==================================================================== */}
        {activeTab === 'transit' && <Suspense fallback={<PageLoading lang={lang}/>}><TransitPlanner lang={lang} initialCity={selectedCityName} destination={readVenueDestination(browserQuery)} onCityChange={city=>updateLocationQuery({city:destinationSlug(city),to:null,toLat:null,toLng:null,toPlaceId:null})}/></Suspense>}

        {/* ====================================================================
            PAGE 5: EXCHANGE (CANLI KURLAR + YAKINLARDAKİ DÖVİZCİLER - DÜZELTİLDİ)
        ==================================================================== */}
        {activeTab === 'currency' && (
          <main className="exchange-page">
            <CurrencyRates lang={lang} city={discoveryCity(browserQuery,selectedCityName)} guide={<SearchGuide path={browserPath} lang={lang}/>} nearby={<NearbyPlaces key={`exchange:${searchQuery}`} kind="exchange" lang={lang} center={{ lat: currentCityInfo.lat, lng: currentCityInfo.lng }} cityName={currentCityInfo.name} showAreaMap />} />
          </main>
        )}

        {/* ====================================================================
            PAGE 6: CITIES & WEATHER
        ==================================================================== */}
        {activeTab === 'city' && (
          <main className="reference-page reference-city city-guide-page mx-auto px-4 sm:px-6 pb-12">
            <div className="city-guide-picker" aria-label={tr('cityWeather')}>
              {publicCities.map(({name:cname}) => (
                <button
                  key={cname}
                  aria-pressed={selectedCityName===cname}
                  onClick={() => navigateTo(cityPath(cname))}
                  className={`shrink-0 whitespace-nowrap px-4 py-1.5 rounded-xl text-[12px] font-bold cursor-pointer transition-all ${
                    selectedCityName === cname ? 'bg-[#087FFF] text-white shadow-sm' : 'bg-white border border-sky-100 text-slate-600 hover:bg-sky-50'
                  }`}
                >
                  {selectedCityName===cname&&<MapPin size={15} aria-hidden="true"/>}{cityDisplayName(cname,lang)}
                </button>
              ))}
            </div>

            <div className="city-photo-banner city-guide-hero relative overflow-hidden text-white">
              <CityArtwork city={selectedCityName} lang={lang} hero className="absolute inset-0 w-full h-full object-cover" />
              <div className="city-guide-shade absolute inset-0" />
              <div className="city-guide-heading relative z-10"><span className="city-guide-eyebrow">{(cityGuideDesignCopy[lang]??cityGuideDesignCopy.en)[0]}</span>
                <h1 className="text-3xl font-black">{cityDisplayName(currentCityInfo.name,lang)}</h1>
                <p className="text-[13px] text-slate-200">{currentCityInfo.tagline}</p>
              </div>
            </div>

            <nav className="reference-city-nav" aria-label={currentCityInfo.name}>
 {([{tab:'experiences',label:tr('activities'),icon:CalendarDays},{tab:'stay',label:tr('hotels'),icon:Hotel},{tab:'food',label:tr('dining'),icon:Utensils},{tab:'tours',label:toursLabel(lang),icon:Compass},{tab:'transit',label:tr('transit'),icon:BusFront},{tab:'safety',label:page('safety'),icon:ShieldCheck}] as const).map(item=><button key={item.tab} onClick={()=>setActiveTab(item.tab)}><item.icon size={23} aria-hidden="true"/><span>{item.label}</span></button>)}
 </nav>


            <div className="city-guide-info">
              <WeatherCard lat={currentCityInfo.lat} lng={currentCityInfo.lng} cityName={currentCityInfo.name} lang={lang} />
              <div className="city-guide-transit">
                <BusFront className="city-guide-transit-icon" aria-hidden="true"/><span className="text-[12px] font-bold text-slate-500 uppercase tracking-wider block">{page('cityTransport')}</span>
                <p className="text-sm text-slate-700">{cityTransportText(selectedCityName,lang,currentCityInfo.localTip)}</p>

                <button onClick={() => setActiveTab('transit')} className="px-4 py-2 bg-sky-50 text-sky-800 rounded-xl text-sm font-bold">{tr('transit')} <ArrowRight size={16} aria-hidden="true"/></button>
              </div>
            </div>

            <section className="city-guide-highlights">
              <div className="flex items-center gap-2 mb-4">

                <h2 className="font-extrabold text-[16px] text-slate-900">{page('miss')} {cityDisplayName(currentCityInfo.name,lang)}</h2><button className="city-guide-more" onClick={()=>setActiveTab('experiences')}>{(cityGuideDesignCopy[lang]??cityGuideDesignCopy.en)[1]} <ArrowRight size={16}/></button>
              </div>
              <div className="city-guide-highlights-grid">
                {currentCityInfo.highlights.map((highlight,index) => {
                  const name=regionalCity?.places[index]??citiesTr[selectedCityName as keyof typeof citiesTr]?.highlights[index]?.name??highlight.name;
                  const href=cityHighlightHref(selectedCityName,name,lang);
                  const detail=highlight.detail||highlightDescription(selectedCityName,name,lang);
                  return (
                  <article key={highlight.name} className="city-guide-place"><CityHighlightPhoto city={destinationSlug(selectedCityName)} index={index} name={highlight.name} lang={lang}/><div>
                    <h3><a href={href} onClick={event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();navigateTo(href);}}}>{highlight.name}<ArrowRight size={17} aria-hidden="true"/></a></h3>
                    {detail&&<p className="text-[11px] leading-relaxed text-slate-600 mt-1">{detail}</p>}
                  </div></article>
                )})}
              </div>
            </section>

            <div className="city-guide-practical"><Suspense fallback={<PageLoading lang={lang}/>}><TransportCardGuide city={selectedCityName} lang={lang} /><CityWalkGuide city={selectedCityName} lang={lang}/></Suspense></div>

          </main>
        )}

        {/* ====================================================================
            PAGE 7: OTELLER (HOTELS)
        ==================================================================== */}
        {activeTab === 'stay' && (
          <main className="place-directory directory-hotels">
            <NearbyPlaces key={`hotels-discovery:${searchQuery}`} kind="essential" fixedCategory="hotel" lang={lang} center={{lat:currentCityInfo.lat,lng:currentCityInfo.lng}} cityName={currentCityInfo.name} />
            {!new URLSearchParams(browserQuery).has('place')&&<SearchGuide path={browserPath} lang={lang}/>}
          </main>
        )}

        {/* ====================================================================
            PAGE 8: YEME & İÇME (DINING)
        ==================================================================== */}
        {activeTab === 'food' && (
          <main className="place-directory directory-restaurants">
            <NearbyPlaces key={`restaurants-discovery:${searchQuery}`} kind="essential" fixedCategory="restaurant" lang={lang} center={{lat:currentCityInfo.lat,lng:currentCityInfo.lng}} cityName={currentCityInfo.name} />
            {!new URLSearchParams(browserQuery).has('place')&&<SearchGuide path={browserPath} lang={lang}/>}
          </main>
        )}

        {/* ====================================================================
            PAGE 9: AKTİVİTELER (ACTIVITIES)
        ==================================================================== */}
        {activeTab === 'experiences' && (
          <main className="place-directory directory-activities">
            <NearbyPlaces key={`activities-discovery:${searchQuery}`} kind="essential" fixedCategory="activity" initialCategory={activityCategory === 'Cinema' ? 'cinema' : activityCategory === 'Museum & Culture' ? 'museum' : activityCategory === 'Entertainment' ? 'entertainment' : 'activity'} lang={lang} center={{lat:currentCityInfo.lat,lng:currentCityInfo.lng}} cityName={currentCityInfo.name} />
            {!new URLSearchParams(browserQuery).has('place')&&<SearchGuide path={browserPath} lang={lang}/>}
          </main>
        )}

        {activeTab === 'tours' && <main className="tours-page"><Suspense fallback={<PageLoading lang={lang}/>}><ViatorTours key={`${lang}:${browserQuery}`} lang={lang} placesLabel={page('activitiesTitle')} initialQuery={searchQuery} hasCity={Boolean(queryCity)} initialCity={queryCity?.slug}/></Suspense></main>}

        {/* ====================================================================
            PAGE 10: NEAR ME
        ==================================================================== */}
        {activeTab === 'nearme' && (
          <main className="nearby-page mx-auto px-4 sm:px-6 pb-12">
            {!new URLSearchParams(browserQuery).has('place')&&<NearMeHero lang={lang}/>}
            <NearbyPlaces discoveryLayout key={`nearby:${searchQuery}`} kind="essential" lang={lang} center={{ lat: currentCityInfo.lat, lng: currentCityInfo.lng }} cityName={currentCityInfo.name} />
            {!new URLSearchParams(browserQuery).has('place')&&<div className="mt-6"><SearchGuide path={browserPath} lang={lang}/></div>}
          </main>
        )}

        {/* ====================================================================
            PAGE 10B: SAFETY — SEPARATE FROM STAY / ACTIVITIES
        ==================================================================== */}
        {activeTab === 'safety' && (
          <main className="reference-page reference-safety max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-24">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900">{page('safety')}</h1>
              <p className="text-[13px] text-slate-500">{page('safetySub')}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: '🚨', title: page('emergencyTitle'), detail: page('emergencyText'), action: '112', href: 'tel:112' },
                { icon: '🚕', title: tr('taxi'), detail: page('taxiSafety'), action: tr('taxi'), tab: 'taxi' },
                { icon: '📍', title: page('useful'), detail: page('usefulText'), action: tr('nearMe'), tab: 'nearme' }
              ].map((item) => (
                <article key={item.title} className="p-5 bg-white border border-sky-100 rounded-2xl shadow-sm space-y-3">
                  <span className="reference-emoji" aria-hidden="true">{item.icon}</span>
                  <h2 className="font-extrabold text-slate-900">{item.title}</h2>
                  <p className="text-[12px] leading-relaxed text-slate-600">{item.detail}</p>
                  {item.href ? <div className="flex flex-wrap items-center gap-2">
                    <a href={item.href} className="inline-flex min-h-11 items-center px-4 rounded-xl bg-red-600 text-white text-sm font-bold">{item.action}</a>
                    <Suspense fallback={null}><EmergencyCardLink lang={lang}/></Suspense>
                  </div> : <button onClick={() => setActiveTab(item.tab as 'taxi' | 'nearme')} className="px-3 py-2 rounded-xl bg-[#087FFF] text-white text-[12px] font-bold cursor-pointer">{item.action}</button>}
                </article>
              ))}
            </div>
            <Suspense fallback={<PageLoading lang={lang}/>}><SafetyTips lang={lang}/></Suspense>
         </main>
        )}

        {/* ====================================================================
            PAGE 11: ROLE-PROTECTED ADMIN CMS
        ==================================================================== */}
        {activeTab === 'admin' && authLoading && <PageLoading lang={lang}/>}
        {activeTab === 'admin' && authError && !authModalOpen && <p role="alert" className="text-center text-red-700">{authError}</p>}
        {activeTab === 'admin' && !authLoading && !isStaff && <main className="max-w-xl mx-auto p-6 my-8 rounded-2xl bg-white border border-sky-100 space-y-4">
          <h1 className="text-xl font-bold">{authCopy[lang][0]}</h1>
          <p>{accessError?accessRecoveryCopy[lang].error:authCopy[lang][session?8:1]}</p>
          {accessError&&<button type="button" onClick={retryAccess} className="bg-sky-700 text-white rounded-xl px-5 py-3">{accessRecoveryCopy[lang].retry}</button>}
          {session?<button type="button" disabled={authBusy} onClick={()=>void leaveAccount()} className="rounded-xl px-5 py-3">{accessRecoveryCopy[lang].signOut}</button>
            :!accessError&&<button onClick={()=>setAuthModalOpen(true)} className="bg-sky-600 text-white rounded-xl px-5 py-3">{footerCopy[lang].signIn}</button>}</main>}

      </div>

      </div>
      {authModalOpen && !isStaff && (
        <AccessibleDialog label={authCopy[lang][0]} onClose={closeSignIn}>
          <form onSubmit={event=>{event.preventDefault();void submitSignIn();}} className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#087FFF] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-[17px] text-slate-900">{footerCopy[lang].signIn}</h3>
              <p className="text-[12px] text-slate-500">{authCopy[lang][1]}</p>
            </div>
            <input
              type="email" required aria-label={authCopy[lang][2]} autoComplete="username" autoFocus value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder={authCopy[lang][2]}
              className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-[13px] focus:outline-none focus:border-[#087FFF]"
            />
            <input type="password" required aria-label={authCopy[lang][3]} autoComplete="current-password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder={authCopy[lang][3]} className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-[13px] focus:outline-none focus:border-[#087FFF]" />
            {authError && <p role="alert" className="text-[12px] text-red-600">{authError}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={authBusy} onClick={closeSignIn} className="flex-1 h-11 bg-slate-100 text-slate-600 font-bold rounded-xl text-[12px]">{authCopy[lang][4]}</button>
              <button
                disabled={authBusy}
                type="submit"
                className="flex-1 h-11 bg-[#087FFF] hover:bg-[#0284C7] text-white font-bold rounded-xl text-[12px]"
              >
                {authBusy ? authCopy[lang][5] : footerCopy[lang].signIn}
              </button>
            </div>
          </form>
        </AccessibleDialog>
      )}

      {/* FOOTER */}
      <footer className="border-t border-sky-100 bg-white py-6 px-6 mt-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-slate-500">
          <div className="space-y-0.5 text-center sm:text-left">
            <div className="font-bold text-[#0A2540] flex items-center gap-1.5 justify-center sm:justify-start">
              SafeInTürkiye 2026
              <button onClick={() => isStaff?setActiveTab('admin'):setAuthModalOpen(true)} title={isStaff?'CMS Studio':footerCopy[lang].signIn} className="text-slate-300 hover:text-[#087FFF] cursor-pointer">
                <Lock className="w-3 h-3" />
              </button>
            </div>
            <img src={siteLogo} alt="SafeInTürkiye" className="w-48 h-auto object-contain mx-auto sm:mx-0 my-3" />
            <p>{footerCopy[lang].source}</p><PhotoCredits lang={lang} section={sectionPath(activeTab).slice(1)} />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-[#0064b7]">
            <a href={localizePath('/privacy',lang)} className="underline">{footerCopy[lang].privacy}</a>
            <span>•</span>
            <a href={localizePath('/terms',lang)} className="underline">{footerCopy[lang].terms}</a>
            <a href={localizePath('/about',lang)} className="underline">{siteInformation[lang].labels[2]}</a>
            <a href={localizePath('/contact',lang)} className="underline">{siteInformation[lang].labels[3]}</a>
            <span>•</span>
            <span>{footerCopy[lang].rights}</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
