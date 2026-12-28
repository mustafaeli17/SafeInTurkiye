import type { SearchLanguage } from '../lib/searchLocales.js'

export type PracticalTopic = 'pharmacy' | 'transit' | 'currency' | 'balloons'

// These answers never assert live stock, service, prices or flight clearance.
export const practicalCopy: Record<SearchLanguage, Record<PracticalTopic, string>> = {
  tr: {
    pharmacy: 'İstanbul’da reçeteni bir eczaneye götür. Gitmeden önce arayıp reçetenin kabul edilip edilmediğini ve ilacın stokta olup olmadığını sor. Mesai saatleri dışındaysa İstanbul Eczacı Odasının nöbetçi eczane listesinde ilçeni seç.',
    transit: 'Taksim’den F1 füniküleriyle Kabataş’a in. Burada Bağcılar yönündeki T1 tramvayına geç ve Sultanahmet durağında in. Yola çıkmadan önce Metro İstanbul’un sefer değişikliği duyurularını kontrol et.',
    currency: 'Döviz çeviricide tutara 100 yaz, kaynak para birimini EUR, hedefi TRY seç. Sonucun yanındaki kur tarihini kontrol et. Bu tutar yaklaşık bir değer. Döviz bürosunda işlemden önce komisyon sonrası eline kaç lira geçeceğini sor.',
    balloons: 'Evet, Kapadokya’da kuvvetli rüzgâr nedeniyle sabah balon uçuşları iptal edilebilir. Uçuş sabahı yola çıkmadan önce firmadan teyit al. İptal olursa tarih değişikliği ve iade koşullarını sor.',
  },
  en: {
    pharmacy: 'Take your prescription to a pharmacy in Istanbul. Look for an “Eczane” sign. Call ahead to ask if the pharmacy can accept your prescription and has the medicine in stock. After hours, select your district on the Istanbul Chamber of Pharmacists’ duty list.',
    transit: 'Take the F1 funicular from Taksim to Kabataş. There, change to the T1 tram towards Bağcılar and get off at Sultanahmet. Check Metro İstanbul’s service notices before you leave.',
    currency: 'Enter 100 in the currency converter, select EUR as the starting currency and TRY as the target, then check the rate’s date. The result is an estimate. Before exchanging cash, ask how many lira you’ll receive after fees.',
    balloons: 'Yes, strong winds can lead to cancellations of morning balloon flights in Cappadocia. Check with your operator that morning before leaving for pickup. If your flight is cancelled, ask about rebooking and refund terms.',
  },
  de: {
    pharmacy: 'Wende dich in Istanbul an eine Apotheke. Du erkennst sie am Schild „Eczane“. Frag vorher telefonisch, ob du dort dein Rezept einlösen kannst und das Medikament vorrätig ist. Außerhalb der Öffnungszeiten findest du den Notdienst über die Bezirksliste der Istanbuler Apothekerkammer.',
    transit: 'Nimm in Taksim die Standseilbahn F1 bis Kabataş. Steig dort in die Straßenbahn T1 Richtung Bağcılar um und fahr bis Sultanahmet. Prüfe vor der Abfahrt die aktuellen Meldungen von Metro İstanbul.',
    currency: 'Gib im Währungsrechner 100 ein, wähle EUR als Ausgangswährung und TRY als Zielwährung. Prüfe das Kursdatum. Das Ergebnis ist ein Richtwert. Frag in der Wechselstube, wie viele Lira du nach Abzug aller Gebühren bekommst.',
    balloons: 'Ja, bei starkem Wind können morgendliche Ballonfahrten in Kappadokien ausfallen. Frag am Morgen vor der Abholung beim Anbieter nach, ob die Fahrt stattfindet. Bei einer Absage erkundige dich nach den Bedingungen für Umbuchung und Erstattung.',
  },
  fr: {
    pharmacy: 'À Istanbul, présentez votre ordonnance dans une pharmacie signalée par le mot « Eczane ». Appelez avant de vous déplacer pour vérifier que votre ordonnance est acceptée et que le médicament est disponible. En dehors des horaires habituels, sélectionnez votre district dans la liste des pharmacies de garde.',
    transit: 'À Taksim, prenez le funiculaire F1 jusqu’à Kabataş. Ensuite, prenez le tram T1 en direction de Bağcılar et descendez à Sultanahmet. Avant de partir, consultez les infos trafic de Metro İstanbul.',
    currency: 'Dans le convertisseur, saisissez 100, choisissez EUR comme devise de départ et TRY comme devise d’arrivée. Vérifiez la date du taux. Le résultat est indicatif. Au bureau de change, demandez combien de livres turques vous recevrez après déduction des frais.',
    balloons: 'Oui, en Cappadoce, les vols en montgolfière du matin peuvent être annulés en cas de vent fort. Le matin même, contactez la compagnie avant de vous rendre au point de rendez-vous. En cas d’annulation, demandez les conditions de report et de remboursement.',
  },
  es: {
    pharmacy: 'En Estambul, lleva la receta a una farmacia con el rótulo «Eczane». Llama antes para confirmar que aceptan tu receta y tienen el medicamento. Fuera del horario habitual, selecciona tu distrito en la lista de farmacias de guardia.',
    transit: 'En Taksim, toma el funicular F1 hasta Kabataş. Allí haz transbordo al tranvía T1 en dirección a Bağcılar y baja en Sultanahmet. Antes de salir, consulta los avisos de servicio de Metro İstanbul.',
    currency: 'Introduce 100 en el conversor, selecciona EUR como moneda de origen y TRY como destino. Comprueba la fecha del tipo de cambio. El resultado es orientativo. Antes de cambiar el dinero, pregunta cuántas liras recibirás una vez descontadas las comisiones.',
    balloons: 'Sí, los vuelos en globo de la mañana en Capadocia pueden cancelarse si hay mucho viento. Esa misma mañana, confirma la salida con la empresa antes de ir al punto de encuentro. Si se cancela, pregunta por las condiciones de cambio de fecha y reembolso.',
  },
  ar: {
    pharmacy: 'في إسطنبول، خذ الوصفة إلى صيدلية تحمل لافتة «Eczane». اتصل أولًا للتأكد من قبول الوصفة وتوفّر الدواء. خارج أوقات الدوام، اختر منطقتك من قائمة الصيدليات المناوبة التي تنشرها غرفة صيادلة إسطنبول.',
    transit: 'اركب القطار الجبلي F1 من تقسيم إلى كاباتاش (Kabataş). هناك انتقل إلى الترام T1 باتجاه باغجلار (Bağcılar) وانزل في محطة السلطان أحمد (Sultanahmet). راجع تنبيهات Metro İstanbul قبل الانطلاق.',
    currency: 'أدخل 100 في محوّل العملات، واختر اليورو (EUR) عملة المصدر والليرة التركية (TRY) عملة الهدف. تحقّق من تاريخ سعر الصرف، فالنتيجة تقريبية. قبل تبديل النقود، اسأل الصرّاف عن عدد الليرات التي ستتسلّمها بعد خصم العمولة.',
    balloons: 'نعم، قد تُلغى رحلات المناطيد الصباحية في كابادوكيا عند اشتداد الرياح. تواصل مع الشركة صباح الرحلة لتأكيد الإقلاع قبل التوجّه إلى نقطة اللقاء. إذا أُلغيت الرحلة، اسأل عن شروط تغيير الموعد واسترداد المبلغ.',
  },
  ru: {
    pharmacy: 'В Стамбуле обратитесь с рецептом в аптеку с вывеской «Eczane». Сначала позвоните и уточните, примут ли ваш рецепт и есть ли лекарство в наличии. В нерабочее время выберите свой район в списке дежурных аптек Стамбула.',
    transit: 'На площади Таксим сядьте на фуникулёр F1 до станции Kabataş. Там пересядьте на трамвай T1 в сторону Bağcılar и выйдите на остановке Sultanahmet. Перед поездкой проверьте сообщения Metro İstanbul об изменениях в движении.',
    currency: 'Введите в конвертере 100, выберите исходную валюту EUR и валюту расчёта TRY. Проверьте дату курса. Результат ориентировочный. Перед обменом спросите, сколько лир вы получите после вычета комиссии.',
    balloons: 'Да, из-за сильного ветра утренние полёты на воздушном шаре в Каппадокии могут отменить. Утром перед выездом уточните у организатора, состоится ли полёт. В случае отмены спросите об условиях переноса и возврата денег.',
  },
  zh: {
    pharmacy: '在伊斯坦布尔，可以带着处方去挂有“Eczane”招牌的药房。出发前先打电话，确认药房是否接受你的处方、所需药品是否有货。非营业时段可以在当地药剂师协会的值班药房名单中按区查找。',
    transit: '在塔克西姆（Taksim）乘 F1 地下缆车到 Kabataş 站，在这里换乘开往 Bağcılar 方向的 T1 有轨电车，在 Sultanahmet（苏丹艾哈迈德）站下车。出发前请查看 Metro İstanbul 的运营调整公告。',
    currency: '在货币换算器中输入 100，原币种选欧元（EUR），目标币种选土耳其里拉（TRY）。请核对汇率日期，换算结果仅供参考。换现金前，先问清扣除手续费后能拿到多少里拉。',
    balloons: '有可能。卡帕多奇亚清晨的热气球行程可能会因风力过大而取消。当天早上去集合点之前，先向运营商确认能否起飞。如果取消，可以询问改期和退款的具体条件。',
  },
}
