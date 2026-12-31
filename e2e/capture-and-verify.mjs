import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('e2e/captures');
fs.mkdirSync(OUT_DIR, { recursive: true });

function startPreviewServer() {
  return new Promise((resolve, reject) => {
    const viteBin = path.resolve('node_modules/vite/bin/vite.js');
    const proc = spawn(
      process.execPath,
      [viteBin, 'preview', '--port', '4173', '--strictPort', '--host', '127.0.0.1'],
      { stdio: 'pipe' },
    );
    let ready = false;
    const onData = (chunk) => {
      const txt = chunk.toString();
      if (!ready && txt.includes('4173')) {
        ready = true;
        resolve(proc);
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.on('error', reject);
    setTimeout(() => {
      if (!ready) resolve(proc);
    }, 4000);
  });
}

async function waitFrames(page, count = 4) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => {
          i++;
          if (i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function launchBrowser() {
  try {
    const b = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
    });
    return { browser: b, backend: 'ANGLE D3D11 GPU' };
  } catch {
    const b = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    return { browser: b, backend: 'ANGLE SwiftShader CPU' };
  }
}

async function main() {
  const server = await startPreviewServer();
  const { browser, backend } = await launchBrowser();

  const errors = [];
  const report = {
    backend,
    desktop: {},
    mobile: {},
    viewports: [],
    chaosAndA11y: {},
    errors,
  };

  try {
    // 1. Desktop 1920x1080 complete walkthrough + resource transfer & FPS audit
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    const navStart = Date.now();
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(OUT_DIR, '02-preloader-mid.png') });

    await page.waitForFunction(() => window.__PREMIER_DEBUG__?.getState().isPreloaderDone === true, null, { timeout: 15000 });
    const firstInteractiveMs = Date.now() - navStart;
    await waitFrames(page, 6);

    const resources = await page.evaluate(() => {
      const entries = performance.getEntriesByType('resource');
      let transferBytes = 0;
      let decodedBytes = 0;
      for (const e of entries) {
        transferBytes += e.transferSize || 0;
        decodedBytes += e.decodedBodySize || 0;
      }
      const c = document.querySelector('canvas');
      const gl = c?.getContext('webgl2') || c?.getContext('webgl');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = dbg && gl ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
      return { resourceCount: entries.length, transferBytes, decodedBytes, renderer };
    });

    report.desktop.firstInteractiveMs = firstInteractiveMs;
    report.desktop.coldResources = resources;

    // 01 Hero (7:45 PM dusk)
    await page.screenshot({ path: path.join(OUT_DIR, '01-hero.png') });
    report.desktop.heroState = await page.evaluate(() => window.__PREMIER_DEBUG__.getState());

    // Measure 60-frame percentile timing while stationary & during orbit drag
    const perf = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = [];
          let last = performance.now();
          let frames = 0;
          const tick = () => {
            const now = performance.now();
            times.push(now - last);
            last = now;
            frames++;
            if (frames >= 45) {
              const sorted = [...times].sort((a, b) => a - b);
              const avg = times.reduce((a, b) => a + b, 0) / times.length;
              const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? avg;
              resolve({
                avgFrameMs: Number(avg.toFixed(1)),
                p95FrameMs: Number(p95.toFixed(1)),
                approxFps: Number((1000 / avg).toFixed(1)),
              });
            } else {
              requestAnimationFrame(tick);
            }
          };
          requestAnimationFrame(tick);
        }),
    );
    report.desktop.perf = perf;

    // Drag across tower must NOT trigger floor selection
    await page.mouse.move(960, 520);
    await page.mouse.down();
    await page.mouse.move(1120, 520, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 4);
    const afterDrag = await page.evaluate(() => window.__PREMIER_DEBUG__.getState());
    report.desktop.dragDidNotSelectFloor = afterDrag.view === 'tower' && afterDrag.residenceId === null;

    // 3:30 PM Afternoon preset check
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.setOrbit(0.28, 0.04, 202);
      window.__PREMIER_DEBUG__.setTime(930);
    });
    await waitFrames(page, 6);
    await page.screenshot({ path: path.join(OUT_DIR, '03a-afternoon.png') });

    // 03 Golden Hour (5:40 PM)
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.setOrbit(0.42, 0.04, 198);
      window.__PREMIER_DEBUG__.setTime(1060);
    });
    await waitFrames(page, 6);
    await page.screenshot({ path: path.join(OUT_DIR, '03-golden-hour.png') });

    // 04 Night (9:40 PM)
    await page.evaluate(() => window.__PREMIER_DEBUG__.setTime(1300));
    await waitFrames(page, 6);
    await page.screenshot({ path: path.join(OUT_DIR, '04-night.png') });

    // 05 Choose a floor (tighter 7:45 PM, hover 13B)
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.setOrbit(0.14, 0.03, 148);
      window.__PREMIER_DEBUG__.setTime(1185);
      window.__PREMIER_DEBUG__.actions.setHovered('13B');
    });
    await waitFrames(page, 6);
    await page.screenshot({ path: path.join(OUT_DIR, '05-choose-a-floor.png') });
    await page.evaluate(() => window.__PREMIER_DEBUG__.actions.setHovered(null));

    // 06 Floor list open
    await page.evaluate(() => window.__PREMIER_DEBUG__.actions.setFloorListOpen(true));
    await waitFrames(page, 4);
    await page.screenshot({ path: path.join(OUT_DIR, '06-floor-list.png') });
    await page.evaluate(() => window.__PREMIER_DEBUG__.actions.setFloorListOpen(false));

    // 07 Open Floor 13B (live opening animation + drag mid-flight check)
    await page.evaluate(() => window.__PREMIER_DEBUG__.actions.selectFloor('13B'));
    await page.waitForTimeout(260);
    // Drag during flight
    await page.mouse.move(900, 480);
    await page.mouse.down();
    await page.mouse.move(960, 480, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => (window.__PREMIER_DEBUG__?.getOpening().furnitureReveal ?? 0) >= 0.98, null, { timeout: 12000 });
    await waitFrames(page, 6);
    await page.screenshot({ path: path.join(OUT_DIR, '07-open-floor.png') });
    report.desktop.open13B = await page.evaluate(() => window.__PREMIER_DEBUG__.getOpening());

    await page.evaluate(() => window.__PREMIER_DEBUG__.setReducedMotion(true));

    // All 5 standard rooms in 13B
    for (const [slug, file] of [
      ['living', '08-living-room.png'],
      ['kitchen', '09-kitchen.png'],
      ['master', '10-master-bedroom.png'],
      ['guest', '10b-guest-suite.png'],
      ['bath', '10c-spa-bath.png'],
    ]) {
      await page.evaluate((r) => window.__PREMIER_DEBUG__.actions.enterRoom(r, '13B'), slug);
      await waitFrames(page, 5);
      await page.screenshot({ path: path.join(OUT_DIR, file) });
    }

    // Keyboard room shortcut '3' -> Kitchen, then Escape -> Floor -> Tower
    await page.keyboard.press('3');
    await waitFrames(page, 3);
    const afterKey3 = await page.evaluate(() => window.__PREMIER_DEBUG__.getState().roomId);
    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    const afterEsc1 = await page.evaluate(() => window.__PREMIER_DEBUG__.getState().view);
    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    const afterEsc2 = await page.evaluate(() => window.__PREMIER_DEBUG__.getState().view);
    report.chaosAndA11y.keyboardFlow = { afterKey3, afterEsc1, afterEsc2 };

    // Mirrored Tower A residence 13A
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.actions.selectFloor('13A');
      window.__PREMIER_DEBUG__.snapOpening('13A');
    });
    await waitFrames(page, 4);
    await page.screenshot({ path: path.join(OUT_DIR, '10d-towerA-13A.png') });

    // Chaos jump: 13A -> 13B -> PH20
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.actions.selectFloor('13B');
      window.__PREMIER_DEBUG__.actions.selectFloor('PH20');
      window.__PREMIER_DEBUG__.snapOpening('PH20');
    });
    await waitFrames(page, 5);
    await page.screenshot({ path: path.join(OUT_DIR, '11-penthouse.png') });
    report.chaosAndA11y.afterJump = await page.evaluate(() => ({
      state: window.__PREMIER_DEBUG__.getState(),
      opening: window.__PREMIER_DEBUG__.getOpening(),
    }));

    // All 4 penthouse rooms in PH20
    for (const [slug, file] of [
      ['grand-salon', '12-grand-salon.png'],
      ['sky-spa', '13-sky-spa.png'],
      ['dining-gallery', '13b-dining-gallery.png'],
      ['master-suite', '13c-master-suite.png'],
    ]) {
      await page.evaluate((r) => window.__PREMIER_DEBUG__.actions.enterRoom(r, 'PH20'), slug);
      await waitFrames(page, 5);
      await page.screenshot({ path: path.join(OUT_DIR, file) });
    }

    // All 3 arrival hotspots
    for (const [spot, file] of [
      ['fountain', '14-fountain-court.png'],
      ['entrance', '15-entrance.png'],
      ['porte-cochere', '15b-porte-cochere.png'],
    ]) {
      await page.evaluate((s) => window.__PREMIER_DEBUG__.actions.enterArrival(s), spot);
      await waitFrames(page, 5);
      await page.screenshot({ path: path.join(OUT_DIR, file) });
    }

    // 16 Book a viewing dialog over 13B open floor
    await page.evaluate(() => {
      window.__PREMIER_DEBUG__.actions.selectFloor('13B');
      window.__PREMIER_DEBUG__.snapOpening('13B');
    });
    await waitFrames(page, 4);
    await page.evaluate(() => window.__PREMIER_DEBUG__.actions.openBooking('13B'));
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(OUT_DIR, '16-book-a-viewing.png') });

    await page.fill('#bk-name', 'Maya Lin');
    await page.fill('#bk-email', 'maya@example.com');
    await page.fill('#bk-date', '2027-02-10');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(450);
    const receiptDialog = await page.textContent('[role="dialog"]');
    report.desktop.bookingShowsConceptDisclosure = Boolean(
      receiptDialog && receiptDialog.includes('fictional architectural concept'),
    );
    report.desktop.bookingGreetsFirstName = Boolean(receiptDialog && receiptDialog.includes('Maya'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    report.desktop.bookingClosedOnEsc = await page.evaluate(() => !window.__PREMIER_DEBUG__.getState().isBookingOpen);

    // 2. Responsive Viewport Matrix Audit (Desktop, Tablet, Mobile, Landscape)
    const matrix = [
      { name: 'desktop-1440', width: 1440, height: 900, mobile: false },
      { name: 'laptop-1366', width: 1366, height: 768, mobile: false },
      { name: 'tablet-768', width: 768, height: 1024, mobile: false },
      { name: 'phone-430', width: 430, height: 932, mobile: true },
      { name: 'phone-375', width: 375, height: 812, mobile: true },
      { name: 'phone-360', width: 360, height: 800, mobile: true },
      { name: 'landscape-844', width: 844, height: 390, mobile: true },
    ];
    for (const vp of matrix) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.evaluate(() => window.__PREMIER_DEBUG__.actions.selectTowerOverview());
      await waitFrames(page, 3);
      const metrics = await page.evaluate(() => ({
        noHorizOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        navVisible: Boolean(document.getElementById('premier-main-nav')),
      }));
      report.viewports.push({ ...vp, ...metrics });
    }

    await ctx.close();

    // 3. Dedicated Mobile 390x844 DPR 2 touch viewport captures
    const mCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mCtx.newPage();
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`mobile console.error: ${msg.text()}`);
    });
    mPage.on('pageerror', (err) => errors.push(`mobile pageerror: ${err.message}`));

    await mPage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await mPage.evaluate(() => sessionStorage.setItem('premier_preloader_seen_v1', '1'));
    await mPage.reload({ waitUntil: 'domcontentloaded' });
    await mPage.waitForFunction(() => window.__PREMIER_DEBUG__?.getState().isPreloaderDone === true, null, { timeout: 15000 });
    await mPage.evaluate(() => window.__PREMIER_DEBUG__.setReducedMotion(true));
    await waitFrames(mPage, 5);
    await mPage.screenshot({ path: path.join(OUT_DIR, '17a-phone-hero.png') });

    await mPage.evaluate(() => {
      window.__PREMIER_DEBUG__.actions.selectFloor('13B');
      window.__PREMIER_DEBUG__.snapOpening('13B');
    });
    await waitFrames(mPage, 5);
    await mPage.screenshot({ path: path.join(OUT_DIR, '17b-phone-floor.png') });

    await mPage.evaluate(() => window.__PREMIER_DEBUG__.actions.enterRoom('living', '13B'));
    await waitFrames(mPage, 5);
    await mPage.screenshot({ path: path.join(OUT_DIR, '17c-phone-room.png') });

    await mPage.evaluate(() => window.__PREMIER_DEBUG__.actions.enterArrival('fountain'));
    await waitFrames(mPage, 5);
    await mPage.screenshot({ path: path.join(OUT_DIR, '17d-phone-arrival.png') });
    await mCtx.close();

    // 4. Reduced Motion + Non-WebGL Light Tour Fallback verification
    const rmCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto('http://127.0.0.1:4173/?unit=13B&room=living&time=17-40', { waitUntil: 'domcontentloaded' });
    await rmPage.waitForFunction(() => window.__PREMIER_DEBUG__?.getState().isPreloaderDone === true, null, { timeout: 8000 });
    const deepState = await rmPage.evaluate(() => window.__PREMIER_DEBUG__.getState());
    report.chaosAndA11y.reducedMotionDeepLink = deepState;
    await rmCtx.close();

    // Light Tour fallback when WebGL is unavailable
    const noGlCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const noGlPage = await noGlCtx.newPage();
    await noGlPage.addInitScript(() => {
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === 'webgl' || type === 'webgl2') return null;
        return origGetContext.call(this, type, ...args);
      };
    });
    await noGlPage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await noGlPage.waitForTimeout(300);
    const lightTourHeading = await noGlPage.textContent('h1');
    const unitButtonsCount = await noGlPage.locator('section[aria-label="All 33 residences"] button').count();
    report.chaosAndA11y.lightTourFallback = {
      rendered: Boolean(lightTourHeading && lightTourHeading.includes('13B')),
      unitButtonsCount,
    };
    await noGlCtx.close();
  } finally {
    await browser.close();
    server.kill();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (errors.length > 0) {
    console.error('Errors detected:', errors);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
