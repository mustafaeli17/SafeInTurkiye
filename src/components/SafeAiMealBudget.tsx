import type { SearchLanguage } from '../lib/searchLocales'
import { SafeAiCurrency } from './SafeAiCurrency'

const suggestion: Record<SearchLanguage, string> = {
  en: 'For a lighter meal, look for lentil soup (mercimek çorbası) at a local eatery. Check the menu price before ordering to see if it fits your budget.',
  tr: 'Hafif bir öğün için esnaf lokantasında mercimek çorbası deneyebilirsin. Bütçene uyup uymadığını görmek için sipariş vermeden önce menüdeki fiyatı kontrol et.',
  de: 'Für eine kleine Mahlzeit kannst du in einem lokalen Imbiss nach Linsensuppe (mercimek çorbası) fragen. Schau vor der Bestellung auf die Speisekarte, ob der Preis in dein Budget passt.',
  fr: 'Pour un repas léger, essayez une soupe de lentilles (mercimek çorbası) dans une petite cantine. Vérifiez le prix sur la carte avant de commander pour respecter votre budget.',
  es: 'Para comer algo ligero, busca sopa de lentejas (mercimek çorbası) en una fonda local. Antes de pedir, comprueba si el precio de la carta se ajusta a tu presupuesto.',
  ru: 'Для лёгкого обеда в местном кафе можно взять чечевичный суп (mercimek çorbası). Перед заказом проверь цену в меню, чтобы уложиться в бюджет.',
  ar: 'لوجبة خفيفة، جرّب شوربة العدس (mercimek çorbası) في مطعم شعبي. تحقّق من السعر في القائمة قبل الطلب لتعرف إن كان يناسب ميزانيتك.',
  zh: '想简单吃点，可以在当地小餐馆找一碗扁豆汤（mercimek çorbası）。点餐前先看看菜单上的价格是否在预算内。',
}

export function SafeAiMealBudget({ lang, conversion }: { lang: SearchLanguage; conversion: string }) {
  return <>
    <p>{suggestion[lang]}</p>
    <SafeAiCurrency lang={lang} question={conversion}/>
  </>
}
