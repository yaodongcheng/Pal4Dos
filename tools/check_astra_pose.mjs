// Read-only, offline comparison against the current built preview. No server,
// no source replacement, no dependency on the Astra working tree.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const build = path.join(root, 'dist', 'preview');
const local = path.join(root, 'docs', '.local');
const { chromium } = createRequire(path.join(local, 'browser-test', 'package.json'))('playwright-core');
const sha = b => createHash('sha256').update(b).digest('hex');
const archive = path.join(root, 'vendor', 'astra-engine-0.27.0.tgz');
const hash = sha(readFileSync(archive));
assert.equal(hash, 'b5532b093cf20a9720816623261f6d98ac8497397d01795e8b24917816a93f62');
const member = name => execFileSync('tar', ['-xOf', archive, 'package/' + name]);
const pkg = JSON.parse(member('package.json'));
assert.equal(pkg.name, '@astra/engine');
assert.equal(pkg.version, '0.27.0');
const animation = member(pkg.exports['./animation'].replace(/^\.\//, ''));
const origin = 'http://127.0.0.1';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const errors = [];
  const page = await browser.newPage({ viewport: {width: 1100, height: 780}, serviceWorkers: 'block' });
  const files = {};
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url()));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/astra-animation.js')
      return route.fulfill({body: animation, contentType: 'text/javascript'});
    const file = path.resolve(build, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(build + path.sep)) return route.abort();
    const body = readFileSync(file);
    files[url.pathname] = sha(body);
    const type = {'.js':'text/javascript', '.css':'text/css', '.png':'image/png',
      '.html':'text/html', '.svg':'image/svg+xml', '.glb':'model/gltf-binary'}[path.extname(file)];
    return route.fulfill({body, contentType: type || 'application/octet-stream'});
  });
  await page.goto(origin + '/index.html');
  await page.waitForFunction(() => window.__pal4Preview?.ready);
  const index = await page.evaluate(() => window.PAL4_PREVIEW_DATA);
  const report = {schema: index.schema, build: index.builtAtUtc, engine: pkg.version, hash,
    chrome: browser.version(), fractions: [0, .23, .5, .77, .999], assets: [], errors, files};
  for (const id of index.characterOrder) {
    const results = await page.evaluate(async ({id, fractions}) => {
      const {createPoseWriter} = await import('/astra-animation.js');
      const api = window.__pal4Preview;
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const require = (ok, why) => { if (!ok) throw Error(id + ': ' + why); };
      const maxError = (a, start, b, length = b.length) => {
        let max = 0;
        for (let i=0; i<length; i++) max = Math.max(max, Math.abs(a[start+i] - b[i]));
        require(Number.isFinite(max), 'non-finite matrix');
        return max;
      };
      const gl = document.querySelector('#scene').getContext('webgl2');
      async function pixels() {
        await nextFrame();
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const out = new Uint8Array(w*h*4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
        require(gl.getError() === gl.NO_ERROR && out.some(x=>x), 'no WebGL frame');
        return out;
      }
      await api.selectCharacter(id);
      require(api.currentId === id, 'character selection');
      const groups = new Map();
      for (const clip of window.PAL4_PREVIEW_DATA.characters[id].animations) {
        const key = clip.asset || id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(clip.name);
      }
      const rows = [];
      for (const [key, names] of groups) {
        let skeleton, writer, pose, output, hooks;
        const row = {key, clips: names.length, samples: 0, maxSkin: 0, maxHook: 0,
          normalizedSkin: 0, maxQuaternionDrift: 0};
        for (const name of names) {
          require(await api.selectAnimation(name), 'animation ' + name);
          api.setPaused(true);
          const state = api.state;
          require((state.assetId || id) === key && state.currentAnimation === name && state.duration>0, 'clip binding');
          const visible = new Set();
          api.scene.traverseVisible(obj => { if (obj.isSkinnedMesh) visible.add(obj.skeleton); });
          require(visible.size === 1, 'expected shared skin');
          const [active] = visible;
          if (!skeleton) {
            skeleton = active;
            const {bones, boneInverses} = skeleton;
            const parents = bones.map(b => bones.indexOf(b.parent));
            require(parents.filter(p=>p<0).length === 1 && parents.every((p,i)=>p<i), 'non-topological skin');
            hooks = bones.flatMap((b,i) => /^hook_/i.test(b.name) ? [i] : []);
            row.joints = bones.length;
            row.hooks = hooks.map(i=>bones[i].name);
            writer = createPoseWriter(parents, boneInverses.flatMap(m => Array.from(m.elements)), hooks);
            pose = new Float64Array(bones.length * 7);
            output = new Float32Array(writer.stride);
          }
          require(active === skeleton, 'skeleton changed within asset');
          const n = skeleton.bones.length;
          for (const f of fractions) {
            api.setTime(state.duration*f);
            api.scene.updateMatrixWorld(true);
            skeleton.update();
            skeleton.bones.forEach((b,i) => {
              require(b.scale.x === 1 && b.scale.y === 1 && b.scale.z === 1, 'non-unit scale');
              b.position.toArray(pose, i*7);
              b.quaternion.toArray(pose, i*7+3);
            });
            writer.write(output, 0, pose);
            const delta = maxError(output, 0, skeleton.boneMatrices, n*16);
            if (delta > row.maxSkin) {
              row.maxSkin = delta;
              row.worst = {name, fraction:f};
            }
            hooks.forEach((j,i) => {
              row.maxHook = Math.max(row.maxHook, maxError(output,(n+i)*16,skeleton.bones[j].matrixWorld.elements));
            });
            // Separate diagnostic, never use it as a replacement for the unmodified
            // baseline. Astra normalizes before composing the local bone matrices.
            const checkFrame = name === names[0] && f === .5;
            let normalized;
            try {
              skeleton.bones.forEach(b => {
                const q = b.quaternion, len = q.length();
                row.maxQuaternionDrift = Math.max(row.maxQuaternionDrift,Math.abs(len-1));
                q.set(q.x/len,q.y/len,q.z/len,q.w/len);
              });
              api.scene.updateMatrixWorld(true);
              skeleton.update();
              row.normalizedSkin = Math.max(row.normalizedSkin,maxError(output,0,skeleton.boneMatrices,n*16));
              if (checkFrame) normalized = skeleton.boneMatrices.slice(0,n*16);
            } finally {
              skeleton.bones.forEach((b,i) => b.quaternion.fromArray(pose,i*7+3));
              api.scene.updateMatrixWorld(true);
              skeleton.update();
            }
            row.samples++;
            if (!checkFrame) continue;
            // Same camera, renderer, pose and textures. Replace only the palette in
            // this disposable browser instance. Three pads boneTextures to squares.
            const before = await pixels();
            const repeat = await pixels();
            const update = skeleton.update;
            let calls = 0, after, control, palette = output.subarray(0,n*16);
            try {
              skeleton.update = () => {
                calls++;
                skeleton.boneMatrices.set(palette);
                if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
              };
              after = await pixels();
              require(calls > 0 && before.length === after.length, 'palette was not drawn');
              calls = 0;
              palette = normalized;
              control = await pixels();
              require(calls > 0 && control.length === after.length, 'control was not drawn');
            } finally { skeleton.update = update; skeleton.update(); }
            let changed = 0, peak = 0, baselineChanged = 0, normalizedChanged = 0;
            for (let k=0; k<before.length; k+=4) {
              let diff = 0;
              let unstable = false, mismatch = false;
              for (let j=k; j<k+4; j++) {
                diff = Math.max(diff, Math.abs(before[j]-after[j]));
                if (before[j] !== repeat[j]) unstable = true;
                if (control[j] !== after[j]) mismatch = true;
              }
              if (unstable) baselineChanged++;
              if (mismatch) normalizedChanged++;
              if (diff) changed++;
              peak = Math.max(peak, diff);
            }
            row.frame = {name, fraction:f, baselineChanged, changed, normalizedChanged, peak, pixels:before.length/4};
          }
        }
        rows.push(row);
      }
      return rows;
    }, {id, fractions:report.fractions});
    for (const r of results) console.log(r.key, r.clips, r.samples, r.maxSkin, r.maxHook, r.frame);
    report.assets.push(...results);
  }
  mkdirSync(local, {recursive:true});
  writeFileSync(path.join(local, 'astra-pose-check.json'), JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(errors, []);
  assert.ok(report.assets.length && report.assets.every(r=>r.frame && r.samples === r.clips*report.fractions.length));
  assert.ok(report.assets.every(r=>r.frame.baselineChanged===0), 'unstable reference frame');
  // Report observed differences without silently accepting a pixel tolerance.
  if (process.argv.includes('--exact')) assert.ok(report.assets.every(r=>r.frame.changed===0),
    'Astra palette did not reproduce all reference pixels');
} finally { await browser.close(); }
