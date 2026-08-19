/*
 * platform.js — единственное место, где игра знает про Яндекс SDK.
 * Без SDK (открыли index.html локально) всё работает на localStorage:
 * реклама превращается в мгновенную «награду без ролика» для отладки,
 * магазин прячется, серверное время берётся системное.
 *
 * Все вызовы SDK обёрнуты в try/catch и feature-detection: если платформа
 * изменит сигнатуру, игра не упадёт, а деградирует до локального режима.
 */
(function (root) {
  'use strict';

  var SE = (root.SE = root.SE || {});

  var LS_KEY = 'shawarma_empire_save_v1';
  var CLOUD_KEY = 'save';

  var ysdk = null;
  var player = null;
  var payments = null;
  var leaderboards = null;

  var state = {
    ready: false,
    isYandex: false,
    lang: 'ru',
    cloudSave: false,
    paymentsReady: false,
    catalog: [],
    /* сюда app.js вешает паузу/возобновление на время рекламы */
    onPause: null,
    onResume: null
  };

  var saveTimer = null;
  var pendingData = null;
  var lastCloudWrite = 0;
  var lastInterstitial = 0;
  var startedAt = Date.now();
  var adInProgress = false;

  /* ---------------------------------------------------------------- *
   * Инициализация
   * ---------------------------------------------------------------- */
  function init(options) {
    options = options || {};
    state.onPause = options.onPause || null;
    state.onResume = options.onResume || null;

    detectBrowserLang();

    if (typeof root.YaGames === 'undefined' || !root.YaGames || typeof root.YaGames.init !== 'function') {
      /* локальный запуск — SDK нет, это нормальный режим разработки */
      state.ready = true;
      return Promise.resolve(state);
    }

    return root.YaGames.init()
      .then(function (sdk) {
        ysdk = sdk;
        state.isYandex = true;
        readEnvironment();
        return initPlayer();
      })
      .then(function () {
        /* платежи и лидерборды не критичны: подключаем молча */
        initPayments();
        initLeaderboards();
        bindPlatformEvents();
        state.ready = true;
        return state;
      })
      .catch(function () {
        /* SDK не поднялся — играем локально, без облака */
        ysdk = null;
        state.isYandex = false;
        state.ready = true;
        return state;
      });
  }

  /*
   * Игра русскоязычная: русский — язык по умолчанию всегда, включая
   * запуск без SDK. Английский включается только если платформа явно
   * сообщила не русский язык (или игрок выбрал EN в настройках).
   * Язык браузера намеренно не спрашиваем: на тестовой машине с
   * английской локалью игра иначе показывалась бы англоязычной.
   */
  function detectBrowserLang() {
    state.lang = 'ru';
  }

  function readEnvironment() {
    try {
      var l = ysdk.environment && ysdk.environment.i18n && ysdk.environment.i18n.lang;
      if (l) state.lang = (String(l).slice(0, 2).toLowerCase() === 'ru') ? 'ru' : 'en';
    } catch (e) { /* остаётся русский */ }
  }

  function initPlayer() {
    if (!ysdk || typeof ysdk.getPlayer !== 'function') return Promise.resolve();
    /* scopes: false — не просим личные данные, гость играет без авторизации */
    return ysdk.getPlayer({ scopes: false })
      .then(function (p) {
        player = p;
        state.cloudSave = !!(p && typeof p.setData === 'function' && typeof p.getData === 'function');
      })
      .catch(function () {
        player = null;
        state.cloudSave = false;
      });
  }

  function initPayments() {
    if (!ysdk || typeof ysdk.getPayments !== 'function') return;
    try {
      ysdk.getPayments({ signed: false })
        .then(function (p) {
          payments = p;
          return payments.getCatalog();
        })
        .then(function (catalog) {
          state.catalog = catalog || [];
          state.paymentsReady = state.catalog.length > 0;
          /* незакрытые покупки консумируем при старте (п. 1.13.1) */
          return consumeAll();
        })
        .catch(function () {
          payments = null;
          state.paymentsReady = false;
        });
    } catch (e) {
      payments = null;
    }
  }

  function initLeaderboards() {
    if (!ysdk || typeof ysdk.getLeaderboards !== 'function') return;
    try {
      ysdk.getLeaderboards()
        .then(function (lb) { leaderboards = lb; })
        .catch(function () { leaderboards = null; });
    } catch (e) { leaderboards = null; }
  }

  /*
   * п. 1.19.4: платформа сама может попросить поставить игру на паузу —
   * например, когда показывает свою рекламу поверх. Реагируем так же,
   * как на собственную рекламу: замораживаем игру и глушим звук.
   */
  function bindPlatformEvents() {
    if (!ysdk || typeof ysdk.on !== 'function' || !ysdk.EVENT) return;
    try {
      if (ysdk.EVENT.GAME_API_PAUSE) {
        ysdk.on(ysdk.EVENT.GAME_API_PAUSE, function () {
          if (state.onPause) state.onPause();
        });
      }
      if (ysdk.EVENT.GAME_API_RESUME) {
        ysdk.on(ysdk.EVENT.GAME_API_RESUME, function () {
          if (state.onResume) state.onResume();
        });
      }
    } catch (e) { /* событий может не быть в текущей версии SDK */ }
  }

  /* Игра готова принимать ввод — обязательный вызов (п. 1.19.2). */
  function ready() {
    if (!ysdk) return;
    try {
      if (ysdk.features && ysdk.features.LoadingAPI && ysdk.features.LoadingAPI.ready) {
        ysdk.features.LoadingAPI.ready();
      }
    } catch (e) { /* нечего делать */ }
  }

  /* Активный геймплей — помогает платформе не показывать рекламу поверх игры. */
  function gameplayStart() {
    try {
      if (ysdk && ysdk.features && ysdk.features.GameplayAPI) ysdk.features.GameplayAPI.start();
    } catch (e) { /* не критично */ }
  }

  function gameplayStop() {
    try {
      if (ysdk && ysdk.features && ysdk.features.GameplayAPI) ysdk.features.GameplayAPI.stop();
    } catch (e) { /* не критично */ }
  }

  /* ---------------------------------------------------------------- *
   * Время. Только серверное — иначе игроки крутят системные часы.
   * ---------------------------------------------------------------- */
  function serverTimeMs() {
    if (ysdk && typeof ysdk.serverTime === 'function') {
      try {
        var t = ysdk.serverTime();
        if (typeof t === 'number' && isFinite(t) && t > 0) return t;
      } catch (e) { /* падаем на системное */ }
    }
    return Date.now();
  }

  /* ---------------------------------------------------------------- *
   * Сохранения: localStorage всегда + облако с дебаунсом
   * ---------------------------------------------------------------- */
  function saveLocal(data) {
    try {
      root.localStorage.setItem(LS_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;   // приватный режим или переполнение — не беда
    }
  }

  function loadLocal() {
    try {
      var raw = root.localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveCloud(data) {
    if (!player || !state.cloudSave) return Promise.resolve(false);
    try {
      var payload = {};
      payload[CLOUD_KEY] = data;
      lastCloudWrite = Date.now();
      return player.setData(payload, true)
        .then(function () { return true; })
        .catch(function () { return false; });
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function loadCloud() {
    if (!player || !state.cloudSave) return Promise.resolve(null);
    try {
      return player.getData([CLOUD_KEY])
        .then(function (d) { return (d && d[CLOUD_KEY]) ? d[CLOUD_KEY] : null; })
        .catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  /*
   * Сохраняем сразу после действия игрока: локально мгновенно (F5 ничего
   * не теряет), в облако — не чаще раза в N секунд.
   */
  function save(data, immediate) {
    pendingData = data;
    saveLocal(data);

    if (immediate) return flush();

    if (!saveTimer) {
      /* ждём ровно столько, сколько осталось до конца окна дебаунса */
      var since = Date.now() - lastCloudWrite;
      var wait = Math.max(0, SE.BALANCE.save.cloudDebounceMs - since);
      saveTimer = root.setTimeout(function () {
        saveTimer = null;
        if (pendingData) saveCloud(pendingData);
      }, wait);
    }
    return Promise.resolve(true);
  }

  /* Принудительная запись: перед рекламой и при сворачивании вкладки. */
  function flush() {
    if (saveTimer) {
      root.clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!pendingData) return Promise.resolve(false);
    saveLocal(pendingData);
    return saveCloud(pendingData);
  }

  /*
   * Грузим оба источника и берём более «продвинутый»: lifetimeEarned
   * монотонно растёт, поэтому это честный критерий свежести.
   */
  function load() {
    var local = loadLocal();
    return loadCloud().then(function (cloud) {
      if (!cloud) return local;
      if (!local) return cloud;
      var lc = num(cloud.lifetimeEarned), ll = num(local.lifetimeEarned);
      if (lc > ll) return cloud;
      if (ll > lc) return local;
      return num(cloud.savedAt) >= num(local.savedAt) ? cloud : local;
    });
  }

  function num(v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* ---------------------------------------------------------------- *
   * Реклама
   * ---------------------------------------------------------------- */
  /*
   * Показ рекламы прерывает геймплей — значит, по разделу «Геймплей»
   * (п. 1.19.3) нужно закрыть разметку методом stop() и открыть заново
   * после закрытия ролика.
   */
  function pauseForAd() {
    adInProgress = true;
    gameplayStop();
    if (state.onPause) { try { state.onPause(); } catch (e) { /* ignore */ } }
  }

  function resumeAfterAd() {
    adInProgress = false;
    gameplayStart();
    if (state.onResume) { try { state.onResume(); } catch (e) { /* ignore */ } }
  }

  /*
   * Rewarded. Награда выдаётся ТОЛЬКО в onRewarded — onClose приходит и
   * при отмене просмотра.
   */
  function showRewarded(cb) {
    cb = cb || {};
    var rewarded = false;

    if (!ysdk || !ysdk.adv || typeof ysdk.adv.showRewardedVideo !== 'function') {
      /* локальная отладка: выдаём награду сразу, чтобы гонять механику */
      if (!state.isYandex) {
        if (cb.onRewarded) cb.onRewarded();
        if (cb.onClose) cb.onClose();
        return;
      }
      if (cb.onError) cb.onError(new Error('no-adv'));
      return;
    }

    flush();
    pauseForAd();
    try {
      ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: function () { /* пауза уже стоит */ },
          onRewarded: function () {
            rewarded = true;
            if (cb.onRewarded) cb.onRewarded();
          },
          onClose: function () {
            resumeAfterAd();
            if (cb.onClose) cb.onClose(rewarded);
          },
          onError: function (e) {
            resumeAfterAd();
            if (cb.onError) cb.onError(e);
          }
        }
      });
    } catch (e) {
      resumeAfterAd();
      if (cb.onError) cb.onError(e);
    }
  }

  /* Есть ли вообще куда показывать rewarded (локально — заглушка). */
  function rewardedAvailable() {
    if (!state.isYandex) return true;
    return !!(ysdk && ysdk.adv && typeof ysdk.adv.showRewardedVideo === 'function');
  }

  /*
   * Interstitial. Только в логических паузах и никогда по таймеру —
   * случайные клики РСЯ считает фродом.
   */
  function canShowInterstitial(noAdsPurchased) {
    if (noAdsPurchased) return false;
    if (!ysdk || !ysdk.adv || typeof ysdk.adv.showFullscreenAdv !== 'function') return false;
    if (adInProgress) return false;
    var cfg = SE.BALANCE.interstitial;
    if (Date.now() - startedAt < cfg.skipFirstSessionMs) return false;
    if (Date.now() - lastInterstitial < cfg.minGapMs) return false;
    return true;
  }

  function showInterstitial(opts) {
    opts = opts || {};
    if (!canShowInterstitial(opts.noAds)) {
      if (opts.onDone) opts.onDone(false);
      return;
    }
    lastInterstitial = Date.now();
    flush();
    pauseForAd();
    try {
      ysdk.adv.showFullscreenAdv({
        callbacks: {
          onClose: function (wasShown) {
            resumeAfterAd();
            if (opts.onDone) opts.onDone(!!wasShown);
          },
          onError: function () {
            resumeAfterAd();
            if (opts.onDone) opts.onDone(false);
          }
        }
      });
    } catch (e) {
      resumeAfterAd();
      if (opts.onDone) opts.onDone(false);
    }
  }

  /* ---------------------------------------------------------------- *
   * Покупки
   * ---------------------------------------------------------------- */
  function catalog() {
    return state.catalog || [];
  }

  /*
   * Цена товара. По п. 1.13.2 и 1.13.4 стоимость показывается цифрами
   * и с портальной валютой, причём и число, и иконка валюты берутся
   * из SDK — своих значений мы не придумываем. Если товара нет в
   * каталоге Консоли, возвращаем null: такой товар игре показывать
   * нельзя (п. 1.13.6).
   */
  function priceOf(id) {
    var found = null;
    (state.catalog || []).forEach(function (p) {
      if (p.id === id) found = p;
    });
    if (!found) return null;

    var value = found.priceValue || '';
    var label = found.price || '';
    if (!value && !label) return null;

    return {
      value: String(value),
      label: label,
      currencyImage: (typeof found.getPriceCurrencyImage === 'function')
        ? found.getPriceCurrencyImage('medium') : ''
    };
  }

  function purchase(id) {
    if (!payments) return Promise.reject(new Error('no-payments'));
    return payments.purchase({ id: id }).then(function (p) {
      /* сразу консумируем: товар «выдан» и не висит в незакрытых */
      return consumeToken(p && p.purchaseToken).then(function () { return p; });
    });
  }

  function consumeToken(token) {
    if (!payments || !token || typeof payments.consumePurchase !== 'function') return Promise.resolve();
    return payments.consumePurchase(token).catch(function () { /* повторим при следующем старте */ });
  }

  /* Возвращает id всех непогашенных покупок и гасит их. */
  function consumeAll() {
    if (!payments || typeof payments.getPurchases !== 'function') return Promise.resolve([]);
    return payments.getPurchases()
      .then(function (list) {
        list = list || [];
        var ids = list.map(function (p) { return p.productID || p.id; });
        return Promise.all(list.map(function (p) { return consumeToken(p.purchaseToken); }))
          .then(function () { return ids; });
      })
      .catch(function () { return []; });
  }

  /* ---------------------------------------------------------------- *
   * Лидерборд и оценка игры
   * ---------------------------------------------------------------- */
  function submitScore(name, score) {
    if (!leaderboards || typeof leaderboards.setLeaderboardScore !== 'function') return;
    try {
      var v = Math.floor(score);
      if (!isFinite(v) || v <= 0) return;
      /* лидерборд принимает целое; очень большие значения обрезаем */
      if (v > 9e15) v = 9e15;
      leaderboards.setLeaderboardScore(name, v);
    } catch (e) { /* лидерборд может быть не заведён в Консоли */ }
  }

  /*
   * Авторизация (п. 1.2 и 1.2.1). Игра полностью играбельна без неё:
   * вход предлагается только кнопкой и только гостю, а UI рядом с
   * кнопкой объясняет, что даёт аккаунт. Никаких сторонних сервисов —
   * только Яндекс ID через SDK.
   */
  function isGuest() {
    if (!state.isYandex || !player || typeof player.getMode !== 'function') return false;
    try {
      return player.getMode() === 'lite';
    } catch (e) {
      return false;
    }
  }

  function requestAuth() {
    if (!ysdk || !ysdk.auth || typeof ysdk.auth.openAuthDialog !== 'function') {
      return Promise.resolve(false);
    }
    return ysdk.auth.openAuthDialog()
      .then(function () { return initPlayer(); })
      .then(function () { return !isGuest(); })
      .catch(function () { return false; });   // игрок передумал — это нормально
  }

  /*
   * Таблица лидеров. Возвращает нормализованный список или null, если
   * лидерборд не заведён в Консоли — тогда UI просто ничего не рисует.
   */
  function loadLeaderboard(name, limit) {
    if (!leaderboards || typeof leaderboards.getLeaderboardEntries !== 'function') {
      return Promise.resolve(null);
    }
    return leaderboards.getLeaderboardEntries(name, {
      quantityTop: limit || 10,
      includeUser: true,
      quantityAround: 2
    })
      .then(function (res) {
        if (!res || !res.entries) return null;
        var mine = res.userRank || 0;
        return res.entries.map(function (e) {
          var p = e.player || {};
          return {
            rank: e.rank,
            score: e.score,
            name: p.publicName || '',
            isUser: mine > 0 && e.rank === mine
          };
        });
      })
      .catch(function () { return null; });
  }

  function canReview() {
    if (!ysdk || !ysdk.feedback || typeof ysdk.feedback.canReview !== 'function') return Promise.resolve(false);
    return ysdk.feedback.canReview()
      .then(function (r) { return !!(r && r.value); })
      .catch(function () { return false; });
  }

  function requestReview() {
    if (!ysdk || !ysdk.feedback || typeof ysdk.feedback.requestReview !== 'function') return Promise.resolve(false);
    return ysdk.feedback.requestReview()
      .then(function (r) { return !!(r && r.feedbackSent); })
      .catch(function () { return false; });
  }

  SE.Platform = {
    init: init,
    ready: ready,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    state: state,
    get lang() { return state.lang; },
    get isYandex() { return state.isYandex; },
    serverTimeMs: serverTimeMs,
    save: save,
    load: load,
    flush: flush,
    showRewarded: showRewarded,
    rewardedAvailable: rewardedAvailable,
    showInterstitial: showInterstitial,
    canShowInterstitial: canShowInterstitial,
    catalog: catalog,
    priceOf: priceOf,
    purchase: purchase,
    consumeAll: consumeAll,
    get paymentsReady() { return state.paymentsReady; },
    isGuest: isGuest,
    requestAuth: requestAuth,
    submitScore: submitScore,
    loadLeaderboard: loadLeaderboard,
    canReview: canReview,
    requestReview: requestReview
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
