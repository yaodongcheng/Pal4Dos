import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from './vendor/three/examples/jsm/controls/OrbitControls.js';

const DATA = window.PAL4_PREVIEW_DATA;
const $ = (id) => document.getElementById(id);
const dom = {
  app: $('app'),
  stage: $('stage'),
  canvas: $('scene'),
  loading: $('loading'),
  loadingText: $('loadingText'),
  loadingSub: $('loadingSub'),
  fatal: $('fatalError'),
  charName: $('charName'),
  charId: $('charId'),
  roleLabel: $('roleLabel'),
  charBrief: $('charBrief'),
  castFilter: $('castFilter'),
  castGrid: $('castGrid'),
  animationSelect: $('animationSelect'),
  playButton: $('playButton'),
  restartButton: $('restartButton'),
  timeSlider: $('timeSlider'),
  curTime: $('curTime'),
  durTime: $('durTime'),
  speedGroup: $('speedGroup'),
  loopToggle: $('loopToggle'),
  stuntSection: $('stuntSection'),
  stuntGrid: $('stuntGrid'),
  statGrid: $('statGrid'),
  mainTextures: $('mainTextures'),
  allTextures: $('allTextures'),
  autoRotate: $('autoRotate'),
  resetView: $('resetView'),
  libraryFiles: $('libraryFiles'),
  librarySize: $('librarySize'),
  textureDialog: $('textureDialog'),
  dialogTitle: $('dialogTitle'),
  allTextureGrid: $('allTextureGrid'),
  closeDialog: $('closeDialog'),
};

if (!DATA || !DATA.characters) {
  throw new Error('缺少 preview-data.js。请先运行 tools/build_preview.py。');
}

const CAST = DATA.characterOrder.map((id) => ({ id, ...DATA.characters[id] }));
const CAST_BY_ID = new Map(CAST.map((character) => [character.id, character]));
const GROUPS = Array.isArray(DATA.characterGroups) && DATA.characterGroups.length
  ? DATA.characterGroups
  : [{ id: 'all', label: '角色', members: DATA.characterOrder }];
const numberFormat = new Intl.NumberFormat('zh-CN');
const compactNumber = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });

const PLAY_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.8 3.6 16 10l-9.2 6.4V3.6Z" fill="currentColor"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5.3" y="4.2" width="3.1" height="11.6" rx="0.8" fill="currentColor"/><rect x="11.6" y="4.2" width="3.1" height="11.6" rx="0.8" fill="currentColor"/></svg>';

let renderer;
let scene;
let camera;
let controls;
let loader;
let groundDisc;
let activeAction = null;
let current = null;
let currentId = null;
let requestSequence = 0;
let animationSequence = 0;
let playing = true;
let speed = 1;
let loopEnabled = true;
let duration = 0;
let userMovedCamera = false;
let lastFrameMs = 0;
let castButtons = new Map();
let castFilters = new Map();
const assetCache = new Map();
const assetPromises = new Map();

function formatCount(value) {
  return numberFormat.format(Math.round(value));
}

function formatSeconds(value) {
  return Number(value).toFixed(2);
}

function createGroundDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  const center = 512;

  // A soft contact shadow plus a restrained ring makes the original character
  // unit feel grounded without pretending this is game lighting.
  const glow = context.createRadialGradient(center, center, 40, center, center, 490);
  glow.addColorStop(0, 'rgba(3, 9, 8, 0.58)');
  glow.addColorStop(0.34, 'rgba(3, 9, 8, 0.34)');
  glow.addColorStop(0.69, 'rgba(3, 9, 8, 0.08)');
  glow.addColorStop(1, 'rgba(3, 9, 8, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 1024, 1024);

  context.save();
  context.translate(center, center);
  context.strokeStyle = 'rgba(205, 185, 139, 0.36)';
  context.lineWidth = 1.6;
  for (const [radius, alpha] of [[292, 0.52], [332, 0.26], [382, 0.14]]) {
    context.globalAlpha = alpha;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.globalAlpha = 0.26;
  for (let index = 0; index < 36; index += 1) {
    const angle = (index / 36) * Math.PI * 2;
    const inner = index % 3 === 0 ? 300 : 307;
    context.beginPath();
    context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    context.lineTo(Math.cos(angle) * 323, Math.sin(angle) * 323);
    context.stroke();
  }
  context.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(25, 96), material);
  mesh.name = 'preview_ground_ring';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  mesh.renderOrder = -2;
  return mesh;
}

function initScene() {
  renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 1, 0.5, 3000);
  camera.position.set(0, 40, 180);

  controls = new OrbitControls(camera, dom.canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.82;
  controls.panSpeed = 0.75;
  controls.autoRotateSpeed = 0.8;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.zoomToCursor = true;
  controls.addEventListener('start', () => {
    userMovedCamera = true;
  });

  scene.add(new THREE.HemisphereLight(0xdcecf7, 0x362c22, 2.15));
  const key = new THREE.DirectionalLight(0xfff0d6, 2.9);
  key.position.set(38, 92, 78);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x78add5, 1.35);
  rim.position.set(-58, 34, -44);
  scene.add(rim);
  const frontFill = new THREE.DirectionalLight(0xf6e6c8, 0.52);
  frontFill.position.set(0, 54, 110);
  scene.add(frontFill);

  groundDisc = createGroundDisc();
  scene.add(groundDisc);

  loader = new GLTFLoader();
  resizeRenderer();

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      resizeRenderer();
      if (current && !userMovedCamera) fitView(current.asset.bounds);
    }).observe(dom.stage);
  } else {
    window.addEventListener('resize', () => {
      resizeRenderer();
      if (current && !userMovedCamera) fitView(current.asset.bounds);
    });
  }

  requestAnimationFrame(animate);
}

function resizeRenderer() {
  const width = dom.stage.clientWidth;
  const height = dom.stage.clientHeight;
  if (!width || !height) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function fitView(bounds) {
  const min = bounds.min;
  const max = bounds.max;
  const height = Math.max(1, max[1] - min[1]);
  const width = Math.max(1, max[0] - min[0]);
  const centerY = (min[1] + max[1]) / 2;
  const aspect = Math.max(0.1, dom.stage.clientWidth / Math.max(1, dom.stage.clientHeight));
  const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
  const tanHalf = Math.tan(halfFov);
  const distanceForHeight = (height * 0.61) / tanHalf;
  const distanceForWidth = (width * 0.68) / (tanHalf * aspect);
  const distance = Math.max(distanceForHeight, distanceForWidth);
  const azimuth = 0.12;
  // OrbitControls keeps residual spherical/pan deltas while damping. Clear
  // them so "reset view" lands exactly on the fitted frame, then store it as
  // the new default for subsequent resets.
  controls.reset();
  camera.position.set(
    Math.sin(azimuth) * distance,
    centerY + height * 0.08,
    Math.cos(azimuth) * distance,
  );
  controls.target.set(0, centerY, 0);
  controls.minDistance = height * 0.92;
  controls.maxDistance = height * 5.2;
  camera.near = Math.max(0.05, distance / 1500);
  camera.far = distance * 25;
  camera.updateProjectionMatrix();
  controls.update();
  controls.saveState();
  userMovedCamera = false;
}

function updatePlayButton() {
  dom.playButton.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
  dom.playButton.setAttribute('aria-label', playing ? '暂停动作' : '播放动作');
}

function updateSlider(time) {
  const t = Math.max(0, Math.min(duration, Number.isFinite(time) ? time : 0));
  const ratio = duration > 0 ? t / duration : 0;
  dom.curTime.textContent = formatSeconds(t);
  dom.durTime.textContent = `${formatSeconds(duration)} s`;
  dom.timeSlider.value = String(t);
  dom.timeSlider.style.setProperty('--progress', `${(ratio * 100).toFixed(2)}%`);
}

function updateLibraryMeta() {
  dom.libraryFiles.textContent = formatCount(DATA.library.files);
  dom.librarySize.textContent = compactNumber.format(DATA.library.decoded_bytes / (1024 * 1024));
}

function buildCastFilters() {
  dom.castFilter.replaceChildren();
  castFilters = new Map();
  for (const group of GROUPS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter-tab';
    button.dataset.group = group.id;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', 'false');
    button.append(document.createTextNode(group.label));
    const count = document.createElement('span');
    count.textContent = String(group.members.length);
    button.append(count);
    button.addEventListener('click', () => {
      if (current && current.character.group === group.id) {
        setCastGroup(group.id);
        return;
      }
      const first = group.members[0];
      if (first) selectCharacter(first).catch(showFatal);
    });
    dom.castFilter.append(button);
    castFilters.set(group.id, button);
  }
}

function buildCastButtons() {
  castButtons = new Map();
  for (const character of CAST) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cast-card';
    button.dataset.model = character.id;
    button.style.setProperty('--card-accent', character.accent);
    button.style.setProperty('--card-rgb', character.accentRgb);
    button.setAttribute('aria-pressed', 'false');
    const id = document.createElement('span');
    id.className = 'cast-id';
    id.textContent = character.id;
    const name = document.createElement('span');
    name.className = 'cast-name';
    name.textContent = character.name;
    const role = document.createElement('span');
    role.className = 'cast-role';
    role.textContent = `${character.tag || 'ROLE'} ${character.role_id}`;
    button.append(id, name, role);
    button.addEventListener('click', () => {
      selectCharacter(character.id).catch(showFatal);
    });
    castButtons.set(character.id, button);
  }
}

function setCastGroup(groupId) {
  const group = GROUPS.find((item) => item.id === groupId) || GROUPS[0];
  for (const [id, button] of castFilters) {
    const active = id === group.id;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  }
  dom.castGrid.replaceChildren(
    ...group.members.map((id) => castButtons.get(id)).filter(Boolean),
  );
  for (const [id, button] of castButtons) {
    const active = id === currentId;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function buildAnimationOptions(character) {
  dom.animationSelect.replaceChildren();
  const stuntNames = new Map(
    (character.stunts || [])
      .filter((stunt) => stunt.animation)
      .map((stunt) => [stunt.animation, stunt.name]),
  );
  const groups = new Map();
  for (const animation of character.animations) {
    const prefix = animation.name.charAt(0);
    if (!groups.has(prefix)) groups.set(prefix, []);
    groups.get(prefix).push(animation);
  }
  for (const [prefix, animations] of groups) {
    const group = document.createElement('optgroup');
    group.label = `${prefix} 系列 · ${animations.length} 段`;
    for (const animation of animations) {
      const option = document.createElement('option');
      option.value = animation.name;
      const label = stuntNames.get(animation.name);
      option.textContent = label
        ? `${animation.name} · ${label} · ${formatSeconds(animation.duration)} s`
        : `${animation.name} · ${formatSeconds(animation.duration)} s`;
      group.append(option);
    }
    dom.animationSelect.append(group);
  }
  dom.animationSelect.value = character.defaultAnimation;
}

function buildStats(character, stats = character.stats) {
  const items = [
    ['三角面', formatCount(stats.triangles)],
    ['骨骼', formatCount(stats.joints)],
    ['动作', formatCount(character.animations.length)],
    ['绘制组', formatCount(stats.draws)],
    ['骨架帧', formatCount(stats.frames)],
    ['关键帧', formatCount(stats.keyframes)],
  ];
  dom.statGrid.replaceChildren();
  for (const [label, value] of items) {
    const card = document.createElement('div');
    card.className = 'stat';
    const valueNode = document.createElement('div');
    valueNode.className = 'stat-value';
    valueNode.textContent = value;
    const labelNode = document.createElement('div');
    labelNode.className = 'stat-label';
    labelNode.textContent = label;
    card.append(valueNode, labelNode);
    dom.statGrid.append(card);
  }
}

function updateStuntActive() {
  const activeName = current?.currentAnimation || '';
  for (const button of dom.stuntGrid.querySelectorAll('.stunt-btn')) {
    button.classList.toggle('active', Boolean(activeName) && button.dataset.animation === activeName);
  }
}

function buildStunts(character) {
  const stunts = character.stunts || [];
  dom.stuntSection.hidden = stunts.length === 0;
  dom.stuntGrid.replaceChildren();
  for (const stunt of stunts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stunt-btn';
    button.dataset.stunt = String(stunt.id);
    button.dataset.animation = stunt.animation || '';
    button.disabled = !stunt.animation;
    if (stunt.description) button.title = `${stunt.description}${stunt.animation ? '' : '（无独立 ANM）'}`;
    button.setAttribute('aria-label', `${stunt.name}${stunt.animation ? ` · ${stunt.animation}` : ' · 无独立 ANM'}`);
    const name = document.createElement('span');
    name.className = 'stunt-name';
    name.textContent = stunt.name;
    const code = document.createElement('span');
    code.className = 'stunt-code';
    code.textContent = stunt.animation || '—';
    button.append(name, code);
    button.addEventListener('click', () => {
      if (!stunt.animation) return;
      playing = true;
      dom.animationSelect.value = stunt.animation;
      startAnimation(stunt.animation).catch(showFatal);
    });
    dom.stuntGrid.append(button);
  }
  updateStuntActive();
}

function makeTextureButton(texture) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tex-thumb';
  button.title = `查看贴图 · ${texture.name}`;
  button.setAttribute('aria-label', `查看贴图 ${texture.name}`);
  const frame = document.createElement('span');
  frame.className = 'thumb-frame';
  const image = new Image();
  image.src = texture.url;
  image.alt = texture.name;
  image.decoding = 'async';
  frame.append(image);
  const label = document.createElement('span');
  label.textContent = texture.name;
  button.append(frame, label);
  button.addEventListener('click', () => openTextureDialog());
  return button;
}

function buildTextures(character) {
  dom.mainTextures.replaceChildren();
  const byName = new Map(character.textures.map((texture) => [texture.name, texture]));
  for (const name of character.mainTextures) {
    const texture = byName.get(name);
    if (texture) dom.mainTextures.append(makeTextureButton(texture));
  }
  dom.allTextures.textContent = `全部贴图 · ${character.textures.length}`;
  dom.allTextures.disabled = character.textures.length === 0;
}

function openTextureDialog() {
  if (!current) return;
  const character = current.character;
  const mainNames = new Set(character.mainTextures);
  dom.dialogTitle.textContent = `${character.name} · 全部贴图（${character.textures.length}）`;
  dom.allTextureGrid.replaceChildren();
  for (const texture of character.textures) {
    const figure = document.createElement('figure');
    figure.className = `all-tex${mainNames.has(texture.name) ? ' is-main' : ''}`;
    const frame = document.createElement('span');
    frame.className = 'thumb-frame';
    const image = new Image();
    image.src = texture.url;
    image.alt = texture.name;
    image.decoding = 'async';
    frame.append(image);
    const caption = document.createElement('figcaption');
    const nameNode = document.createElement('span');
    nameNode.textContent = texture.name;
    const dimensions = document.createElement('span');
    dimensions.textContent = `${texture.width}×${texture.height}`;
    caption.append(nameNode, dimensions);
    figure.append(frame, caption);
    dom.allTextureGrid.append(figure);
  }
  if (typeof dom.textureDialog.showModal === 'function') {
    dom.textureDialog.showModal();
  } else {
    dom.textureDialog.setAttribute('open', '');
  }
}

function updateAssetMeta() {
  if (!current) return;
  const character = current.character;
  const stats = character.stats;
  const isVariant = current.assetId !== character.id;
  const level = character.level ? ` · LV ${character.level}` : '';
  dom.roleLabel.textContent = `${character.tag || 'ROLE'} ${character.role_id}${level} · ${
    isVariant ? `STUNT RIG ${current.assetId}` : `MODEL ${character.id}`
  }`;
  dom.charBrief.textContent = `${formatCount(stats.meshes)} 网格节点 · ${formatCount(stats.draws)} 绘制组 · ${formatCount(stats.triangles)} 三角面 · ${formatCount(character.animations.length)} 段动作`;
  buildStats(character, stats);
}

function applyCharacterMeta(character) {
  dom.app.style.setProperty('--accent', character.accent);
  dom.app.style.setProperty('--accent-rgb', character.accentRgb);
  dom.charName.textContent = character.name;
  dom.charId.textContent = character.id;
  document.title = `${character.name} ${character.id} · Pal4Dos 原包预览`;
  setCastGroup(character.group || GROUPS[0].id);
  buildAnimationOptions(character);
  buildTextures(character);
  buildStunts(character);
  updateAssetMeta();
}

function ensureAsset(characterId, assetId) {
  const key = `${characterId}:${assetId}`;
  if (assetCache.has(key)) return Promise.resolve(assetCache.get(key));
  if (assetPromises.has(key)) return assetPromises.get(key);
  const character = CAST_BY_ID.get(characterId);
  if (!character) return Promise.reject(new Error(`未知角色 ${characterId}`));
  const descriptor = assetId === characterId
    ? { glb: character.glb, bounds: character.bounds, stats: character.stats }
    : character.variants?.[assetId];
  if (!descriptor) return Promise.reject(new Error(`未知模型资源 ${characterId}/${assetId}`));

  const promise = (async () => {
    const gltf = await loader.loadAsync(descriptor.glb);
    const root = gltf.scene;
    root.name = `pal4_asset_${assetId}`;
    root.visible = false;
    root.traverse((object) => {
      if (object.isMesh) {
        object.frustumCulled = false;
        object.castShadow = false;
        object.receiveShadow = false;
      }
    });
    scene.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]));
    const entry = {
      key,
      characterId,
      assetId,
      character,
      descriptor,
      gltf,
      root,
      mixer,
      clips,
      bounds: descriptor.bounds,
      stats: descriptor.stats,
    };
    assetCache.set(key, entry);
    mixer.addEventListener('finished', (event) => {
      if (current?.asset === entry && event.action === activeAction && !loopEnabled) {
        playing = false;
        activeAction.paused = true;
        updatePlayButton();
      }
    });
    return entry;
  })();
  assetPromises.set(key, promise);
  promise.catch(() => {
    assetPromises.delete(key);
  });
  return promise;
}

async function startAnimation(name) {
  if (!current) return false;
  const character = current.character;
  const animation = character.animations.find((item) => item.name === name);
  if (!animation) return false;
  const targetAssetId = animation.asset || character.id;
  const sequence = ++animationSequence;

  if (current.assetId !== targetAssetId) {
    showLoading('正在载入招式模型', `${character.name} · ${targetAssetId}`);
    let nextAsset;
    try {
      nextAsset = await ensureAsset(character.id, targetAssetId);
    } catch (error) {
      if (sequence === animationSequence) showFatal(error);
      return false;
    }
    if (sequence !== animationSequence || !current || current.character.id !== character.id) {
      return false;
    }
    hideLoading();
    if (activeAction) {
      activeAction.stop();
      activeAction = null;
    }
    current.asset.mixer.stopAllAction();
    current.asset.root.visible = false;
    current.asset = nextAsset;
    current.assetId = targetAssetId;
    nextAsset.root.visible = true;
    fitView(nextAsset.bounds);
    updateAssetMeta();
  }

  const clip = current.asset.clips.get(name);
  if (!clip) {
    showFatal(new Error(`资源 ${current.assetId} 中缺少动作 ${name}`));
    return false;
  }
  if (activeAction) {
    activeAction.stop();
    activeAction = null;
  }
  current.asset.mixer.stopAllAction();
  activeAction = current.asset.mixer.clipAction(clip);
  activeAction.reset();
  activeAction.setLoop(loopEnabled ? THREE.LoopRepeat : THREE.LoopOnce, loopEnabled ? Infinity : 1);
  activeAction.clampWhenFinished = !loopEnabled;
  activeAction.play();
  activeAction.paused = !playing;
  current.asset.mixer.timeScale = speed;
  current.currentAnimation = name;
  duration = clip.duration;
  dom.animationSelect.value = name;
  dom.timeSlider.max = String(duration);
  dom.timeSlider.step = String(Math.max(0.001, duration / 2000));
  updateSlider(0);
  updateStuntActive();
  updatePlayButton();
  document.documentElement.dataset.asset = current.assetId;
  return true;
}

async function selectCharacter(id, { showOverlay = true } = {}) {
  const character = CAST_BY_ID.get(id);
  if (!character || id === currentId) return;
  const sequence = ++requestSequence;
  animationSequence += 1;
  if (showOverlay) {
    showLoading(`正在读入 ${character.name}`, `${character.tag || 'ROLE'} ${character.role_id} · MODEL ${character.id}`);
  }
  let primary;
  try {
    primary = await ensureAsset(id, id);
  } catch (error) {
    if (sequence === requestSequence) showFatal(error);
    return;
  }
  if (sequence !== requestSequence) return;

  if (activeAction) {
    activeAction.stop();
    activeAction = null;
  }
  if (current) {
    current.asset.root.visible = false;
    current.asset.mixer.stopAllAction();
  }
  current = { character, assetId: id, asset: primary, currentAnimation: null };
  currentId = id;
  primary.root.visible = true;
  playing = true;
  loopEnabled = dom.loopToggle.checked;
  applyCharacterMeta(character);
  fitView(primary.bounds);
  const started = await startAnimation(character.defaultAnimation);
  if (sequence !== requestSequence) return;
  if (!started) return;
  userMovedCamera = false;
  hideLoading();
  document.documentElement.dataset.ready = '1';
  document.documentElement.dataset.model = id;
  document.documentElement.dataset.asset = id;
}

function showLoading(text, subtext) {
  dom.loading.classList.remove('is-hidden', 'is-error');
  dom.loadingText.textContent = text;
  dom.loadingSub.textContent = subtext || '';
}

function hideLoading() {
  dom.loading.classList.add('is-hidden');
  dom.loading.classList.remove('is-error');
  dom.fatal.hidden = true;
}

function showFatal(error) {
  console.error(error);
  dom.loading.classList.remove('is-hidden');
  dom.loading.classList.add('is-error');
  dom.loadingText.textContent = '预览加载失败';
  dom.loadingSub.textContent = String(error?.message || error);
  dom.fatal.hidden = false;
  dom.fatal.textContent = `预览加载失败：${error?.message || error}。请确认预览服务正在运行，并重新载入页面。`;
}

function togglePlay() {
  if (!activeAction) return;
  if (!playing && !loopEnabled && activeAction.time >= duration - 1e-4) {
    playing = true;
    startAnimation(current.currentAnimation).catch(showFatal);
    activeAction.paused = false;
    updatePlayButton();
    return;
  }
  playing = !playing;
  activeAction.paused = !playing;
  updatePlayButton();
}

function restartAnimation() {
  if (!current || !current.currentAnimation) return;
  playing = true;
  startAnimation(current.currentAnimation).catch(showFatal);
  activeAction.paused = false;
  updatePlayButton();
}

function seekTo(seconds) {
  if (!activeAction) return;
  const t = Math.max(0, Math.min(duration, Number(seconds) || 0));
  activeAction.time = t;
  current.asset.mixer.update(0);
  updateSlider(t);
}

function setSpeed(nextSpeed) {
  speed = Number(nextSpeed) || 1;
  if (current) current.asset.mixer.timeScale = speed;
  for (const button of dom.speedGroup.querySelectorAll('button')) {
    button.classList.toggle('active', Number(button.dataset.speed) === speed);
  }
}

function setLoop(nextLoop) {
  loopEnabled = Boolean(nextLoop);
  dom.loopToggle.checked = loopEnabled;
  if (!activeAction) return;
  activeAction.setLoop(loopEnabled ? THREE.LoopRepeat : THREE.LoopOnce, loopEnabled ? Infinity : 1);
  activeAction.clampWhenFinished = !loopEnabled;
  if (loopEnabled && !playing && activeAction.time >= duration - 1e-4) {
    playing = true;
    startAnimation(current.currentAnimation).catch(showFatal);
    activeAction.paused = false;
    updatePlayButton();
  }
}

function toggleAutoRotate() {
  controls.autoRotate = !controls.autoRotate;
  dom.autoRotate.classList.toggle('is-on', controls.autoRotate);
  dom.autoRotate.setAttribute('aria-pressed', String(controls.autoRotate));
}

function animate(nowMs) {
  const delta = Math.min((nowMs - lastFrameMs) / 1000 || 0, 0.05);
  lastFrameMs = nowMs;
  if (current && activeAction) {
    current.asset.mixer.update(delta);
    updateSlider(activeAction.time);
  }
  controls.update(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function wireUi() {
  dom.animationSelect.addEventListener('change', () => {
    playing = true;
    startAnimation(dom.animationSelect.value).catch(showFatal);
  });
  dom.playButton.addEventListener('click', togglePlay);
  dom.restartButton.addEventListener('click', restartAnimation);
  dom.timeSlider.addEventListener('input', () => seekTo(Number(dom.timeSlider.value)));
  dom.speedGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-speed]');
    if (button) setSpeed(Number(button.dataset.speed));
  });
  dom.loopToggle.addEventListener('change', () => setLoop(dom.loopToggle.checked));
  dom.autoRotate.addEventListener('click', toggleAutoRotate);
  dom.resetView.addEventListener('click', () => {
    if (current) fitView(current.asset.bounds);
  });
  dom.allTextures.addEventListener('click', openTextureDialog);
  dom.closeDialog.addEventListener('click', () => dom.textureDialog.close());
  dom.textureDialog.addEventListener('click', (event) => {
    if (event.target === dom.textureDialog) dom.textureDialog.close();
  });
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat) return;
    const target = event.target;
    const tag = target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
    if (event.code === 'Space') {
      event.preventDefault();
      togglePlay();
    }
  });
}

async function init() {
  if (!CAST.length) throw new Error('preview-data.js 中没有角色。');
  initScene();
  updateLibraryMeta();
  buildCastFilters();
  buildCastButtons();
  setCastGroup(CAST[0].group || GROUPS[0].id);
  wireUi();
  await selectCharacter(CAST[0].id);
}

window.__pal4Preview = {
  get scene() {
    return scene;
  },
  get camera() {
    return camera;
  },
  get controls() {
    return controls;
  },
  get ready() {
    return document.documentElement.dataset.ready === '1';
  },
  get currentId() {
    return currentId;
  },
  get state() {
    return {
      ready: document.documentElement.dataset.ready === '1',
      currentId,
      assetId: current?.assetId || null,
      currentAnimation: current?.currentAnimation || null,
      playing,
      speed,
      loop: loopEnabled,
      time: activeAction?.time || 0,
      duration,
      renderCalls: renderer?.info.render.calls || 0,
      renderTriangles: renderer?.info.render.triangles || 0,
      cameraDistance: camera && controls ? camera.position.distanceTo(controls.target) : null,
      cameraPosition: camera ? camera.position.toArray() : null,
      animationCount: current?.character?.animations?.length || 0,
      clipCount: current?.asset?.clips?.size || 0,
      assetCount: assetCache.size,
    };
  },
  selectCharacter: (id) => selectCharacter(id),
  selectAnimation: (name) => {
    if (!current || !current.character.animations.some((item) => item.name === name)) {
      return Promise.resolve(false);
    }
    playing = true;
    return startAnimation(name).catch((error) => {
      showFatal(error);
      return false;
    });
  },
  setPaused: (paused) => {
    if (!activeAction) return;
    playing = !paused;
    activeAction.paused = Boolean(paused);
    updatePlayButton();
  },
  setTime: (seconds) => seekTo(seconds),
  setSpeed,
  start: () => init().catch(showFatal),
};

window.__pal4Preview.start();
