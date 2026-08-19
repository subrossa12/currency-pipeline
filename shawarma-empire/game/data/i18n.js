/*
 * i18n.js — словарь RU + EN. Язык берётся из SDK, иначе из браузера.
 * Плейсхолдеры вида {x} подставляются вторым аргументом t().
 */
(function (root) {
  'use strict';

  var DICT = {
    ru: {
      /* точки */
      'biz.stall': 'Ларёк с шаурмой',
      'biz.cafe': 'Кафе на углу',
      'biz.bakery': 'Пекарня',
      'biz.pizzeria': 'Пиццерия',
      'biz.sushi': 'Суши-бар',
      'biz.burger': 'Бургерная',
      'biz.restaurant': 'Ресторан',
      'biz.foodcourt': 'Фудкорт',
      'biz.network': 'Сеть по стране',

      /* вкладки */
      'tab.biz': 'Точки',
      'tab.upgrades': 'Апгрейды',
      'tab.boosts': 'Бонусы',
      'tab.prestige': 'Престиж',
      'tab.shop': 'Магазин',

      /* шапка */
      'hud.perSec': '{v} / сек',
      'hud.stars': 'звёзды',

      /* карточка точки */
      'card.level': 'ур. {n}',
      'card.buy': 'Купить',
      'card.manager': 'Менеджер',
      'card.managerOwned': 'Работает сам',
      'card.tapToStart': 'Нажми, чтобы готовить',
      'card.locked': 'Откроется после покупки предыдущей точки',
      'card.unlock': 'Открыть за {cost}',
      'card.nextSpeed': 'Ускорение ×2 на {n} ур.',
      'card.speedMax': 'Максимальная скорость',
      'card.perCycle': '{v} за цикл',

      /* режим покупки */
      'buy.mode': 'Покупать:',
      'buy.max': 'макс',

      /* апгрейды */
      'up.title': 'Апгрейды',
      'up.business': 'Доход «{name}» {mult}',
      'up.global': 'Доход всей сети {mult}',
      'up.empty': 'Пока нечего улучшать. Поднимай уровни точек — апгрейды откроются.',
      'up.locked': 'Откроется на {n} уровне точки «{name}»',
      'up.buy': 'Купить',
      'up.soon': 'Скоро',

      /* бонусы за рекламу */
      'ads.title': 'Бонусы',
      'ads.hint': 'Всё здесь — по желанию. Игра полностью проходится без рекламы.',
      'ads.watch': 'Смотреть рекламу',
      'ads.speed': 'Ускорение ×3 на 4 мин',
      'ads.speedDesc': 'Весь доход втрое на 4 минуты',
      'ads.cash': 'Мгновенная выручка',
      'ads.cashDesc': 'Доход за 30 минут сразу: {v}',
      'ads.discount': 'Скидка 50%',
      'ads.discountDesc': 'Половина цены на следующую покупку',
      'ads.cooldown': 'Готово через {t}',
      'ads.active': 'Активно ещё {t}',
      'ads.needIncome': 'Нужен хоть какой-то доход в секунду',
      'ads.noAds': 'Реклама недоступна',
      'ads.failed': 'Реклама не загрузилась. Попробуй позже.',
      'ads.rewarded': 'Награда получена!',

      /* офлайн */
      'offline.title': 'Пока тебя не было',
      'offline.body': 'Сеть работала {time} и заработала',
      'offline.claim': 'Забрать',
      /* на кнопке рекламы всегда написано, что это реклама и что за неё дают */
      'offline.claimX2': 'Смотреть рекламу: забрать ×2',
      'offline.capped': 'Достигнут предел в {cap}. Расширить можно в магазине.',

      /* престиж */
      'prestige.title': 'Продать сеть',
      'prestige.desc': 'Ты продаёшь всё и начинаешь заново — но звёзды остаются навсегда и увеличивают весь доход.',
      'prestige.gain': 'Получишь звёзд: {n}',
      'prestige.multNow': 'Множитель сейчас',
      'prestige.multAfter': 'Станет',
      'prestige.starsTotal': 'Всего звёзд',
      'prestige.soldTotal': 'Продано сетей',
      'prestige.ready': 'Сеть готова к продаже',
      'prestige.locked': 'Нужно заработать ещё {v}',
      'prestige.progress': 'До престижа',
      'prestige.button': 'Продать сеть',
      'prestige.confirm': 'Точно продать? Все точки, менеджеры и апгрейды сбросятся.',
      'prestige.confirmYes': 'Да, продаём',
      'prestige.cancel': 'Отмена',
      'prestige.adBonus': 'Смотреть рекламу: +20% звёзд',
      'prestige.adBonusActive': 'Бонус +20% активен',
      'prestige.done': 'Сеть продана! Получено звёзд: {n}',

      /* магазин */
      'shop.title': 'Магазин',
      'shop.unavailable': 'Магазин временно недоступен',
      'shop.owned': 'Куплено',
      'shop.buy': 'Купить',
      'shop.restore': 'Восстановить покупки',
      'shop.thanks': 'Спасибо за поддержку!',
      'shop.noAds': 'Убрать рекламу',
      'shop.noAdsDesc': 'Больше никаких полноэкранных роликов. Бонусы за просмотр остаются по желанию.',
      'shop.x2': '×2 к доходу навсегда',
      'shop.x2Desc': 'Удваивает весь доход сети до конца времён',
      'shop.offline': 'Офлайн 8 часов',
      'shop.offlineDesc': 'Сеть копит доход 8 часов вместо 2',
      'shop.starter': 'Стартовый набор',
      'shop.starterDesc': 'Деньги на быстрый старт и ускорение ×3 на 10 минут',

      /* настройки */
      'set.title': 'Настройки',
      'set.sound': 'Звук',
      'set.on': 'вкл',
      'set.off': 'выкл',
      'set.pause': 'Пауза',
      'set.resume': 'Продолжить',
      'set.lang': 'Язык',
      'set.close': 'Закрыть',
      'set.stats': 'Статистика',
      'set.statTotal': 'Заработано всего',
      'set.statTaps': 'Нажатий',
      'set.statTime': 'В игре',
      'set.howto': 'Как играть',
      'set.howtoBody': 'Нажимай на точку, чтобы приготовить заказ и получить деньги. Покупай уровни — доход растёт. Купи менеджера — точка работает сама. На 25, 50, 100 и 200 уровне точка ускоряется вдвое. Когда упрёшься в потолок — продай сеть за звёзды: они навсегда умножают весь доход.',

      /* пауза */
      'pause.title': 'Пауза',
      'pause.body': 'Сеть подождёт.',

      /* туториал */
      'tut.tap': 'Нажми на ларёк 👆',
      'tut.buy': 'Купи уровень — доход вырастет',
      'tut.manager': 'Возьми менеджера — точка будет работать сама',

      /* прочее */
      'common.close': 'Закрыть',
      'common.ok': 'Понятно',
      'common.free': 'Бесплатно',
      'common.soon': 'Скоро',
      'title': 'Шаурма Империя',
      'loading': 'Разогреваем гриль…',
      'newBiz': 'Открыта новая точка: {name}!',
      'review.ask': 'Нравится игра? Поставь оценку — это помогает.',
      'review.yes': 'Оценить',
      'review.no': 'Потом'
    },

    en: {
      'biz.stall': 'Shawarma Stall',
      'biz.cafe': 'Corner Cafe',
      'biz.bakery': 'Bakery',
      'biz.pizzeria': 'Pizzeria',
      'biz.sushi': 'Sushi Bar',
      'biz.burger': 'Burger Joint',
      'biz.restaurant': 'Restaurant',
      'biz.foodcourt': 'Food Court',
      'biz.network': 'Nationwide Chain',

      'tab.biz': 'Spots',
      'tab.upgrades': 'Upgrades',
      'tab.boosts': 'Bonuses',
      'tab.prestige': 'Prestige',
      'tab.shop': 'Shop',

      'hud.perSec': '{v} / sec',
      'hud.stars': 'stars',

      'card.level': 'lvl {n}',
      'card.buy': 'Buy',
      'card.manager': 'Manager',
      'card.managerOwned': 'Runs itself',
      'card.tapToStart': 'Tap to cook',
      'card.locked': 'Unlocks after you buy the previous spot',
      'card.unlock': 'Unlock for {cost}',
      'card.nextSpeed': '×2 speed at level {n}',
      'card.speedMax': 'Top speed reached',
      'card.perCycle': '{v} per run',

      'buy.mode': 'Buy:',
      'buy.max': 'max',

      'up.title': 'Upgrades',
      'up.business': '{name} income {mult}',
      'up.global': 'All income {mult}',
      'up.empty': 'Nothing to upgrade yet. Level up your spots to unlock upgrades.',
      'up.locked': 'Unlocks at level {n} of {name}',
      'up.buy': 'Buy',
      'up.soon': 'Soon',

      'ads.title': 'Bonuses',
      'ads.hint': 'Everything here is optional. The game is fully playable without ads.',
      'ads.watch': 'Watch ad',
      'ads.speed': '×3 speed for 4 min',
      'ads.speedDesc': 'Triples all income for 4 minutes',
      'ads.cash': 'Instant cash',
      'ads.cashDesc': '30 minutes of income at once: {v}',
      'ads.discount': '50% discount',
      'ads.discountDesc': 'Half price on your next purchase',
      'ads.cooldown': 'Ready in {t}',
      'ads.active': 'Active for {t}',
      'ads.needIncome': 'You need some income per second first',
      'ads.noAds': 'Ads are not available',
      'ads.failed': 'The ad failed to load. Try again later.',
      'ads.rewarded': 'Reward granted!',

      'offline.title': 'While you were away',
      'offline.body': 'Your chain worked for {time} and earned',
      'offline.claim': 'Collect',
      'offline.claimX2': 'Watch ad: collect ×2',
      'offline.capped': 'Capped at {cap}. You can extend it in the shop.',

      'prestige.title': 'Sell the chain',
      'prestige.desc': 'You sell everything and start over — but stars stay forever and boost all income.',
      'prestige.gain': 'Stars you get: {n}',
      'prestige.multNow': 'Multiplier now',
      'prestige.multAfter': 'Will become',
      'prestige.starsTotal': 'Stars total',
      'prestige.soldTotal': 'Chains sold',
      'prestige.ready': 'Ready to sell',
      'prestige.locked': 'Earn {v} more',
      'prestige.progress': 'To prestige',
      'prestige.button': 'Sell the chain',
      'prestige.confirm': 'Sell for real? All spots, managers and upgrades reset.',
      'prestige.confirmYes': 'Yes, sell it',
      'prestige.cancel': 'Cancel',
      'prestige.adBonus': 'Watch ad: +20% stars',
      'prestige.adBonusActive': '+20% bonus is active',
      'prestige.done': 'Chain sold! Stars earned: {n}',

      'shop.title': 'Shop',
      'shop.unavailable': 'The shop is temporarily unavailable',
      'shop.owned': 'Owned',
      'shop.buy': 'Buy',
      'shop.restore': 'Restore purchases',
      'shop.thanks': 'Thanks for the support!',
      'shop.noAds': 'Remove ads',
      'shop.noAdsDesc': 'No more fullscreen ads. Optional reward ads stay available.',
      'shop.x2': '×2 income forever',
      'shop.x2Desc': 'Doubles all income of your chain permanently',
      'shop.offline': '8-hour offline',
      'shop.offlineDesc': 'Your chain banks income for 8 hours instead of 2',
      'shop.starter': 'Starter pack',
      'shop.starterDesc': 'Cash for a fast start plus ×3 speed for 10 minutes',

      'set.title': 'Settings',
      'set.sound': 'Sound',
      'set.on': 'on',
      'set.off': 'off',
      'set.pause': 'Pause',
      'set.resume': 'Resume',
      'set.lang': 'Language',
      'set.close': 'Close',
      'set.stats': 'Stats',
      'set.statTotal': 'Total earned',
      'set.statTaps': 'Taps',
      'set.statTime': 'Play time',
      'set.howto': 'How to play',
      'set.howtoBody': 'Tap a spot to cook an order and earn money. Buy levels to raise income. Hire a manager and the spot runs itself. At levels 25, 50, 100 and 200 a spot doubles its speed. When progress slows down, sell the chain for stars — they multiply all income forever.',

      'pause.title': 'Paused',
      'pause.body': 'The chain will wait.',

      'tut.tap': 'Tap the stall 👆',
      'tut.buy': 'Buy a level — income goes up',
      'tut.manager': 'Hire a manager so the spot runs itself',

      'common.close': 'Close',
      'common.ok': 'Got it',
      'common.free': 'Free',
      'common.soon': 'Soon',
      'title': 'Shawarma Empire',
      'loading': 'Heating up the grill…',
      'newBiz': 'New spot unlocked: {name}!',
      'review.ask': 'Enjoying the game? A rating really helps.',
      'review.yes': 'Rate it',
      'review.no': 'Later'
    }
  };

  var lang = 'ru';

  function setLang(l) {
    lang = DICT[l] ? l : 'ru';
    if (root.SE && root.SE.Format) root.SE.Format.setLang(lang);
    return lang;
  }

  function getLang() { return lang; }

  function t(key, vars) {
    var table = DICT[lang] || DICT.ru;
    var s = table[key];
    if (s === undefined) s = DICT.ru[key];
    if (s === undefined) return key;
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, name) {
      return vars[name] !== undefined ? vars[name] : m;
    });
  }

  root.SE = root.SE || {};
  root.SE.I18N = { t: t, setLang: setLang, getLang: getLang, has: function (l) { return !!DICT[l]; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
