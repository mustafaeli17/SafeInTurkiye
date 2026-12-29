import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SafeAiMealBudget } from '../components/SafeAiMealBudget'
import { mealBudget } from '../services/safeAiMealBudget'

describe('local meal budget', () => {
  it.each([
    ['I have only ten pounds, what can I eat in Taksim?', '10 GBP to TRY'],
    ['Can I get lunch in Taksim for £10?', '10 GBP to TRY'],
    ['What food can I try with $12.50?', '12.5 USD to TRY'],
    ['Any restaurants for fifteen euros in Taksim?', '15 EUR to TRY'],
    ['What can I eat for twenty dollars?', '20 USD to TRY'],
    ['Taksim’de 10 sterlin ile ne yiyebilirim?', '10 GBP to TRY'],
    ['10 sterlinim var, Taksim’de ne yiyebilirim?', '10 GBP to TRY'],
    ['Taksim’de 20 dolarla nerede yemek yerim?', '20 USD to TRY'],
    ['Taksim’de 10 avroyla ne yiyebilirim?', '10 EUR to TRY'],
    ['Was kann ich in Taksim für 10 € essen?', '10 EUR to TRY'],
    ['Que manger à Taksim avec 12,50 euros ?', '12.5 EUR to TRY'],
    ['¿Qué puedo comer en Taksim por 10 dólares?', '10 USD to TRY'],
    ['Что можно поесть на Таксим за 10 фунтов?', '10 GBP to TRY'],
    ['ماذا يمكنني أن آكل في تقسيم مقابل ١٠ دولارات؟', '10 USD to TRY'],
    ['我在塔克西姆有１０英镑，可以吃什么？', '10 GBP to TRY'],
  ])('converts only the meal budget in %s', (text, conversion) => {
    expect(mealBudget(text)).toBe(conversion)
  })

  it.each([
    'How much is ten pounds?', 'Taksim Hotel Istanbul', 'Where can I eat in Taksim?',
    'Food for 10', 'What can I eat for £0?', 'What can I eat for -£10?',
    'Lunch for 10 to 15 dollars?', 'Can I eat with ten pounds and five euros?',
    'Food for £15 and $15', 'Food budget for 4 people is £30', 'Dinner for twenty five pounds',
    'Dinner for thirty five pounds', 'Dinner for two 100 dollar bills',
    'I want to lose ten pounds. What can I eat?', 'I have a £10 allergy medicine. Can I eat?',
    'Taksim restaurants for £10 or £20?', 'Where can I eat for three quarters of ten pounds?',
    'Dinner for £10.000', 'Lunch for £10,50,00', 'What can I eat with 20 Egyptian pounds?',
    'Is there a seafood restaurant by the water under £10?',
    'Need food for 10 Canadian dollars', 'Lunch for one thousand pounds',
    'Cost of a taxi to my restaurant for £10?', 'Book a hotel with breakfast for £60',
    'I paid £10 for food and lost my card', 'Emergency, £10 for food',
    'I have a food allergy and £10', 'I bought ten pounds of food', '10 pounds of meat to eat',
    'Dinner £10 at mail@example.org', 'Lunch for ten pounds' + 'x'.repeat(301),
  ])('does not infer an amount for %s', text => {
    expect(mealBudget(text)).toBeUndefined()
  })

  it.each([
    ['en', 'lentil'], ['tr', 'mercimek'], ['de', 'Linsen'], ['fr', 'lentilles'],
    ['es', 'lentejas'], ['ru', 'чечевич'], ['ar', 'عدس'], ['zh', '扁豆'],
  ] as const)('shows a localized suggestion and waits for verified TRY data in %s', (lang, food) => {
    const html = renderToStaticMarkup(<SafeAiMealBudget lang={lang} conversion="10 GBP to TRY"/>)
    expect(html).toContain(food)
    expect(html).toContain('10 GBP → TL')
    expect(html).toContain('role="status"')
    expect(html).not.toContain('≈')
  })
})
