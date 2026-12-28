import type { SearchLanguage } from '../lib/searchLocales'

// Each action applies only to the visible, unmatched question.
export const trialCopy: Record<SearchLanguage, [string, string, string, string]> = {
  tr: ['Yalnız bu soruyu ve dilini OpenAI’a göndererek rehberdeki konuyu bulabilirsin. Kişisel bilgi paylaşma.', 'Bu soruyu OpenAI’a gönder', 'Windows’ta “Safe AI | Yerel deneme” penceresini kontrol et. Görünmüyorsa Alt+Tab ile aç. Anahtarı sohbete yazma.', 'Konuyu OpenAI eşleştirdi. Yanıt SafeInTürkiye rehberinden.'],
  en: ['Send only this question and its language to OpenAI to find a guide topic. Leave out personal details.', 'Send this question to OpenAI', 'Look for the Safe AI confirmation window in Windows. Use Alt+Tab if needed. Never paste your key into chat.', 'OpenAI matched the topic. The answer comes from the SafeInTürkiye guide.'],
  de: ['Nur diese Frage und ihre Sprache an OpenAI senden, um ein passendes Thema zu finden. Keine persönlichen Daten angeben.', 'Diese Frage an OpenAI senden', 'Prüfe das Safe AI-Fenster unter Windows. Du findest es mit Alt+Tab. Gib den Schlüssel nie im Chat ein.', 'OpenAI hat das Thema zugeordnet. Die Antwort stammt aus dem SafeInTürkiye-Reiseführer.'],
  fr: ['Envoyez uniquement cette question et sa langue à OpenAI pour trouver le sujet du guide. Évitez les données personnelles.', 'Envoyer cette question à OpenAI', 'Vérifiez la fenêtre Safe AI sous Windows. Utilisez Alt+Tab si nécessaire. Ne collez jamais la clé dans le chat.', 'OpenAI a identifié le sujet. La réponse provient du guide SafeInTürkiye.'],
  es: ['Envía solo esta pregunta y su idioma a OpenAI para encontrar el tema de la guía. No incluyas datos personales.', 'Enviar esta pregunta a OpenAI', 'Busca la ventana de Safe AI en Windows con Alt+Tab. No pegues la clave en el chat.', 'OpenAI identificó el tema. La respuesta procede de la guía de SafeInTürkiye.'],
  ar: ['أرسل هذا السؤال ولغته فقط إلى OpenAI للعثور على موضوع في الدليل. لا تذكر معلومات شخصية.', 'إرسال هذا السؤال إلى OpenAI', 'ابحث عن نافذة Safe AI في Windows باستخدام Alt+Tab. لا تلصق المفتاح في المحادثة.', 'حدّد OpenAI الموضوع. الإجابة من دليل SafeInTürkiye.'],
  ru: ['Чтобы найти тему путеводителя, отправьте в OpenAI только этот вопрос и его язык. Не указывайте личные данные.', 'Отправить этот вопрос в OpenAI', 'Откройте окно Safe AI в Windows с помощью Alt+Tab. Не вставляйте ключ в чат.', 'Тему определил OpenAI. Ответ взят из путеводителя SafeInTürkiye.'],
  zh: ['仅将此问题和语言发送给 OpenAI，以匹配指南中的主题。请勿提供个人信息。', '将此问题发送给 OpenAI', '请在 Windows 中查看 Safe AI 确认窗口。可按 Alt+Tab 切换。请勿在聊天中粘贴密钥。', '主题由 OpenAI 匹配，答案来自 SafeInTürkiye 指南。'],
}

export const reviewIncomplete: Record<SearchLanguage, string> = {
  tr: 'Windows onayı tamamlanmadı. Soru OpenAI’a gönderilmedi. Düğmeyle pencereyi yeniden açabilirsin.',
  en: 'Windows confirmation was incomplete. Nothing was sent to OpenAI. Use the button to reopen the window.',
  de: 'Keine Bestätigung in Windows. Es wurde nichts an OpenAI gesendet. Die Schaltfläche öffnet das Fenster erneut.',
  fr: 'Confirmation Windows inachevée. Rien n’a été envoyé à OpenAI. Utilisez le bouton pour rouvrir la fenêtre.',
  es: 'Falta la confirmación de Windows. No se envió nada a OpenAI. Pulsa el botón para volver a abrir la ventana.',
  ar: 'لم يكتمل التأكيد في Windows. لم يُرسل شيء إلى OpenAI. اضغط على الزر لفتح النافذة من جديد.',
  ru: 'Подтверждение в Windows не получено. В OpenAI ничего не отправлено. Нажмите кнопку, чтобы снова открыть окно.',
  zh: 'Windows 确认未完成。未向 OpenAI 发送任何内容。点击按钮可重新打开窗口。',
}

export const guideOnlyNotice: Record<SearchLanguage, string> = {
  tr: 'Şu an yalnızca kayıtlı rehber yanıtları açık. Aşağıdaki sorulara ücretsiz göz atabilirsin.',
  en: 'Only saved guide answers are available right now. Browse the questions below for free.',
  de: 'Zurzeit sind nur gespeicherte Antworten verfügbar. Die Fragen unten kannst du kostenlos lesen.',
  fr: 'Seules les réponses du guide sont disponibles pour le moment. Consultez gratuitement les questions ci-dessous.',
  es: 'Por ahora solo están disponibles las respuestas de la guía. Consulta gratis las preguntas de abajo.',
  ar: 'تتوفر حاليًا إجابات الدليل المحفوظة فقط. يمكنك تصفح الأسئلة أدناه مجانًا.',
  ru: 'Сейчас доступны только готовые ответы путеводителя. Вопросы ниже можно посмотреть бесплатно.',
  zh: '目前仅提供指南中已有的答案。你可以免费查阅下方的问题。',
}

type GuideCopy = {
  title: string; local: string; share: string; hint: string; send: string; loading: string
  private: string; unknown: string; unavailable: string; call: string; source: string
  examples: [string, string, string]
  tools: Record<'transit' | 'taxi' | 'currency' | 'nearme' | 'safety' | 'experiences' | 'food' | 'stay', string>
  answers: Record<'taxi' | 'pharmacy' | 'transit' | 'nearby', string>
}

export const guideCopy: Record<SearchLanguage, GuideCopy> = {
  tr: {
    title: 'Safe AI’a sor', local: 'Yerel rehber', hint: 'İstanbulkart nasıl alınır?', send: 'Sor', loading: 'Yanıt aranıyor…',
    share: 'Rehberde eşleşme bulunamazsa sorumu ve dilimi OpenAI’a gönder. Kişisel bilgi yazma.',
    private: 'Sorunu göndermedim. Kişisel bilgileri çıkarıp tekrar sor.',
    unknown: 'Bu konuda doğrulanmış bir yanıt bulamadım. Şehir veya konu belirterek tekrar sorabilir ya da aşağıdaki rehbere bakabilirsin.',
    unavailable: 'OpenAI’a şu an ulaşılamıyor. Aşağıdaki rehberi kullanabilirsin.',
    call: 'Acil yardım', source: 'Resmî kaynak',
    examples: ['İstanbulkart', 'Yakınımda eczane', 'Taksi ücreti'],
    tools: { transit: 'Toplu taşıma', taxi: 'Taksi ücreti hesapla', currency: 'Kurları karşılaştır', nearme: 'Yakınımda', safety: 'Güvenlik rehberi', experiences: 'Aktiviteler', food: 'Restoranlar', stay: 'Oteller' },
    answers: {
      taxi: 'Tahmini ücreti görmek için başlangıç ve varış noktalarını seç. Trafik, bekleme ve geçiş ücretleri toplamı değiştirebilir.',
      pharmacy: 'Eczane filtresini senin için seçtim. Şehir ve bölge seçerek ara veya istersen konumunu kullan. Gitmeden önce açık olduğunu telefonla doğrula.',
      transit: 'Toplu taşıma rehberinde şehrini seç. Hatları ve ulaşım kartlarını inceleyebilir, güncel seferler için işletmenin sitesine geçebilirsin.',
      nearby: 'Şehir veya bölge seçip aradığın yer türünü işaretle. Konumunu paylaşmadan da arama yapabilirsin.',
    },
  },
  en: {
    title: 'Ask Safe AI', local: 'Local guide', hint: 'Where to buy İstanbulkart?', send: 'Ask', loading: 'Finding an answer…',
    share: 'If there’s no local match, send my question and language to OpenAI. Leave out personal details.',
    private: 'Remove personal details and try again. Your question was not sent.',
    unknown: 'I couldn’t find a verified answer. Try naming a city or topic, or check the guide below.',
    unavailable: 'OpenAI is unavailable right now. You can still use the guide below.',
    call: 'Emergency', source: 'Official source',
    examples: ['İstanbulkart', 'Pharmacy near me', 'Taxi fare'],
    tools: { transit: 'Public transport', taxi: 'Estimate taxi fare', currency: 'Compare rates', nearme: 'Near me', safety: 'Safety guide', experiences: 'Activities', food: 'Restaurants', stay: 'Hotels' },
    answers: {
      taxi: 'Choose your start and destination for an estimate. Traffic, waiting time and tolls can change the total.',
      pharmacy: 'The pharmacy filter is ready. Choose a city and area or use your location. Call ahead to check opening hours.',
      transit: 'Choose a city in the transport guide for lines, travel cards and links to current operator schedules.',
      nearby: 'Choose a city or area and a category. You can search without sharing your location.',
    },
  },
  de: {
    title: 'Safe AI fragen', local: 'Lokaler Reiseführer', hint: 'Wo gibt’s die İstanbulkart?', send: 'Fragen', loading: 'Suche nach einer Antwort…',
    share: 'Wenn es keinen lokalen Treffer gibt, meine Frage und Sprache an OpenAI senden. Keine persönlichen Daten eingeben.',
    private: 'Bitte persönliche Daten entfernen. Die Frage wurde nicht gesendet.',
    unknown: 'Keine geprüfte Antwort gefunden. Nenne eine Stadt oder ein Thema oder nutze den Ratgeber unten.',
    unavailable: 'OpenAI ist gerade nicht erreichbar. Der Ratgeber unten bleibt verfügbar.',
    call: 'Notruf', source: 'Offizielle Quelle',
    examples: ['İstanbulkart', 'Apotheke in der Nähe', 'Taxikosten'],
    tools: { transit: 'Nahverkehr', taxi: 'Taxikosten schätzen', currency: 'Kurse vergleichen', nearme: 'In der Nähe', safety: 'Sicherheitstipps', experiences: 'Aktivitäten', food: 'Restaurants', stay: 'Hotels' },
    answers: {
      taxi: 'Wähle Start und Ziel für eine Schätzung. Verkehr, Wartezeiten und Maut können den Preis verändern.',
      pharmacy: 'Der Apothekenfilter ist ausgewählt. Wähle eine Stadt und ein Gebiet oder nutze deinen Standort. Prüfe die Öffnungszeiten telefonisch.',
      transit: 'Wähle im Nahverkehrsführer eine Stadt für Linien, Fahrkarten und aktuelle Fahrpläne der Betreiber.',
      nearby: 'Wähle eine Stadt oder ein Gebiet und eine Kategorie. Die Standortfreigabe ist freiwillig.',
    },
  },
  fr: {
    title: 'Demander à Safe AI', local: 'Guide local', hint: 'Où acheter l’İstanbulkart ?', send: 'Envoyer', loading: 'Recherche en cours…',
    share: 'Si le guide ne trouve rien, envoyer ma question et ma langue à OpenAI. Évitez les données personnelles.',
    private: 'Retirez les données personnelles et réessayez. La question n’a pas été envoyée.',
    unknown: 'Aucune réponse vérifiée trouvée. Précisez une ville ou un sujet, ou consultez le guide ci-dessous.',
    unavailable: 'OpenAI est indisponible. Le guide ci-dessous reste accessible.',
    call: 'Urgences', source: 'Source officielle',
    examples: ['İstanbulkart', 'Pharmacie à proximité', 'Tarif du taxi'],
    tools: { transit: 'Transports', taxi: 'Estimer le tarif', currency: 'Comparer les taux', nearme: 'À proximité', safety: 'Conseils de sécurité', experiences: 'Activités', food: 'Restaurants', stay: 'Hôtels' },
    answers: {
      taxi: 'Choisissez le départ et l’arrivée pour une estimation. Trafic, attente et péages peuvent modifier le total.',
      pharmacy: 'Le filtre pharmacie est sélectionné. Choisissez une ville et un quartier ou utilisez votre position. Vérifiez les horaires par téléphone.',
      transit: 'Choisissez une ville pour consulter les lignes, les cartes de transport et les horaires sur le site de l’opérateur.',
      nearby: 'Choisissez une ville ou un quartier et une catégorie. Le partage de position est facultatif.',
    },
  },
  es: {
    title: 'Pregunta a Safe AI', local: 'Guía local', hint: '¿Dónde compro una İstanbulkart?', send: 'Preguntar', loading: 'Buscando respuesta…',
    share: 'Si no hay coincidencias, enviar mi pregunta y mi idioma a OpenAI. Evita los datos personales.',
    private: 'Quita los datos personales e inténtalo de nuevo. La pregunta no se ha enviado.',
    unknown: 'No encontré una respuesta verificada. Indica una ciudad o un tema, o consulta la guía de abajo.',
    unavailable: 'OpenAI no está disponible. Puedes seguir usando la guía de abajo.',
    call: 'Emergencias', source: 'Fuente oficial',
    examples: ['İstanbulkart', 'Farmacia cercana', 'Tarifa del taxi'],
    tools: { transit: 'Transporte público', taxi: 'Calcular tarifa', currency: 'Comparar tipos de cambio', nearme: 'Cerca de mí', safety: 'Guía de seguridad', experiences: 'Actividades', food: 'Restaurantes', stay: 'Hoteles' },
    answers: {
      taxi: 'Elige el origen y el destino para ver una estimación. El tráfico, la espera y los peajes pueden cambiar el precio.',
      pharmacy: 'Ya está seleccionado el filtro de farmacias. Elige ciudad y zona o usa tu ubicación. Llama para confirmar el horario.',
      transit: 'Selecciona la ciudad en la guía de transporte para ver líneas, tarjetas y enlaces a los horarios del operador.',
      nearby: 'Elige una ciudad o zona y una categoría. Puedes buscar sin compartir tu ubicación.',
    },
  },
  ar: {
    title: 'اسأل Safe AI', local: 'دليل محلي', hint: 'أين أشتري بطاقة إسطنبول؟', send: 'اسأل', loading: 'جارٍ البحث عن إجابة…',
    share: 'إذا لم يجد الدليل إجابة، أرسل سؤالي ولغتي إلى OpenAI. تجنب إدخال معلومات شخصية.',
    private: 'احذف المعلومات الشخصية وحاول مجددًا. لم يُرسل سؤالك.',
    unknown: 'لم أجد إجابة موثوقة. اذكر مدينة أو موضوعًا أو راجع الدليل أدناه.',
    unavailable: 'خدمة OpenAI غير متاحة حاليًا. يمكنك استخدام الدليل أدناه.',
    call: 'الطوارئ', source: 'المصدر الرسمي',
    examples: ['بطاقة إسطنبول', 'صيدلية قريبة', 'أجرة التاكسي'],
    tools: { transit: 'النقل العام', taxi: 'تقدير الأجرة', currency: 'مقارنة أسعار الصرف', nearme: 'بالقرب مني', safety: 'دليل السلامة', experiences: 'الأنشطة', food: 'المطاعم', stay: 'الفنادق' },
    answers: {
      taxi: 'اختر نقطة الانطلاق والوجهة لتقدير الأجرة. قد يتغير المبلغ بسبب الازدحام والانتظار ورسوم الطرق.',
      pharmacy: 'تم اختيار فئة الصيدليات. حدد المدينة والمنطقة أو استخدم موقعك. اتصل بالصيدلية للتأكد من أوقات العمل قبل الذهاب.',
      transit: 'اختر المدينة في دليل النقل لمعرفة الخطوط وبطاقات النقل ومراجعة مواعيد الرحلات على موقع المشغل.',
      nearby: 'اختر مدينة أو منطقة وفئة المكان. يمكنك البحث دون مشاركة موقعك.',
    },
  },
  ru: {
    title: 'Спросить Safe AI', local: 'Местный гид', hint: 'Где купить İstanbulkart?', send: 'Спросить', loading: 'Ищу ответ…',
    share: 'Если в путеводителе нет ответа, отправить мой вопрос и язык в OpenAI. Не указывайте личные данные.',
    private: 'Уберите личные данные и повторите попытку. Вопрос не отправлен.',
    unknown: 'Проверенного ответа нет. Уточните город или тему либо загляните в раздел ниже.',
    unavailable: 'OpenAI сейчас недоступен. Вы можете воспользоваться путеводителем ниже.',
    call: 'Экстренная помощь', source: 'Официальный источник',
    examples: ['İstanbulkart', 'Аптека рядом', 'Стоимость такси'],
    tools: { transit: 'Транспорт', taxi: 'Рассчитать стоимость такси', currency: 'Сравнить курсы', nearme: 'Рядом со мной', safety: 'Безопасность', experiences: 'Чем заняться', food: 'Рестораны', stay: 'Отели' },
    answers: {
      taxi: 'Укажите начальную и конечную точки для расчёта. Пробки, ожидание и платные дороги могут изменить итоговую стоимость.',
      pharmacy: 'Фильтр аптек уже выбран. Укажите город и район или используйте геолокацию. Перед визитом уточните часы работы по телефону.',
      transit: 'Выберите город в разделе транспорта, чтобы найти маршруты, проездные и ссылки на расписание перевозчика.',
      nearby: 'Выберите город или район и категорию. Сообщать своё местоположение необязательно.',
    },
  },
  zh: {
    title: '问问 Safe AI', local: '本地指南', hint: '在哪里可以买到伊斯坦布尔交通卡？', send: '提问', loading: '正在查找答案…',
    share: '如果本地没有匹配项，将我的问题和语言发送给 OpenAI。请勿输入个人信息。',
    private: '请删除个人信息后重试。问题未发送。',
    unknown: '未找到经核实的答案。请注明城市或主题，或查看下方指南。',
    unavailable: 'OpenAI 暂时不可用。您仍可查阅下方指南。',
    call: '紧急求助', source: '官方来源',
    examples: ['伊斯坦布尔交通卡', '附近的药房', '出租车费用'],
    tools: { transit: '公共交通', taxi: '估算出租车费', currency: '比较汇率', nearme: '附近地点', safety: '安全指南', experiences: '景点与活动', food: '餐厅', stay: '酒店' },
    answers: {
      taxi: '选择起点和终点即可估算车费。路况、等候时间和通行费可能影响总额。',
      pharmacy: '已为您选好药房类别。请选择城市和区域，或使用当前位置。出发前请致电确认营业时间。',
      transit: '在公共交通指南中选择城市，查看路线、交通卡及运营商的最新时刻表链接。',
      nearby: '选择城市或区域并指定地点类别，无需共享位置也能搜索。',
    },
  },
}
