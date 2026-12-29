import type { SearchLanguage } from '../lib/searchLocales'
type Labels = {guide:string; generated:string; consent:string; blocked:string}
export const visitorNotice:Record<SearchLanguage,string> = {
  tr:'Gönderdiğinde kötüye kullanımı önlemek için geçici bir çerez kullanırız.',
  en:'When you send, we use a temporary cookie to prevent abuse.',
  de:'Beim Senden verwenden wir ein kurzlebiges Cookie, um Missbrauch zu verhindern.',
  fr:'À l’envoi, nous utilisons un cookie temporaire pour prévenir les abus.',
  es:'Al enviar la pregunta, usamos una cookie temporal para evitar abusos.',
  ru:'При отправке вопроса мы используем временный файл cookie для защиты от злоупотреблений.',
  ar:'عند الإرسال نستخدم ملف تعريف ارتباط مؤقتًا لمنع إساءة الاستخدام.',
  zh:'发送时，我们会使用临时 Cookie 来防止滥用。',
}
export const visitorConsent: Record<SearchLanguage, {
  notice: string
  allow: string
  active: string
  revoke: string
  decline: string
  reconsider: string
}> = {
  tr: {
    notice: 'İznin bu sekmede en fazla bir saat geçerli. Bu soruyu ve sonraki uygun sorularını seçtiğin dille birlikte otomatik olarak OpenAI’a göndeririz. Sohbet geçmişini paylaşmayız. Lütfen kişisel bilgi yazma.',
    allow: 'İzin ver ve gönder',
    active: 'OpenAI izni açık',
    revoke: 'İzni kaldır',
    decline: 'Rehberle devam et',
    reconsider: 'OpenAI seçeneğini göster',
  },
  en: {
    notice: 'For up to one hour in this tab, we’ll automatically send this question and any later eligible questions to OpenAI along with your language. We won’t share your chat history. Please leave out personal details.',
    allow: 'Allow and send',
    active: 'OpenAI enabled',
    revoke: 'Turn off',
    decline: 'Use guide only',
    reconsider: 'Show OpenAI option',
  },
  de: {
    notice: 'Deine Zustimmung gilt in diesem Tab höchstens eine Stunde. Wir senden diese und weitere geeignete Fragen sowie die gewählte Sprache automatisch an OpenAI. Deinen Chatverlauf teilen wir nicht. Bitte gib keine persönlichen Daten an.',
    allow: 'Erlauben und senden',
    active: 'OpenAI aktiviert',
    revoke: 'Deaktivieren',
    decline: 'Nur Reiseführer nutzen',
    reconsider: 'OpenAI-Option anzeigen',
  },
  fr: {
    notice: 'Votre accord vaut pour cet onglet pendant une heure au maximum. Nous envoyons automatiquement à OpenAI cette question, les questions suivantes admissibles et la langue choisie. Nous ne transmettons pas l’historique du chat. Évitez les données personnelles.',
    allow: 'Autoriser et envoyer',
    active: 'OpenAI activé',
    revoke: 'Désactiver',
    decline: 'Utiliser le guide seul',
    reconsider: 'Afficher l’option OpenAI',
  },
  es: {
    notice: 'Tu permiso dura hasta una hora en esta pestaña. Enviamos automáticamente a OpenAI esta pregunta y las siguientes que cumplan los requisitos, junto con tu idioma. No compartimos tu historial. Evita incluir datos personales.',
    allow: 'Permitir y enviar',
    active: 'OpenAI activado',
    revoke: 'Desactivar',
    decline: 'Usar solo la guía',
    reconsider: 'Mostrar la opción de OpenAI',
  },
  ru: {
    notice: 'Разрешение действует в этой вкладке не более часа. Мы автоматически отправляем в OpenAI этот вопрос и следующие подходящие вопросы вместе с указанием языка. Историю чата не передаём. Не указывайте личные данные.',
    allow: 'Разрешить и отправить',
    active: 'OpenAI включён',
    revoke: 'Отключить',
    decline: 'Только путеводитель',
    reconsider: 'Показать вариант с OpenAI',
  },
  ar: {
    notice: 'يسري إذنك في علامة التبويب هذه لمدة ساعة كحد أقصى. نرسل هذا السؤال والأسئلة اللاحقة التي تستوفي الشروط تلقائيًا إلى OpenAI مع اللغة التي اخترتها. لا نشارك سجل المحادثة. يُرجى عدم إدخال معلومات شخصية.',
    allow: 'السماح والإرسال',
    active: 'الإذن باستخدام OpenAI مفعّل',
    revoke: 'إلغاء الإذن',
    decline: 'استخدام الدليل فقط',
    reconsider: 'عرض خيار OpenAI',
  },
  zh: {
    notice: '授权仅在此标签页内有效，最长一小时。我们会将本次问题和后续符合条件的问题连同你选择的语言自动发送给 OpenAI。我们不会发送聊天记录。请勿填写个人信息。',
    allow: '允许并发送',
    active: '已启用 OpenAI',
    revoke: '撤销授权',
    decline: '仅使用指南',
    reconsider: '显示 OpenAI 选项',
  },
}
export const pilotCopy:Record<SearchLanguage,Labels> = {
  tr:{guide:'Rehber modu',generated:'OpenAI ile hazırlanan yanıt',
    consent:'Yalnız bu soruyu ve dilini OpenAI’a gönder. Kişisel bilgi ekleme.',
    blocked:'Yapay zekâ yanıtı alınamadı. Rehber modunda devam edebilirsin.'},
  en:{guide:'Guide mode',generated:'Answer generated with OpenAI',
    consent:'Send only this question and its language to OpenAI. Leave out personal details.',
    blocked:'No AI answer is available. You can continue in guide mode.'},
  de:{guide:'Reiseführer-Modus',generated:'Mit OpenAI erstellte Antwort',
    consent:'Nur diese Frage und ihre Sprache an OpenAI senden. Keine persönlichen Daten angeben.',
    blocked:'Keine KI-Antwort verfügbar. Der Reiseführer bleibt verfügbar.'},
  fr:{guide:'Mode guide',generated:'Réponse générée avec OpenAI',
    consent:'Envoyer uniquement cette question et sa langue à OpenAI. Évitez les données personnelles.',
    blocked:'Aucune réponse IA disponible. Vous pouvez continuer en mode guide.'},
  es:{guide:'Modo guía',generated:'Respuesta generada con OpenAI',
    consent:'Enviar solo esta pregunta y su idioma a OpenAI. No incluyas datos personales.',
    blocked:'No hay respuesta de IA disponible. Puedes continuar en modo guía.'},
  ru:{guide:'Режим путеводителя',generated:'Ответ подготовлен с помощью OpenAI',
    consent:'Отправить в OpenAI только этот вопрос и его язык. Не указывайте личные данные.',
    blocked:'Ответ ИИ недоступен. Вы можете продолжить в режиме путеводителя.'},
  ar:{guide:'وضع الدليل',generated:'إجابة بمساعدة OpenAI',
    consent:'إرسال هذا السؤال ولغته فقط إلى OpenAI. لا تُدرج معلومات شخصية.',
    blocked:'تعذّر الحصول على إجابة بالذكاء الاصطناعي. يمكنك متابعة استخدام الدليل.'},
  zh:{guide:'指南模式',generated:'由 OpenAI 生成的回答',
    consent:'仅将此问题和语言发送给 OpenAI。请勿提供个人信息。',
    blocked:'目前无法获取 AI 回答。你可以继续使用指南模式。'},
}
