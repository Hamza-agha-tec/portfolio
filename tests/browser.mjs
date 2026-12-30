// Checks the site in a real browser. Start the site first, then run
//   npm run test:browser
// SITE can name another address, and CHROME another Chromium browser.
// The computer needs a graphics card, because the scene is really drawn.
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { byId, SECTION_IDS } from '../content/sections.js';
import { chapter, LENGTH, PLACES, pose, SHOWS, STOPS, WORK } from '../lib/intro/timeline.js';

const SITE = (process.env.SITE || 'http://localhost:3000').replace(/\/$/, '');
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path));
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function until(check, what, limit = 40000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    try {
      if (await check()) return;
    } catch {
      // The page is between two documents.
    }
    await sleep(100);
  }
  assert.fail('Timed out: ' + what);
}

// A browser with one tab, driven through the Chrome DevTools protocol.
async function launch(...options) {
  assert.ok(CHROME, 'No browser found. Set CHROME to the path of one.');
  const profile = mkdtempSync(join(tmpdir(), 'portfolio-test-'));
  const args = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars'];
  const child = spawn(CHROME, [...args, '--user-data-dir=' + profile, ...options, 'about:blank']);
  const exit = new Promise((done) => child.once('exit', done));
  const port = join(profile, 'DevToolsActivePort');
  await until(() => readFileSync(port, 'utf8').includes('\n'), 'the browser did not start');
  const address = 'http://127.0.0.1:' + readFileSync(port, 'utf8').split('\n')[0] + '/json/list';
  const tab = (await (await fetch(address)).json()).find((target) => target.type === 'page');
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done, fail) => Object.assign(socket, { onopen: done, onerror: fail }));
  const errors = [],
    calls = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (id) {
      const [done, fail] = calls.get(id);
      calls.delete(id);
      if (error) fail(new Error(error.message));
      else done(result);
    } else if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
    } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '));
    } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      errors.push(params.entry.text + ' ' + (params.entry.url || ''));
    }
  };
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      calls.set(++id, [done, fail]);
      socket.send(JSON.stringify({ id, method, params }));
    });
  for (const domain of ['Page', 'Runtime', 'Log']) await send(domain + '.enable');
  // Runs a function in the page, with arguments which can be written as JSON.
  const run = async (fn, ...input) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(input)})`,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  return {
    errors,
    send,
    run,
    async size(width, height, mobile = false) {
      await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 });
    },
    async open(path) {
      // A new document, so no scroll position is restored.
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: SITE + path });
    },
    async key(code, key = code) {
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code, key });
    },
    async mouse(type, { x, y }, held = type === 'mousePressed') {
      const button = type === 'mouseMoved' && !held ? 'none' : 'left';
      await send('Input.dispatchMouseEvent', { type, x, y, button, buttons: held ? 1 : 0, clickCount: 1 });
    },
    async close() {
      await send('Browser.close').catch(() => {});
      await Promise.race([exit, sleep(4000)]);
      child.kill();
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
      } catch {
        console.warn('Could not remove ' + profile);
      }
    },
  };
}

describe('The 3D introduction', { concurrency: false }, () => {
  let page;
  const state = () =>
    page.run(() => {
      const track = document.querySelector('[data-intro]');
      return {
        status: track.dataset.intro,
        waiting: track.hasAttribute('data-waiting'),
        chapter: track.dataset.chapter,
        position: Number(track.dataset.position),
        title: document.querySelector('section[aria-label="Current chapter"] h2')?.textContent,
        dialog: document.querySelector('dialog[open] h2')?.textContent,
      };
    });
  const ready = () => until(async () => (await state()).status === 'ready', 'the scene did not open');
  const scroll = (to) =>
    page.run((part) => {
      const track = document.querySelector('[data-intro]');
      const stage = document.querySelector('canvas').parentElement;
      scrollTo({ top: (track.offsetHeight - stage.clientHeight) * part, behavior: 'instant' });
    }, to / LENGTH);
  const arrive = (to) =>
    until(async () => {
      const { position, waiting, chapter: name } = await state();
      return !waiting && Math.abs(position - to) < 0.03 && name === chapter(pose(to));
    }, 'no arrival at ' + to);
  // Clicks where a visitor would, so anything lying on top of the control is found.
  const click = (name) =>
    page.run((name) => {
      const root = document.querySelector('dialog[open]') || document;
      // The lines of the menu start with a number, which is only a decoration.
      const text = (el) => el.textContent.trim().replace(/^\d\d/, '');
      const found = [...root.querySelectorAll('button, a')].find(
        (el) => el.checkVisibility() && [el.getAttribute('aria-label'), text(el)].includes(name)
      );
      if (!found) throw new Error('No control named ' + name);
      found.scrollIntoView({ block: 'nearest' });
      const { x, y, width, height } = found.getBoundingClientRect();
      const top = document.elementFromPoint(x + width / 2, y + height / 2);
      if (!found.contains(top)) throw new Error(name + ' is covered by ' + top?.outerHTML.slice(0, 90));
      found.click();
    }, name);
  // The space around the text of the current chapter, in pixels.
  const space = () =>
    page.run(() => {
      const box = (query) => document.querySelector(query).getBoundingClientRect();
      const parts = document.querySelectorAll('section[aria-label="Current chapter"] :is(h2, p, button, a)');
      const text = [...parts].map((el) => el.getBoundingClientRect());
      return {
        above: Math.min(...text.map((r) => r.top)) - box('header').bottom,
        below: box('footer').top - Math.max(...text.map((r) => r.bottom)),
        left: Math.min(...text.map((r) => r.left)),
        right: innerWidth - Math.max(...text.map((r) => r.right)),
        sideways: innerWidth - document.documentElement.scrollWidth,
      };
    });
  const tour = async (stops) => {
    for (const stop of stops) {
      await scroll(stop);
      await arrive(stop);
      if (stop < STOPS[1]) continue;
      if (stop === STOPS[2]) {
        // The desktop has its own bars, so only its windows are checked.
        assert.ok(
          await page.run(() => {
            const input = document.querySelector('[data-os] input[name="command"]');
            const rect = input.getBoundingClientRect();
            return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === input;
          }),
          'The terminal input must be reachable'
        );
        continue;
      }
      for (const [side, room] of Object.entries(await space()))
        assert.ok(room >= 0, `The text at ${stop} has ${room} pixels ${side}`);
    }
  };

  before(async () => {
    const answer = await fetch(SITE).catch(() => null);
    assert.ok(answer?.ok, 'Start the site first. Nothing answers at ' + SITE);
    page = await launch();
  });
  after(() => page?.close());
  beforeEach(() => {
    page.errors.length = 0;
  });

  test('Every stop opens on a desktop, scrolling down and up again', async () => {
    await page.size(1366, 768);
    await page.open('/');
    await ready();
    await tour(STOPS);
    await tour(STOPS.slice(0, -1).reverse());
    assert.deepEqual(page.errors, []);
  });

  test('The keyboard, the menu and the panels work', async () => {
    await page.key('PageDown');
    await arrive(STOPS[1]);
    await click('More about me');
    assert.ok((await state()).dialog);
    await click('Close');
    await click('Menu');
    await click('Projects');
    await arrive(WORK);
    await scroll(SHOWS[1]);
    await arrive(SHOWS[1]);
    const { title } = await state();
    await click('3D preview');
    await click('Back to disk');
    const disk = await page.run(async () => {
      // The disk can be clicked as soon as it is drawn again.
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      return { x: Math.round(innerWidth * 0.7), y: Math.round(innerHeight * 0.5) };
    });
    await page.mouse('mousePressed', disk);
    await page.mouse('mouseReleased', disk);
    assert.equal((await state()).dialog, title);
    await click('Close');
    await click('Open demo');
    assert.equal((await state()).dialog, title);
    await click('Close');
    assert.equal((await state()).dialog, undefined);
    assert.deepEqual(page.errors, []);
  });

  test('Journey prints three pages with matching details and a reversible preview', async () => {
    await page.size(1060, 650);
    await page.open('/education');
    await ready();
    for (const [step, title] of [
      [5, 'Study'],
      [6, 'ArtiShop'],
      [7, 'Client work'],
    ]) {
      await scroll(SHOWS[step]);
      await arrive(SHOWS[step]);
      const point = { x: 750, y: 266 };
      await page.mouse('mousePressed', point);
      await page.mouse('mouseReleased', point);
      await until(async () => (await state()).dialog === title, 'missing ' + title);
      await click('Close');
      await click('3D preview');
      await click('Back to printer');
    }
    await page.size(1366, 768);
    assert.deepEqual(page.errors, []);
  });

  test('The disks, the keys and the power button of the computer work', async () => {
    // The label of a part is placed at its upper edge, so the part is just below.
    const spot = (part) =>
      page.run((part) => {
        const { style } = document.querySelector(`[data-part="${part}"]`);
        const { clientWidth, clientHeight } = document.querySelector('canvas');
        const at = (value, size) => (parseFloat(value) / 100) * size;
        return {
          x: at(style.getPropertyValue('--anchor-x'), clientWidth),
          y: at(style.top, clientHeight) + 11,
        };
      }, part);
    const label = () => page.run(() => document.querySelector('[data-part][data-near]')?.textContent);
    const point = async (part, text) => {
      await until(async () => {
        await page.mouse('mouseMoved', await spot(part));
        return (await label()) === text;
      }, 'no label ' + text);
    };
    const press = async (part) => {
      const at = await spot(part);
      await page.mouse('mousePressed', at);
      await page.mouse('mouseReleased', at);
    };
    const opened = (title) =>
      until(async () => (await state()).dialog === title, 'not opened: ' + title, 9000);

    await page.open('/');
    await ready();
    await point('projects', 'Open projects');
    await press('projects');
    await opened(byId('projects').title);
    await click('Close');
    for (const letter of 'skills') await page.key('Key' + letter.toUpperCase(), letter);
    await page.key('Enter');
    await opened(byId('skills').title);
    await click('Close');

    await point('power', 'Switch off');
    await press('power');
    await point('power', 'Switch on');
    // Whoever goes on switches it on, and the desk is out of reach there.
    await scroll(STOPS[2]);
    await arrive(STOPS[2]);
    assert.ok(await page.run(() => document.querySelector('[data-part]').parentElement.hidden));
    await scroll(0);
    await arrive(0);
    await point('power', 'Switch off');

    await page.size(390, 844, true);
    await page.open('/');
    await ready();
    await click('Open skills');
    await opened(byId('skills').title);
    await click('Close');
    await page.size(1366, 768);
    assert.deepEqual(page.errors, []);
  });

  test('The windows of Hamza OS can be moved, raised and closed', async () => {
    await page.size(1366, 768);
    await page.open('/');
    await ready();
    await scroll(STOPS[2]);
    await arrive(STOPS[2]);
    // Every open window, with its place, from the back to the front.
    const windows = () =>
      page.run(() =>
        [...document.querySelectorAll('[data-window]')]
          .filter((el) => !el.hidden)
          .sort((a, b) => a.style.zIndex - b.style.zIndex)
          .map((el) => [el.dataset.window, Math.round(el.offsetLeft), Math.round(el.offsetTop)])
      );
    const names = async () => (await windows()).map(([name]) => name);
    const spot = (query) =>
      page.run((query) => {
        const { x, y, width, height } = document.querySelector(query).getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      }, query);
    const press = async (at) => {
      await page.mouse('mousePressed', at);
      await page.mouse('mouseReleased', at);
    };
    const drag = async (name, dx, dy) => {
      const { x, y } = await spot(`[data-window="${name}"] > div`);
      await page.mouse('mousePressed', { x, y });
      await page.mouse('mouseMoved', { x: x + dx, y: y + dy }, true);
      await page.mouse('mouseReleased', { x: x + dx, y: y + dy });
    };

    await drag('terminal', 400, 40);
    await press(await spot('[data-app="projects"]'));
    assert.deepEqual(await names(), ['terminal', 'projects']);
    // A window at the back moves at once, and comes to the front.
    const [[, x, y]] = await windows();
    await drag('terminal', -30, -50);
    assert.deepEqual((await windows())[1], ['terminal', x - 30, y - 50]);
    // One click closes a window at the back.
    await press(await spot('[data-window="projects"] [aria-label^="Close"]'));
    assert.deepEqual(await names(), ['terminal']);

    // Escape closes a window after a click on its text, and the focus goes on.
    await press(await spot('[data-app="about"]'));
    await press(await spot('[data-window="about"] p'));
    await page.key('Escape');
    assert.deepEqual(await names(), ['terminal']);
    assert.ok(await page.run(() => document.activeElement.name === 'command'));
    await click('Minimize Terminal');
    assert.deepEqual(await names(), []);
    assert.equal(await page.run(() => document.activeElement.dataset.app), 'terminal');
    await click('Show Terminal');
    await page.send('Input.insertText', { text: 'experience' });
    await page.run(() => document.querySelector('[data-window="terminal"] form').requestSubmit());
    assert.deepEqual(await names(), ['terminal', 'freelance']);

    // Shutting down leads back to the desk, where the computer goes dark.
    await click('Shut down');
    await arrive(0);
    await until(
      () => page.run(() => !!document.querySelector('[aria-label="Switch on the computer"]')),
      'still on'
    );
    assert.deepEqual(page.errors, []);
  });

  test('Nothing is drawn behind Hamza OS, which covers the whole picture', async () => {
    await page.size(1366, 768);
    await page.open('/');
    await ready();
    await page.run(() => {
      window.drawn = 0;
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const draw = WebGL2RenderingContext.prototype[name];
        WebGL2RenderingContext.prototype[name] = function (...input) {
          window.drawn++;
          return draw.apply(this, input);
        };
      }
    });
    const drawn = async () => {
      await page.run(() => (window.drawn = 0));
      await sleep(500);
      return page.run(() => window.drawn);
    };
    assert.ok((await drawn()) > 0, 'the desk is drawn');
    await scroll(STOPS[2]);
    await arrive(STOPS[2]);
    // The later chapters are still built there.
    await until(async () => !(await drawn()), 'the scene is drawn behind the windows');
    await scroll(STOPS[1]);
    await arrive(STOPS[1]);
    assert.ok((await drawn()) > 0, 'the desk is back');
  });

  test('Hamza Mail keeps the draft and the finale can power down the computer', async () => {
    await page.size(390, 844, true);
    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      await page.open('/contact');
      await ready();
      await arrive(LENGTH);
      await page.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 195, y: 304 }],
      });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await until(async () => (await state()).dialog?.trim() === 'Hamza Mail', 'the envelope did not open');
      assert.equal(await page.run(() => document.querySelector('dialog form').checkValidity()), false);
      await page.run(() => document.querySelector('dialog input').focus());
      await page.send('Input.insertText', { text: 'A new project' });
      await click('Close');
      await click('Write email');
      assert.equal(await page.run(() => document.querySelector('dialog input').value), 'A new project');
      await click('Close');
      await scroll(STOPS[2]);
      await arrive(STOPS[2]);
      await page.run(() => document.querySelector('[data-app="contact"]').click());
      assert.equal(
        await page.run(() => document.querySelector('[data-window="contact"] input').value),
        'A new project'
      );
      await scroll(LENGTH);
      await arrive(LENGTH);
      await page.send('Emulation.setEmulatedMedia', { features: [] });
      await click('Shut down');
      await arrive(0);
      await until(
        () => page.run(() => !!document.querySelector('[aria-label="Switch on the computer"]')),
        'the monitor stayed on'
      );
      assert.deepEqual(page.errors, []);
    } finally {
      await page.send('Emulation.setEmulatedMedia', { features: [] });
      await page.size(1366, 768);
    }
  });

  test('The scene comes back after the graphics context is lost', async () => {
    await page.open('/about');
    await ready();
    await click('Projects');
    await arrive(WORK);
    await page.run(() => {
      const canvas = document.querySelector('canvas');
      canvas.id = 'lost';
      canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    });
    await until(async () => (await state()).waiting, 'the loss was not noticed');
    await until(() => page.run(() => !!document.querySelector('canvas:not(#lost)')), 'no new scene');
    await until(async () => !(await state()).waiting, 'the scene did not come back');
    assert.equal(await page.run(() => document.querySelectorAll('canvas').length), 1);
    await arrive(WORK);
    await scroll(STOPS[1]);
    await arrive(STOPS[1]);
  });

  test('Every stop fits a phone, and turning it keeps the place', async () => {
    await page.size(390, 844, true);
    await page.open('/');
    await ready();
    await tour(STOPS);
    for (const stop of [SHOWS[2], STOPS[4]]) {
      await scroll(stop);
      await arrive(stop);
      for (const [width, height] of [
        [844, 390],
        [390, 844],
      ]) {
        await page.size(width, height, true);
        await until(
          () => page.run((w) => document.querySelector('canvas').clientWidth === w, width),
          'the stage did not turn'
        );
        await sleep(400);
        await arrive(stop);
      }
    }
    assert.deepEqual(page.errors, []);
  });

  for (const id of SECTION_IDS)
    test(`The link /${id} opens its chapter`, async () => {
      await page.size(1366, 768);
      await page.open('/' + id);
      await ready();
      await arrive(PLACES[id]);
      assert.ok((await state()).title);
      assert.deepEqual(page.errors, []);
    });

  test('With reduced motion, jumps are immediate', async () => {
    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await page.open('/');
    await ready();
    await click('About');
    await arrive(STOPS[1]);
    await click('Contact');
    await arrive(LENGTH > PLACES.contact ? PLACES.contact : LENGTH);
    await page.send('Emulation.setEmulatedMedia', { features: [] });
    assert.deepEqual(page.errors, []);
  });

  test('The picture stays after a phone is turned', async () => {
    // A picture compresses to far fewer bytes when the scene is missing.
    const weight = async () =>
      (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data.length;
    // With reduced motion nothing is drawn at a stop, so a lost picture would stay lost.
    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await page.size(844, 390, true);
    await page.open('/skills');
    await ready();
    const stop = STOPS.find((s) => s > PLACES.skills);
    await scroll(stop);
    await arrive(stop);
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [390, 844],
    ]) {
      await page.size(width, height, true);
      await sleep(500);
      await arrive(stop);
      const pictures = [];
      for (let i = 0; i < 4; i++) {
        pictures.push(await weight());
        await sleep(250);
      }
      await page.run(() => (document.querySelector('[data-intro] canvas').style.visibility = 'hidden'));
      const empty = await weight();
      await page.run(() => (document.querySelector('[data-intro] canvas').style.visibility = ''));
      assert.ok(Math.min(...pictures) > empty * 1.4, `${width}x${height}: ${pictures}, empty ${empty}`);
    }
    await page.send('Emulation.setEmulatedMedia', { features: [] });
    await page.size(1366, 768);
    assert.deepEqual(page.errors, []);
  });

  test('The sound starts with its switch, follows the visitor and is silent at rest', async () => {
    // Counts what is played.
    const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{
        const Real = AudioContext;
        window.heard = { contexts: [], sounds: 0 };
        window.AudioContext = class extends Real {
          constructor() { super(); heard.contexts.push(this); }
          createOscillator() { heard.sounds++; return super.createOscillator(); }
          createBufferSource() { heard.sounds++; return super.createBufferSource(); }
        };
      }`,
    });
    const sounds = () => page.run(() => heard.sounds);
    const running = () => page.run(() => heard.contexts.map((context) => context.state).join());
    // Something is played because of what the visitor does.
    const plays = async (what, action) => {
      const before = await sounds();
      await action();
      await until(async () => (await sounds()) > before, 'no sound: ' + what, 5000);
    };
    await page.size(1366, 768);
    await page.open('/');
    await ready();
    await page.key('KeyA', 'a');
    await sleep(300);
    assert.deepEqual([await running(), await sounds()], ['', 0]);
    await click('Sound');
    await until(
      async () => (await running()) === 'running' && (await sounds()) > 4,
      'the sound did not start'
    );
    await until(
      async () => {
        const before = await sounds();
        await sleep(1500);
        return (await sounds()) === before;
      },
      'it is never silent after the computer has started',
      15000
    );
    await plays('a key', () => page.key('KeyA', 'a'));
    await plays('the power button', () =>
      page.run(() => document.querySelector('[data-part="power"]').click())
    );
    await sleep(400);
    for (const stop of STOPS.slice(1, 3)) {
      await plays('the way to ' + stop, () => page.key('PageDown'));
      await arrive(stop);
    }
    await sleep(600);
    await plays('the terminal', async () => {
      await page.run(() => document.querySelector('[data-os] input[name="command"]').focus());
      await page.key('KeyA', 'a');
    });
    // Switched off, the audio hardware is released.
    await page.run(() => document.querySelector('[data-os] button[aria-label="Sound"]').click());
    await until(async () => (await running()) === 'suspended', 'the sound did not stop', 5000);
    const last = await sounds();
    await scroll(7.5);
    await arrive(7.5);
    assert.equal(await sounds(), last);
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    assert.deepEqual(page.errors, []);
  });

  test('Without JavaScript the plain page is shown', async () => {
    await page.send('Emulation.setScriptExecutionDisabled', { value: true });
    await page.open('/');
    await until(
      () => page.run(() => document.querySelector('#plain')?.checkVisibility()),
      'the plain page is hidden'
    );
    assert.ok(await page.run(() => !document.querySelector('[data-intro]').checkVisibility()));
    await page.send('Emulation.setScriptExecutionDisabled', { value: false });
  });
});

test('Without a graphics card the canvas keeps its picture between frames', async () => {
  const page = await launch('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  try {
    await page.size(390, 844);
    await page.open('/');
    await until(
      () => page.run(() => document.querySelector('[data-intro]').dataset.intro === 'ready'),
      'the scene did not open'
    );
    const kept = await page.run(
      () =>
        document.querySelector('[data-intro] canvas').getContext('webgl2').getContextAttributes()
          .preserveDrawingBuffer
    );
    assert.equal(kept, true);
    assert.deepEqual(page.errors, []);
  } finally {
    await page.close();
  }
});

test('Without WebGL the plain page is shown, at the linked section', async () => {
  const page = await launch('--disable-3d-apis');
  try {
    await page.size(1366, 768);
    await page.open('/projects');
    await until(
      () => page.run(() => document.querySelector('#plain')?.checkVisibility()),
      'the plain page did not appear'
    );
    const top = await page.run(() => document.querySelector('#c-projects').getBoundingClientRect().top);
    assert.ok(Math.abs(top) < 60, 'The section starts at ' + top);
    for (const id of SECTION_IDS)
      assert.ok(await page.run((id) => document.querySelector(id).textContent.length > 80, '#c-' + id));
  } finally {
    await page.close();
  }
});
