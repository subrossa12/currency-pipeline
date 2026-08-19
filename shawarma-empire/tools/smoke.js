/*
 * smoke.js — прогон игры в реальном Chromium.
 *   node tools/smoke.js [--shots]
 *
 * Проверяет то, что требует модерация Яндекса:
 *  - ноль ошибок и предупреждений в консоли
 *  - нет горизонтального скролла страницы ни на одном размере окна
 *  - ничего не вылезает за пределы экрана
 *  - тап/покупка/менеджер/вкладки реально работают
 *  - прогресс переживает перезагрузку страницы
 */
'use strict';

const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const GAME = 'file://' + path.join(__dirname, '..', 'game', 'index.html');
const SHOTS = process.argv.includes('--shots');
const SHOT_DIR = path.join(__dirname, '..', 'docs', 'shots');

const SIZES = [
  { name: 'phone-portrait', width: 390, height: 844 },
  { name: 'phone-small', width: 320, height: 568 },
  { name: 'phone-landscape', width: 844, height: 390 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'desktop-tall', width: 900, height: 1400 },
  { name: 'desktop-narrow', width: 760, height: 1000 },
  { name: 'desktop-wide', width: 1920, height: 1080 }
];

const problems = [];
function fail(msg) { problems.push(msg); console.log('  ✗ ' + msg); }
function ok(msg) { console.log('  ✓ ' + msg); }

async function makePage(browser, size) {
  /*
   * Телефонные размеры эмулируем с тачем: иначе Chromium репортит
   * pointer: fine, срабатывают десктопные правила вёрстки и мы меряем
   * совсем не то, что увидит игрок на телефоне.
   */
  const page = await browser.newPage({
    viewport: { width: size.width, height: size.height },
    hasTouch: /^phone/.test(size.name),
    isMobile: /^phone/.test(size.name)
  });
  const errors = [];
  /* Локально нет только /sdk.js — на платформе он есть, это ожидаемо.
     Фильтруем по URL из location(), в тексте сообщения адреса нет. */
  const expected = (url) => /\/sdk\.js$/.test(url || '');

  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const loc = m.location() || {};
    if (expected(loc.url)) return;
    errors.push(`[${m.type()}] ${m.text()} @ ${loc.url || '?'}`);
  });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  page.on('requestfailed', (r) => {
    if (!expected(r.url())) errors.push('[requestfailed] ' + r.url());
  });
  return { page, errors };
}

/* Ищем элементы, вылезающие за пределы окна. */
async function checkOverflow(page, size) {
  return page.evaluate((vw) => {
    const bad = [];
    const scrollX = document.documentElement.scrollWidth > document.documentElement.clientWidth;
    document.querySelectorAll('.card, .row, .btn, .tabbtn, .hud, .buymode, .modal__box').forEach((n) => {
      if (n.offsetParent === null) return;
      const r = n.getBoundingClientRect();
      if (r.width === 0) return;
      if (r.left < -1 || r.right > vw + 1) {
        bad.push(`${n.className.split(' ')[0]} (${Math.round(r.left)}..${Math.round(r.right)})`);
      }
    });
    return { scrollX, bad: bad.slice(0, 5) };
  }, size.width);
}

/*
 * Сейв «на 45-й минуте»: 7 точек, менеджеры, апгрейды, один престиж.
 * Заодно проверяет Economy.migrate на реальной структуре.
 */
function richSave(ageMs, allOpen) {
  const now = Date.now() - (ageMs || 0);
  const lv = allOpen
    ? { stall: 210, cafe: 120, bakery: 105, pizzeria: 96, sushi: 84, burger: 71, restaurant: 58, foodcourt: 44, network: 27 }
    : { stall: 128, cafe: 74, bakery: 63, pizzeria: 51, sushi: 38, burger: 22, restaurant: 7 };
  const ids = ['stall', 'cafe', 'bakery', 'pizzeria', 'sushi', 'burger', 'restaurant', 'foodcourt', 'network'];
  return {
    v: 1,
    money: 5.2e6,
    /* 15 звёзд «стоят» 1e11 заработка, к 4.2e11 накапливается ещё 15 —
       ровно порог престижа, иначе фикстура противоречит формуле */
    runEarned: 3.2e11,
    lifetimeEarned: 4.2e11,
    stars: 15,
    starsBase: 15,
    prestiges: 1,
    businesses: ids.map((id) => ({
      id,
      level: lv[id] || 0,
      hasManager: allOpen || ['stall', 'cafe', 'bakery', 'pizzeria', 'sushi'].indexOf(id) >= 0,
      progressMs: 0,
      running: true,
      upgrades: (lv[id] || 0) >= 50
        ? { [id + '_u1']: true, [id + '_u2']: true }
        : ((lv[id] || 0) >= 20 ? { [id + '_u1']: true } : {})
    })),
    globalUpgrades: { g1: true, g2: true },
    boosts: { speedRemainMs: 0, discountReady: false, prestigeBonus: 0 },
    cooldowns: { speed: 0, cash: 0, discount: 0 },
    purchases: { noAds: false, permaX2: false, offlineExtended: false, starterPack: false },
    buyMode: 10,
    playedMs: 45 * 60 * 1000,
    taps: 260,
    flags: { sessions: 3 },
    stateTime: now,
    savedAt: now
  };
}

/*
 * Сейв нужно записать ДО того, как отработают скрипты страницы: при обычном
 * reload игра успевает сохраниться по pagehide и затирает подсунутое.
 */
async function openWithSave(browser, save, size) {
  const { page, errors } = await makePage(browser, size || SIZES[0]);
  await page.addInitScript((s) => {
    try { localStorage.setItem('shawarma_empire_save_v1', JSON.stringify(s)); } catch (e) { /* ignore */ }
  }, save);
  await page.goto(GAME);
  await page.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
  return { page, errors };
}

async function richStateChecks(browser) {
  /* 4a. развитая сеть без офлайна */
  const { page, errors } = await openWithSave(browser, richSave(0));
  await page.waitForTimeout(600);

  const stars = await page.locator('#starsChip').isVisible();
  if (!stars) fail('чип звёзд не показан при stars > 0');
  else ok('звёзды и множитель показаны: ' + (await page.locator('#starsValue').textContent()).trim());

  const rate = (await page.locator('#rate').textContent()).trim();
  if (/^0 ₽/.test(rate)) fail('доход в секунду нулевой при пяти менеджерах');
  else ok('доход идёт сам: ' + rate);

  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'rich-biz.png') });

  for (const tab of ['upgrades', 'boosts', 'prestige']) {
    await page.locator(`.tabbtn[data-tab="${tab}"]`).click();
    await page.waitForTimeout(400);
    const rows = await page.locator(`#tab-${tab} .row, #tab-${tab} .panel`).count();
    if (!rows) fail(`вкладка ${tab} пустая на развитом сейве`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'rich-' + tab + '.png') });
  }
  ok('вкладки апгрейдов, бонусов и престижа наполнены');

  if (errors.length) errors.slice(0, 5).forEach((e) => fail('консоль: ' + e));
  await page.close();

  /* 4b. возврат после полутора часов отсутствия */
  const { page: off, errors: offErr } = await openWithSave(browser, richSave(90 * 60 * 1000));
  await off.waitForTimeout(700);

  const modalVisible = await off.locator('#modal').isVisible();
  if (!modalVisible) {
    fail('экран офлайн-дохода не показался после 90 минут отсутствия');
  } else {
    const title = (await off.locator('.modal__title').textContent()).trim();
    const amount = (await off.locator('.modal__big').textContent()).trim();
    ok(`офлайн-экран: «${title}» ${amount}`);
    const adBtn = off.locator('.modal__buttons .btn--ad');
    if (!(await adBtn.count())) fail('нет кнопки «Забрать ×2» с пометкой рекламы');
    else ok('кнопка ×2 за рекламу на месте');
    if (SHOTS) await off.screenshot({ path: path.join(SHOT_DIR, 'offline.png') });

    /* клик мимо окна не должен съесть награду */
    await off.locator('#modal').click({ position: { x: 5, y: 5 } });
    await off.waitForTimeout(200);
    if (!(await off.locator('#modal').isVisible())) {
      fail('окно офлайн-дохода закрылось кликом мимо — награда потеряна');
    } else {
      ok('окно офлайн-дохода не закрывается кликом мимо');
    }

    const moneyBefore = (await off.locator('#money').textContent()).trim();
    await off.locator('.modal__buttons .btn').last().click();
    await off.waitForTimeout(300);
    const moneyAfter = (await off.locator('#money').textContent()).trim();
    if (moneyBefore === moneyAfter) fail('офлайн-доход не зачислен по кнопке «Забрать»');
    else ok(`офлайн-доход зачислен: ${moneyBefore} → ${moneyAfter}`);
    if (await off.locator('#modal').isVisible()) fail('окно офлайна не закрылось');
  }

  /* 4c. престиж доступен и выполняется */
  await off.locator('.tabbtn[data-tab="prestige"]').click();
  await off.waitForTimeout(400);
  const prestigeBtn = off.locator('#prestigeBox .btn--danger');
  if (!(await prestigeBtn.count())) {
    fail('престиж недоступен при 4.2e11 заработка (ожидался доступным)');
  } else {
    await prestigeBtn.click();
    await off.waitForTimeout(250);
    await off.locator('.modal__buttons .btn--danger').click();
    await off.waitForTimeout(600);
    const after = (await off.locator('#starsValue').textContent()).trim();
    const lvl = (await off.locator('.card').first().locator('.card__level').textContent()).trim();
    if (!/1$/.test(lvl)) fail('после престижа точки не сбросились: ' + lvl);
    else ok('престиж выполнен, сеть сброшена, звёзд стало ' + after);
    if (SHOTS) await off.screenshot({ path: path.join(SHOT_DIR, 'after-prestige.png') });
  }

  if (offErr.length) offErr.slice(0, 5).forEach((e) => fail('консоль: ' + e));
  else ok('в консоли чисто');

  await off.close();
}

/*
 * п. 1.10.4: основной игровой экран не требует прокрутки — все нужные
 * элементы видны сразу. Худший случай: открыты все девять точек.
 */
async function noScrollChecks(browser) {
  const sizes = [
    { name: 'phone-portrait', width: 390, height: 844 },
    { name: 'phone-tall', width: 412, height: 915 },
    { name: 'phone-compact', width: 360, height: 740 }
  ];

  for (const size of sizes) {
    const { page, errors } = await openWithSave(browser, richSave(0, true), size);
    await page.waitForTimeout(700);

    const res = await page.evaluate(() => {
      const screen = document.getElementById('tab-biz');
      const list = document.getElementById('bizList');
      const visible = Array.prototype.filter.call(
        document.querySelectorAll('.card'), (c) => c.offsetParent !== null
      ).length;
      return {
        visible,
        needsScroll: screen.scrollHeight > screen.clientHeight + 1,
        overflow: list.scrollHeight - screen.clientHeight
      };
    });

    if (res.visible !== 9) {
      fail(`${size.name}: показано ${res.visible} точек из 9`);
    } else if (res.needsScroll) {
      fail(`${size.name}: главный экран требует прокрутки (не влезает ${res.overflow}px)`);
    } else {
      ok(`${size.name}: все 9 точек видны без прокрутки`);
    }

    if (errors.length) errors.slice(0, 3).forEach((e) => fail(`${size.name} консоль: ${e}`));
    if (SHOTS && size.name === 'phone-portrait') {
      await page.screenshot({ path: path.join(SHOT_DIR, 'all-open.png') });
    }
    await page.close();
  }

  /* в начале игры видны только открытая точка и следующая как цель */
  const { page: fresh } = await makePage(browser, sizes[0]);
  await fresh.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await fresh.goto(GAME);
  await fresh.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
  await fresh.waitForTimeout(500);
  const startCards = await fresh.locator('.card:visible').count();
  if (startCards !== 2) fail(`в начале игры видно ${startCards} карточек, ожидалось 2`);
  else ok('в начале игры видны только ларёк и следующая точка');

  /* свободное место занимает анонс — экран не выглядит пустым (п. 1.15) */
  if (!(await fresh.locator('#nextUp').isVisible())) {
    fail('анонс следующих точек не показан при двух открытых');
  } else {
    const names = (await fresh.locator('.nextup__list').textContent()).trim();
    ok('свободное место занял анонс: ' + names);
  }
  await fresh.close();
}

async function run() {
  const browser = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });

  console.log('\n== 1. Загрузка и базовые механики (390×844) ==');
  const { page, errors } = await makePage(browser, SIZES[0]);
  await page.goto(GAME);
  await page.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
  ok('игра запустилась, заставка убрана');

  /* Игра русскоязычная: локаль браузера здесь en-US, но интерфейс
     обязан быть русским — язык берётся только из SDK либо из настроек. */
  const ruTab = (await page.locator('.tabbtn[data-tab="biz"] .tabbtn__label').textContent()).trim();
  const ruTitle = await page.title();
  if (ruTab !== 'Точки') fail('интерфейс не на русском по умолчанию: ' + ruTab);
  else if (ruTitle !== 'Шаурма Империя') fail('заголовок не на русском: ' + ruTitle);
  else ok('интерфейс на русском по умолчанию при английской локали браузера');

  /* тап по первой точке: цикл длится секунду, поэтому и ждём столько же */
  const tap = page.locator('.card').first().locator('.card__tap');
  for (let i = 0; i < 7; i++) { await tap.click(); await page.waitForTimeout(1050); }
  const moneyText = await page.locator('#money').textContent();
  if (moneyText.trim() === '0 ₽') fail('тапы не приносят денег: ' + moneyText);
  else ok('тап приносит деньги: ' + moneyText.trim());

  /* покупка уровня */
  const buyBtn = page.locator('.card').first().locator('.btn--buy');
  await buyBtn.click();
  /* значения перерисовываются не каждый кадр — ждём условие, а не таймаут */
  const lvlNode = page.locator('.card').first().locator('.card__level');
  await lvlNode.filter({ hasText: /(lvl|ур\.)\s*[2-9]/ }).waitFor({ timeout: 3000 })
    .catch(() => { /* ниже разберём по тексту */ });
  const lvl = (await lvlNode.textContent()).trim();
  if (!/[2-9]/.test(lvl)) fail('уровень не вырос после покупки: ' + lvl);
  else ok('покупка уровня работает: ' + lvl);

  /* вкладки */
  for (const tabId of ['upgrades', 'boosts', 'prestige', 'biz']) {
    await page.locator(`.tabbtn[data-tab="${tabId}"]`).click();
    await page.waitForTimeout(150);
    const visible = await page.locator(`#tab-${tabId}`).isVisible();
    if (!visible) fail('вкладка не открылась: ' + tabId);
  }
  ok('все вкладки открываются');

  /* реклама-заглушка выдаёт награду (локальный режим) */
  await page.locator('.tabbtn[data-tab="boosts"]').click();
  await page.waitForTimeout(200);
  const adBtn = page.locator('#adsList .btn--ad').first();
  if (await adBtn.count()) {
    await adBtn.click();
    await page.waitForTimeout(300);
    const boost = await page.locator('#boostBar').isVisible();
    if (!boost) fail('буст за рекламу не применился');
    else ok('rewarded-награда применяется');
  }

  /* настройки, пауза, звук */
  await page.locator('#btnSettings').click();
  await page.waitForTimeout(200);
  if (!(await page.locator('#modal').isVisible())) fail('настройки не открылись');
  else ok('окно настроек открывается');
  await page.locator('.modal__buttons .btn').last().click();
  await page.waitForTimeout(150);

  await page.locator('#btnSound').click();
  const muted = await page.locator('#btnSound').textContent();
  if (muted.trim() !== '🔇') fail('кнопка звука не переключается');
  else ok('звук отключается');
  await page.locator('#btnSound').click();

  /* сохранение переживает F5 */
  await page.locator('.tabbtn[data-tab="biz"]').click();
  await page.waitForTimeout(1500);
  const before = (await page.locator('.card').first().locator('.card__level').textContent()).trim();
  await page.reload();
  await page.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
  await page.waitForTimeout(400);
  const after = (await page.locator('.card').first().locator('.card__level').textContent()).trim();
  if (before !== after) fail(`прогресс потерян при F5: было ${before}, стало ${after}`);
  else ok('прогресс переживает перезагрузку: ' + after);

  if (errors.length) {
    errors.slice(0, 8).forEach((e) => fail('консоль: ' + e));
  } else {
    ok('в консоли чисто');
  }

  console.log('\n== 2. Вёрстка на разных экранах ==');
  for (const size of SIZES) {
    const { page: p, errors: errs } = await makePage(browser, size);
    await p.goto(GAME);
    await p.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
    await p.waitForTimeout(300);

    const res = await checkOverflow(p, size);
    if (res.scrollX) fail(`${size.name}: появился горизонтальный скролл страницы`);
    if (res.bad.length) fail(`${size.name}: элементы вылезают — ${res.bad.join(', ')}`);
    if (!res.scrollX && !res.bad.length) ok(`${size.name}: вёрстка в порядке`);

    /* п. 1.6.2.2: соотношение сторон активного поля не хуже 1:2
       п. 1.6.2.1: поле дотягивается до края хотя бы по одной оси */
    const box = await p.locator('#game').boundingBox();
    const ratio = Math.max(box.width, box.height) / Math.min(box.width, box.height);
    const touchesEdge = box.width >= size.width - 1 || box.height >= size.height - 1;
    if (size.name.startsWith('desktop')) {
      if (ratio > 2.001) {
        fail(`${size.name}: поле ${Math.round(box.width)}×${Math.round(box.height)}, соотношение ${ratio.toFixed(2)} > 2`);
      } else if (!touchesEdge) {
        fail(`${size.name}: поле ${Math.round(box.width)}×${Math.round(box.height)} не дотягивается до края окна ${size.width}×${size.height}`);
      } else {
        ok(`${size.name}: поле ${Math.round(box.width)}×${Math.round(box.height)}, соотношение ${ratio.toFixed(2)}, до края дотянуто`);
      }
    }

    if (errs.length) errs.slice(0, 3).forEach((e) => fail(`${size.name} консоль: ${e}`));

    if (SHOTS) {
      await p.screenshot({ path: path.join(SHOT_DIR, size.name + '.png') });
    }
    await p.close();
  }

  console.log('\n== 3. Английская локализация ==');
  const { page: en, errors: enErr } = await makePage(browser, SIZES[0]);
  await en.goto(GAME);
  await en.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 8000 });
  await en.evaluate(() => localStorage.clear());
  await en.locator('#btnSettings').click();
  await en.waitForTimeout(200);
  await en.locator('.segmented__btn').last().click();
  await en.waitForTimeout(300);
  const enTab = await en.locator('.tabbtn[data-tab="biz"] .tabbtn__label').textContent();
  if (enTab.trim() !== 'Spots') fail('переключение на EN не сработало: ' + enTab);
  else ok('английская локализация включается');

  /* без каталога из SDK магазин обязан оставаться скрытым, в том числе
     после пересборки интерфейса при смене языка */
  if (await en.locator('.tabbtn[data-tab="shop"]').isVisible()) {
    fail('вкладка «Магазин» видна без каталога из SDK');
  } else {
    ok('магазин скрыт, пока Консоль не настроена');
  }
  if (SHOTS) await en.screenshot({ path: path.join(SHOT_DIR, 'en.png') });
  if (enErr.length) enErr.slice(0, 3).forEach((e) => fail('EN консоль: ' + e));
  await en.close();

  console.log('\n== 4. Развитая сеть, офлайн-доход и престиж ==');
  await richStateChecks(browser);

  console.log('\n== 5. Главный экран без прокрутки (п. 1.10.4) ==');
  await noScrollChecks(browser);

  await browser.close();

  console.log('\n== ИТОГ ==');
  if (problems.length) {
    console.log(`  ПРОБЛЕМ: ${problems.length}`);
    process.exitCode = 1;
  } else {
    console.log('  всё чисто');
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
