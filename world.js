/* Real-time 3D scenes, loaded by scene.js after the page text. */
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HalfFloatType, LatheGeometry, LinearSRGBColorSpace, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NoToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Shape,
  ShapeGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const {clamp, lerp, smoothstep} = MathUtils;
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(pointer: fine)').matches;
// Phones and upright tablets: the scene goes above the text. Same query as in world.css.
const stacked = matchMedia('(max-width: 750px), (max-width: 1000px) and (orientation: portrait)');
const narrow = () => stacked.matches;
const pointer = {x:0, y:0};

// The scenes are built in small steps. Between steps the browser gets to handle scrolling and taps.
const breath = () => window.scheduler?.yield ? scheduler.yield() : new Promise(done => setTimeout(done));

/* ---------- stage: one canvas, drawn only while visible and changing ---------- */
async function createStage(canvas, {environment, keyPower, zoom, offset}) {
  // Opening the graphics context is slow, so it gets a step of its own.
  await breath();
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true});
  await breath();
  const renderer = new WebGLRenderer({canvas, context: context || undefined, antialias:true, alpha:true});
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  // Reading back shader errors makes the page wait for the graphics chip.
  renderer.debug.checkShaderErrors = false;
  const scene = new Scene();
  await breath();
  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  await compileRoom(renderer, room, pmrem);
  await breath();
  scene.environment = pmrem.fromScene(room, .04).texture;
  scene.environmentIntensity = environment;
  pmrem.dispose();
  const camera = new PerspectiveCamera(30, 1, .1, 100);
  const key = new DirectionalLight(0xfff1d6, keyPower);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(narrow() ? 1024 : 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -.0004;
  key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, {left:-5, right:5, top:5, bottom:-5});
  scene.add(key);

  const stage = {renderer, scene, camera, key, canvas, awakeUntil:0, update:() => false};
  let baseZoom = 1;
  let ratio = Math.min(devicePixelRatio, navigator.deviceMemory <= 4 ? 1.5 : 2);
  let visible = false;
  let started = false;
  let last = 0;
  let slow = 0;
  let looking = {x:0, y:0};

  stage.wake = (ms = 250) => {
    stage.awakeUntil = Math.max(stage.awakeUntil, performance.now() + ms);
    if (started && visible && !last) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  };
  stage.resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Hold the scene's width steady on tall or narrow windows.
    baseZoom = narrow() ? zoom.mobile * Math.min(1, camera.aspect / .46) : zoom.desktop * Math.min(1, camera.aspect / 1.6) ** 1.5;
    stage.wake();
  };
  // Moves the picture down by a share of the height, and on wide screens right by `offset`.
  stage.frameAt = (shift, fit = 1) => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    camera.zoom = baseZoom * fit;
    camera.setViewOffset(width, height, narrow() ? 0 : -width * offset, -height * shift, width, height);
  };
  // Stacked layout: centres the scene between two heights and shrinks it if it would not fit.
  // `size` and `drop` are the scene's height and its centre's distance below the camera's aim, in scene widths.
  stage.between = (top, bottom, size, drop) => {
    const height = canvas.clientHeight;
    const unit = Math.min(canvas.clientWidth, height * .46);
    // Tablets have width to spare, so the scene may grow there.
    const widest = Math.max(1, canvas.clientWidth * .9 / unit);
    const fit = Math.min(widest, (bottom - top) / (unit * size));
    return {fit, shift:((top + bottom) / 2 - drop * unit * fit) / height - .5};
  };
  // `sway` is how far the camera follows the pointer.
  stage.place = (position, target, k, sway = 1) => {
    looking.x += (pointer.x - looking.x) * k;
    looking.y += (pointer.y - looking.y) * k;
    camera.position.set(position.x + looking.x * .8 * sway, position.y - looking.y * .45 * sway, position.z);
    camera.lookAt(target);
  };

  // Compiles the materials in the background and uploads the pictures one at a time, then starts drawing.
  stage.start = async () => {
    stage.resize();
    await renderer.compileAsync(scene, camera);
    const pictures = new Set();
    scene.traverse(({material}) => material?.map && pictures.add(material.map));
    for (const picture of pictures) {
      await breath();
      if (picture.image?.width) renderer.initTexture(picture);
    }
    await breath();
    stage.update(1, 0);
    // With nothing in view this draws only the shadows. The visible objects follow in the next step.
    const {far} = camera;
    camera.far = camera.near * 2;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    camera.far = far;
    camera.updateProjectionMatrix();
    await breath();
    started = true;
    stage.update(1, 0);
    renderer.render(scene, camera);
    stage.wake();
  };

  function frame(now) {
    // A frame's timestamp can be slightly older than the moment it was requested.
    const dt = clamp((now - last) / 1000, 0, .05);
    // Slower graphics chips get a lower resolution instead of a stutter.
    slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 24 && ratio > 1) {
      ratio = Math.max(1, ratio - .5);
      slow = 0;
      stage.resize();
    }
    last = now;
    let moving;
    try {
      moving = stage.update(reduced.matches ? 1 : 1 - Math.exp(-dt * 7), dt);
      renderer.render(scene, camera);
    } catch (error) {
      root.classList.remove('world3d');
      console.error('3D scene stopped', error);
      return;
    }
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
    if (visible && (moving || now < stage.awakeUntil)) requestAnimationFrame(frame);
    else last = 0;
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stage.wake();
  }).observe(canvas);
  new ResizeObserver(stage.resize).observe(canvas);
  addEventListener('scroll', () => stage.wake(), {passive:true});
  if (finePointer && !reduced.matches) addEventListener('pointermove', () => stage.wake(), {passive:true});
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('world3d'));
  await breath();
  return stage;
}
// The lighting picture is drawn with these settings, so its shaders have to be compiled with them too.
async function compileRoom(renderer, room, pmrem) {
  // A dry run on an empty scene collects the generator's own materials without drawing with them.
  const generator = pmrem._cubeMapGenerator;
  const filters = new Set();
  pmrem._cubeMapGenerator = {render:(target, level, filter) => filters.add(filter)};
  pmrem.fromScene(new Scene(), .04).dispose();
  pmrem._cubeMapGenerator = generator;
  const everything = new Scene();
  const cube = new BoxGeometry();
  everything.add(room, ...[...filters].map(filter => new Mesh(cube, filter)));
  const target = new WebGLRenderTarget(1, 1, {type:HalfFloatType, colorSpace:LinearSRGBColorSpace});
  const {toneMapping} = renderer;
  renderer.toneMapping = NoToneMapping;
  renderer.setRenderTarget(target);
  const compiled = renderer.compileAsync(everything, new PerspectiveCamera());
  renderer.setRenderTarget(null);
  renderer.toneMapping = toneMapping;
  await compiled;
  everything.remove(room);
  target.dispose();
}
if (finePointer && !reduced.matches) {
  addEventListener('pointermove', event => {
    pointer.x = event.clientX / innerWidth - .5;
    pointer.y = event.clientY / innerHeight - .5;
  }, {passive:true});
}

/* ---------- modelling helpers ---------- */
const material = (color, roughness = .7, metalness = 0) => new MeshStandardMaterial({color, roughness, metalness});
function add(parent, geometry, surface, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d, radius) => new RoundedBoxGeometry(w, h, d, 4, radius);

function roundedRect(w, h, r) {
  const shape = new Shape();
  const x = w / 2;
  const y = h / 2;
  shape.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return shape;
}
function faceGeometry(w, h, r) {
  const geometry = new ShapeGeometry(roundedRect(w, h, r), 14);
  const {position, uv} = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + .5, position.getY(i) / h + .5);
  return geometry;
}
const slab = (w, h, depth, r) => new ExtrudeGeometry(roundedRect(w, h, r), {
  depth, bevelSize:.025, bevelThickness:.025, bevelSegments:5, curveSegments:16,
});

/* Canvas-drawn labels; draw() can be called again to change the text. */
function label(w, h, draw, pixels = 640) {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = Math.round(pixels * h / w);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({map:texture, transparent:true, roughness:.85}));
  mesh.receiveShadow = true;
  mesh.redraw = paint => {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    paint(context, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  mesh.redraw(draw);
  return mesh;
}
function text(context, value, x, y, size, {color = '#211d17', weight = 700, serif = false, align = 'left'} = {}) {
  context.fillStyle = color;
  context.textAlign = align;
  context.font = serif ? `italic 500 ${size}px News, Georgia, serif` : `${weight} ${size}px Public, Arial, sans-serif`;
  context.fillText(value, x, y);
}

function loader(stage) {
  const textures = new TextureLoader();
  return name => {
    const texture = textures.load(`/assets/${name}.webp`, () => stage.wake());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
}

/* The 3D phone is 12% shorter than a real one. Leaving out some rows of each 720 x 1536
   screenshot (from, to) keeps the text and icons from looking squashed. */
const SCREENS = {
  today: {file:'app-today-demo', skip:[892, 1108]},
  schedule: {file:'app-schedule-demo', skip:[820, 960]},
  nutrition: {file:'app-nutrition-cropped', skip:[104, 232]},
  activities: {file:'app-activities-demo', skip:[510, 694]},
  water: {file:'app-water-cropped', skip:[1350, 1536]},
  study: {file:'app-study-demo', skip:[0, 0]}, // already drawn at this height
};
// Share the interactive preview's icons and prompt labels with the 3D phone.
function drawCoach(c) {
  const ink = '#f6f2e8', muted = '#bdb6aa', gold = '#f4e04d';
  const label = (s,x,y,size,color=ink,weight=400,serif=false,align='left') =>
    text(c,s,x,y,size,{color,weight,serif,align});
  const panel = (x,y,w,h,r,color) => {
    c.beginPath();
    if (c.roundRect) c.roundRect(x,y,w,h,r);
    else c.rect(x,y,w,h);
    c.fillStyle = color;
    c.fill();
  };
  const icon = (element,x,y,color) => {
    c.save();
    c.translate(x,y);
    c.scale(1.8,1.8);
    c.lineWidth = 1.8;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = color;
    c.stroke(new Path2D(element.querySelector('path').getAttribute('d')));
    c.restore();
  };
  const bg = c.createRadialGradient(600,0,0,600,0,1120);
  bg.addColorStop(0,'#493b22');
  bg.addColorStop(1,'#191714');
  c.fillStyle = bg;
  c.fillRect(0,0,720,1350);
  label('‹',46,60,52);
  label('Coach',360,40,34,ink,500,true,'center');
  label('You approve every change',360,77,24,muted,400,false,'center');
  c.drawImage(document.querySelector('.coach-logo img'),28,125,76,76);
  panel(74,170,42,42,21,gold);
  icon(document.querySelector('.coach-logo'),73,169,'#191714');
  label('Hi, I’m Coach.',28,261,48,ink,500,true);
  label('Ask about your day, meals, study or training. I’ll suggest',28,311,24,muted);
  label('changes and you decide what gets saved.',28,344,24,muted);
  label('Try asking',28,408,32,ink,500,true);
  panel(20,430,680,376,28,'#1e1c1a');
  const prompts = document.querySelectorAll('.prompts button');
  prompts.forEach((button,i) => {
    const y = 430 + i * 94;
    const svg = button.querySelector('svg');
    const style = getComputedStyle(svg);
    if (i) panel(25,y,670,1,0,'#393531');
    panel(40,y+22,50,50,14,style.backgroundColor);
    icon(svg,43,y+25,style.color);
    label(button.querySelector('b').textContent,108,y+42,26,ink,700);
    label(button.querySelector('span').lastChild.textContent,108,y+74,24,muted);
    label('↑',660,y+55,26,muted);
  });
  panel(18,1228,684,82,41,'#35332e');
  label(prompts[0].dataset.question,40,1278,26);
  panel(628,1236,66,66,33,gold);
  label('↑',661,1280,33,'#171612',500,false,'center');
  panel(288,1330,144,6,3,ink);
}
function phoneScreen(stage, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1350;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  if (name === 'coach') {
    drawCoach(canvas.getContext('2d'));
    return texture;
  }
  const image = new Image();
  image.onload = () => {
    const [from, to] = screen.skip;
    const scale = canvas.height / (image.height - (to - from));
    const seam = Math.round(from * scale);
    const c = canvas.getContext('2d');
    if (from) c.drawImage(image, 0, 0, 720, from, 0, 0, 720, seam);
    if (to < image.height) c.drawImage(image, 0, to, 720, image.height - to, 0, seam, 720, canvas.height - seam);
    texture.needsUpdate = true;
    stage.wake();
  };
  const screen = SCREENS[name];
  image.src = `/assets/${screen.file}.webp`;
  return texture;
}

/* Screens keep their true colours. A second, black surface adds only the glass highlight. */
function screenFace(map, w = 1.52, h = 2.85) {
  const group = new Group();
  const geometry = faceGeometry(w, h, .18);
  const picture = new Mesh(geometry, new MeshBasicMaterial({map, toneMapped:false, transparent:true}));
  const glass = new Mesh(geometry, new MeshStandardMaterial({
    color:0x000000, roughness:.12, transparent:true, opacity:.45, blending:AdditiveBlending, depthWrite:false,
  }));
  glass.position.z = .003;
  group.add(picture, glass);
  group.picture = picture;
  group.glass = glass;
  return group;
}
function phoneBody() {
  const group = new Group();
  const frame = material(0x3a3732, .24, .95);
  add(group, slab(1.6, 2.92, .12, .21), frame);
  const bezel = add(group, faceGeometry(1.6, 2.92, .21), material(0x080807, .3), 0, 0, .1455);
  bezel.castShadow = false;
  add(group, box(.03, .34, .06, .012), frame, .838, .5, .06);
  add(group, box(.03, .58, .06, .012), frame, -.838, .6, .06);
  return group;
}

/* ---------- A: the day dial ---------- */
// Twelve hours go once around, so objects three hours apart sit exactly a quarter turn apart.
const FIRST_HOUR = 6;
const HOURS_ON_DIAL = 12;
const CHAPTER_HOURS = [6, 9, 12, 15]; // the opening view, then one per chapter
const dialAngle = hour => (hour - FIRST_HOUR) / HOURS_ON_DIAL * Math.PI * 2;
const NOW_ANGLE = Math.PI / 4; // where the fixed pointer sits: front right, clear of the phone
const ITEM_RADIUS = 2.02;
const checked = name => document.querySelector(`input[name="${name}"]:checked`)?.value;

function plannerModel() {
  const group = new Group();
  const board = new Group();
  board.position.set(0, .72, 0);
  board.rotation.x = -.32;
  group.add(board);
  add(board, slab(1.56, 1.3, .05, .07), material(0xf6f1e2, .85));
  add(board, box(.09, 1.3, .1, .03), material(0xd9c22f, .5), -.77, 0, .04);
  const sheet = label(1.5, 1.3, (c, w) => {
    text(c, 'Schedule', 52, 76, 58, {serif:true});
    text(c, 'TUE 22 DEC', w - 28, 70, 24, {align:'right', color:'#5f594b'});
    for (let i = 0; i < 5; i++) {
      const y = 104 + i * 88;
      c.fillStyle = '#b9b29e';
      c.fillRect(52, y, w - 80, 2);
      text(c, String(9 + i).padStart(2, '0') + ':00', 52, y + 32, 22, {weight:600, color:'#5f594b'});
    }
  });
  sheet.position.z = .078;
  board.add(sheet);
  const add3 = group;
  add(add3, box(.9, .08, .5, .03), material(0xe6dec7, .8), 0, .06, -.12);

  const HOUR = 88 / 640 * 1.5;
  const TOP = .65 - 104 / 640 * 1.5;
  const block = (hour, hours, color, ink, title, note) => {
    const holder = new Group();
    const height = hours * HOUR - .025;
    const body = add(holder, box(1.08, 1, .075, .02), material(color, .5), 0, 0, 0);
    const name = label(1.02, .17, c => {
      text(c, title, 14, 48, 42, {color:ink});
      text(c, note, 14, 88, 27, {color:ink, weight:500});
    });
    name.position.z = .04;
    holder.add(name);
    holder.position.set(.17, 0, .12);
    holder.shape = (start, length) => {
      const h = length * HOUR - .025;
      body.scale.y = h;
      body.position.y = -h / 2;
      name.position.y = -.095;
      holder.position.y = TOP - (start - 9) * HOUR - .012;
    };
    holder.shape(hour, hours);
    holder.userData.height = height;
    board.add(holder);
    return holder;
  };
  const lesson = block(9, 1, 0x33312a, '#fff9eb', 'Design studio', 'Fixed class');
  const task = block(10, .95, 0xf4e04d, '#211d17', 'Sketch review', 'Flexible, 30 min');
  block(13, .95, 0xcac4b0, '#211d17', 'Team check-in', 'Pinned, 13:00');
  let end = 10;
  group.tick = k => {
    const target = checked('class-end') === 'eleven' ? 11 : 10;
    const change = target - end;
    if (Math.abs(change) < .002) end = target;
    else end += change * k;
    lesson.shape(9, end - 9);
    task.shape(end, .95);
    task.position.z = .12 + Math.abs(target - end) * .25;
    return end !== target;
  };
  return group;
}

/* A two-sided or redrawn card that flips to show its new value. */
function flipCard(w, h, color, draw) {
  const group = new Group();
  const card = new Group();
  card.position.y = h / 2 + .07;
  group.add(card);
  add(card, slab(w, h, .035, .06), material(color, .75)).position.z = -.018;
  const face = label(w, h, draw);
  face.position.z = .044;
  card.add(face);
  add(group, box(w * .72, .07, .24, .025), material(0x33312a, .5), 0, .035, 0);
  let turn = 1;
  let next = null;
  group.show = paint => { next = paint; turn = 0; };
  group.tick = (k, dt) => {
    if (turn >= 1) return false;
    turn = reduced.matches ? 1 : Math.min(1, turn + dt * 1.9);
    const eased = turn * turn * (3 - 2 * turn);
    if (next && eased >= .5) { face.redraw(next); next = null; }
    // Turns edge-on, swaps the text, then turns back the same way.
    card.rotation.y = eased < .5 ? eased * Math.PI : (eased - 1) * Math.PI;
    return true;
  };
  return group;
}

function mealModel(texture) {
  const group = new Group();
  const bowl = new Group();
  bowl.position.x = -.36;
  group.add(bowl);
  const profile = [[0, 0], [.34, 0], [.37, .05], [.55, .17], [.7, .34], [.73, .4], [.7, .41], [.66, .39], [.52, .2], [0, .16]]
    .map(point => new Vector2(...point));
  const ceramic = material(0xf4eee0, .28);
  ceramic.side = DoubleSide;
  add(bowl, new LatheGeometry(profile, 96), ceramic);
  texture.center.set(.5, .5);
  texture.repeat.set(.78, .78);
  const food = add(bowl, new CircleGeometry(.655, 72), new MeshStandardMaterial({map:texture, roughness:.55}), 0, .365, 0);
  food.rotation.x = -Math.PI / 2;
  const paint = logged => (c, w) => {
    text(c, 'Rice & dal', 40, 96, 76, {serif:true, color:'#32251d'});
    text(c, logged ? '480' : '0', 40, 262, 150, {color:'#32251d'});
    text(c, 'kcal', logged ? 310 : 142, 262, 52, {weight:500, color:'#5d4a38'});
    c.fillStyle = logged ? '#b9551b' : '#5d4a38';
    c.beginPath();
    c.roundRect(40, 310, logged ? 220 : 246, 72, 36);
    c.fill();
    text(c, logged ? 'Logged' : 'Planned', 74, 360, 40, {color:'#fff8ec'});
  };
  const card = flipCard(.92, .64, 0xf6e2c2, paint(checked('meal-state') === 'logged'));
  card.position.set(.64, 0, .6);
  card.rotation.y = -.12;
  group.add(card);
  document.querySelectorAll('input[name="meal-state"]').forEach(input => {
    input.addEventListener('change', () => card.show(paint(input.value === 'logged')));
  });
  group.main = bowl;
  group.card = card;
  group.tick = card.tick;
  return group;
}

const REVIEWS = {again:['Wed 23 Dec', '1 day'], hard:['Fri 25 Dec', '3 days'], good:['Tue 29 Dec', '7 days'], easy:['Tue 12 Jan', '21 days']};
function studyModel() {
  const group = new Group();
  const book = new Group();
  book.position.set(-.42, 0, 0);
  book.rotation.y = .2;
  group.add(book);
  const cover = material(0x3f7a4b, .55);
  add(book, box(1.2, .045, 1.5, .02), cover, 0, .025);
  add(book, new BoxGeometry(1.13, .17, 1.42), material(0xf4eedf, .95), .02, .13);
  add(book, box(1.2, .045, 1.5, .02), cover, 0, .235);
  add(book, box(.06, .25, 1.5, .025), cover, -.585, .13);
  const title = label(1.02, 1.3, (c, w) => {
    text(c, 'Cell', 34, 130, 124, {serif:true, color:'#f3f6e6'});
    text(c, 'division', 34, 244, 124, {serif:true, color:'#f3f6e6'});
    text(c, 'Biology', 34, 330, 44, {weight:600, color:'#dcebd3'});
    for (const [x, y, r] of [[w * .4, 590, 118], [w * .67, 590, 118]]) {
      c.lineWidth = 12;
      c.strokeStyle = '#a9d59f';
      c.fillStyle = '#5b9a63';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#f4e04d';
      c.beginPath(); c.arc(x, y, 36, 0, Math.PI * 2); c.fill();
    }
  });
  title.rotation.x = -Math.PI / 2;
  title.position.set(.03, .262, 0);
  book.add(title);
  const paint = value => c => {
    const [date, gap] = REVIEWS[value] ?? REVIEWS.good;
    c.fillStyle = '#2f5e36';
    c.fillRect(0, 0, 640, 108);
    text(c, 'Next review', 40, 74, 50, {color:'#f3f6e6'});
    text(c, date, 40, 236, 98, {serif:true, color:'#203326'});
    text(c, 'in ' + gap, 40, 340, 58, {weight:600, color:'#3b5a40'});
  };
  const card = flipCard(1, .62, 0xe3f2dc, paint(checked('rating')));
  card.position.set(.62, 0, .66);
  card.rotation.y = -.12;
  group.add(card);
  document.querySelectorAll('input[name="rating"]').forEach(input => {
    input.addEventListener('change', () => card.show(paint(input.value)));
  });
  group.main = book;
  group.card = card;
  group.tick = card.tick;
  return group;
}

/* The 06:00 object: a dumbbell for the first workout of the day. */
function trainingModel() {
  const group = new Group();
  const weight = new Group();
  weight.position.y = .37;
  weight.rotation.y = .45;
  group.add(weight);
  const lying = mesh => { mesh.rotation.z = Math.PI / 2; return mesh; };
  const steel = material(0xc6c4be, .29, .85);
  const rubber = material(0x292825, .63);
  const brass = material(0xe8c74c, .34, .48);
  // Rounded shoulders catch the light along the edge of each weight plate.
  const plate = new LatheGeometry([[0,-.12],[.33,-.12],[.355,-.11],[.37,-.085],
    [.37,.085],[.355,.11],[.33,.12],[0,.12]].map(([r,y]) => new Vector2(r,y)), 48);
  lying(add(weight, new CylinderGeometry(.075, .075, 1, 40), steel));
  for (const side of [-1, 1]) {
    lying(add(weight, plate, rubber, side * .5));
    lying(add(weight, new CylinderGeometry(.26, .26, .16, 48), brass, side * .69));
    lying(add(weight, new CylinderGeometry(.1, .1, .04, 32), steel, side * .785));
  }
  group.tick = () => false;
  return group;
}

function dialModel() {
  const dial = new Group();
  add(dial, new CylinderGeometry(3, 3.04, .16, 160), material(0xfffcf3, .5), 0, .08);
  add(dial, new TorusGeometry(3.01, .035, 16, 200), material(0xd9b92a, .28, .75), 0, .15).rotation.x = Math.PI / 2;
  const print = label(5.9, 5.9, (c, size) => {
    const middle = size / 2;
    const unit = size / 5.9;
    c.translate(middle, middle);
    c.fillStyle = '#efe9d8';
    c.beginPath(); c.arc(0, 0, 2.93 * unit, 0, Math.PI * 2); c.arc(0, 0, 2.28 * unit, 0, Math.PI * 2, true); c.fill();
    for (let i = 0; i < HOURS_ON_DIAL * 4; i++) {
      const hour = FIRST_HOUR + i / 4;
      c.save();
      // The front of the dial is the bottom of this drawing. Later hours run clockwise.
      c.rotate(dialAngle(hour));
      const whole = i % 4 === 0;
      c.fillStyle = whole ? '#191815' : '#9b9482';
      c.fillRect(-(whole ? .012 : .006) * unit, (whole ? 2.72 : 2.8) * unit, (whole ? .024 : .012) * unit, (whole ? .17 : .09) * unit);
      if (whole) text(c, String(hour).padStart(2, '0') + ':00', 0, 2.62 * unit, .2 * unit, {align:'center'});
      c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }, narrow() ? 1024 : 2048);
  print.rotation.x = -Math.PI / 2;
  print.position.y = .163;
  dial.add(print);
  return dial;
}

/* Between the two scenes day turns to night. The dial sinks away while its phone takes the exact pose
   the second scene opens with, so the canvases can swap behind it without a visible cut. */
const night = {leave:0};
const INSIDE_ZOOM = {desktop:1, mobile:.78};
const INSIDE_OFFSET = .17;
const INSIDE_VIEW = [new Vector3(0, .5, 11), new Vector3(0, 0, 0)];
const INSIDE_KEY = new Vector3(-3, 6, 7);
const FOLDED = {lean:.16, turn:-.5};
const insideSection = document.getElementById('inside');
const insideTitle = insideSection.querySelector('h2');
const insideList = insideSection.querySelector('.layers');
const insideFrame = stage => narrow()
  ? stage.between(insideTitle.offsetTop + insideTitle.offsetHeight, insideList.offsetTop, 1.32, 0)
  : {shift:.025, fit:1};
function nightLights(scene) {
  const rim = new DirectionalLight(0xffa552, 6);
  rim.position.set(5, 3, -4);
  const cool = new DirectionalLight(0x9fd8a0, 2.2);
  cool.position.set(-6, 1, -3);
  scene.add(rim, cool);
  return [rim, cool];
}

async function buildDay(canvas) {
  const DAY_ZOOM = {desktop:1.02, mobile:.51};
  const stageElement = canvas.parentElement;
  const day = stageElement.parentElement;
  const header = document.querySelector('header');
  const stage = await createStage(canvas, {environment:.5, keyPower:2.6, zoom:DAY_ZOOM, offset:.17});
  const {scene, key} = stage;
  const [rim, cool] = nightLights(scene);
  const load = loader(stage);

  const ground = add(scene, new PlaneGeometry(60, 60), new ShadowMaterial({opacity:.2}));
  ground.rotation.x = -Math.PI / 2;
  const dial = dialModel();
  scene.add(dial);
  await breath();

  const pointerArm = new Group();
  pointerArm.rotation.y = NOW_ANGLE;
  scene.add(pointerArm);
  const arrow = new Shape();
  arrow.moveTo(0, .24).lineTo(.17, -.14).lineTo(-.17, -.14).closePath();
  const now = add(pointerArm, new ExtrudeGeometry(arrow, {depth:.07, bevelSize:.02, bevelThickness:.02, bevelSegments:3}), material(0xe2551c, .45), 0, .03, 3.26);
  now.rotation.x = -Math.PI / 2;

  const phone = phoneBody();
  await breath();
  const chapterScreens = ['today', 'schedule', 'nutrition', 'study'].map(name => phoneScreen(stage, name));
  const under = screenFace(chapterScreens[0]);
  const over = screenFace(chapterScreens[1]);
  under.position.z = .15;
  over.position.z = .156;
  phone.add(under, over);
  scene.add(phone);
  // The phone always stands on the exact middle of the dial.
  const heroPhone = {size:1.16, lean:-.06};
  const dayPhone = {size:1.04, lean:0};

  const models = [];
  for (const model of [trainingModel, plannerModel, () => mealModel(load('sample-lunch-small')), studyModel]) {
    await breath();
    models.push(model());
  }
  await breath();
  const arms = models.map((model, i) => {
    const arm = new Group();
    arm.rotation.y = -dialAngle(CHAPTER_HOURS[i]);
    model.position.set(0, .16, ITEM_RADIUS);
    if (model.main) model.besideCard = model.main.position.x;
    arm.add(model);
    dial.add(arm);
    return arm;
  });
  // 06:00 (opening view), 09:00, 12:00, 15:00
  const views = [
    [[0, 5.2, 12], [0, 1.3, 0]],
    [[0, 4.8, 12], [0, 1.3, 0]],
    [[0, 5.2, 12], [0, 1.25, 0]],
    [[0, 5.4, 12], [0, 1.25, 0]],
  ].map(view => view.map(point => new Vector3(...point)));
  const dawn = new Color(0xfff3dc);
  const afternoon = new Color(0xffc081);
  const moon = new Color(0xfff1d6);
  const position = new Vector3();
  const target = new Vector3();
  const hero = document.querySelector('.hero');
  const lead = hero.querySelector('.lead');
  const field = document.getElementById('field');
  const panel = document.querySelector('.chapters');
  const spreads = [...panel.querySelectorAll('.spread')];
  const marks = [hero, ...spreads];
  const links = [...stageElement.querySelectorAll('.contents a')];
  const clock = stageElement.querySelector('.day-clock');
  const CLOCK_SPOT = new Vector3(Math.sin(NOW_ANGLE), 0, Math.cos(NOW_ANGLE)).multiplyScalar(3.62);
  const spot = new Vector3();
  let current = null;
  // The still picture shows the same view, so the scene opens on it and the dial then turns once.
  let intro = reduced.matches ? 1 : 0;
  let shownChapter = -1;
  let shownLeave = -1;

  const showNight = leave => {
    if (leave === shownLeave) return;
    shownLeave = leave;
    const dusk = clamp((leave - .15) / .45, 0, 1);
    for (const element of [day, header]) element.style.setProperty('--dusk', dusk.toFixed(3));
    day.style.setProperty('--story', (1 - smoothstep(leave, 0, .15)).toFixed(3));
    insideSection.style.setProperty('--copy', smoothstep(leave, narrow() ? .8 : .5, 1).toFixed(3));
    day.classList.toggle('leaving', leave > .04);
    header.classList.toggle('dusk', dusk > .5);
  };

  // Keep navigation and the pinned panel in sync as the viewport changes.
  const chapterTravel = () => (field.offsetHeight - panel.offsetHeight) / 2.5;
  const pinnedTop = () => stageElement.clientHeight - panel.offsetHeight;
  function scrollTarget() {
    if (narrow()) {
      const past = pinnedTop() - field.getBoundingClientRect().top;
      if (past < 0) return Math.max(0, 1 + past / (hero.offsetHeight + hero.offsetTop - pinnedTop()));
      return Math.min(3, 1 + past / chapterTravel());
    }
    const line = innerHeight / 2;
    const centres = marks.map(mark => { const box = mark.getBoundingClientRect(); return box.top + box.height / 2; });
    if (centres[0] >= line) return 0;
    for (let i = 0; i < centres.length - 1; i++) {
      if (centres[i + 1] > line) return i + (line - centres[i]) / (centres[i + 1] - centres[i]);
    }
    return centres.length - 1;
  }

  stage.update = (k, dt) => {
    let wanted = scrollTarget();
    if (reduced.matches) wanted = Math.round(wanted);
    if (current === null) current = wanted;
    current += (wanted - current) * k;
    if (Math.abs(wanted - current) < .0005) current = wanted;
    intro = Math.min(1, intro + dt / 2.8);
    const small = narrow();

    const wantedLeave = clamp(1 - insideSection.getBoundingClientRect().top / canvas.clientHeight, 0, 1);
    night.leave += (wantedLeave - night.leave) * (1 - (1 - k) ** 2);
    if (Math.abs(wantedLeave - night.leave) < .001) night.leave = wantedLeave;
    showNight(night.leave);
    // With reduced motion the scene only fades out.
    const go = reduced.matches ? 0 : smoothstep(night.leave, .05, .95);
    const sink = (small ? -11 : -6.5) * smoothstep(go, 0, .8);
    dial.position.y = pointerArm.position.y = sink;
    ground.material.opacity = .2 * clamp(1 - go * 4, 0, 1);
    ground.visible = ground.material.opacity > 0;

    const from = Math.min(2, Math.floor(current));
    const blend = smoothstep(current - from, .22, .78);
    const hour = lerp(CHAPTER_HOURS[from], CHAPTER_HOURS[from + 1], blend);
    dial.rotation.y = NOW_ANGLE + dialAngle(hour) - (1 - smoothstep(intro, .2, 1)) * Math.PI * 2 + go * .9;

    const chapter = Math.round(current);
    let busy = intro < 1 || current !== wanted || night.leave !== wantedLeave;
    models.forEach((model, i) => {
      const near = clamp(1 - Math.abs(from + blend - i), 0, 1);
      model.scale.setScalar(lerp(.84, 1.06, near));
      // Objects ride round like seats on a big wheel: they always face the visitor.
      const angle = dial.rotation.y + arms[i].rotation.y;
      model.rotation.y = Math.sin(angle) * .2 - angle;
      if (model.card) {
        // Side cards stand up only at the pointer, and the object moves over to make room.
        const stand = smoothstep(near, .55, 1);
        model.card.scale.setScalar(Math.max(.001, stand));
        model.main.position.x = model.besideCard * stand;
      }
      busy = model.tick(k, dt) || busy;
    });

    under.picture.material.map = chapterScreens[from];
    over.picture.material.map = chapterScreens[from + 1];
    over.picture.material.opacity = smoothstep(blend, .3, .7);
    if (go > .25) {
      under.picture.material.map = chapterScreens[3];
      over.picture.material.map = chapterScreens[0];
      over.picture.material.opacity = smoothstep(go, .25, .65);
    }
    over.visible = over.picture.material.opacity > 0;
    const leaving = from ? 1 : blend;
    const pose = name => lerp(heroPhone[name], dayPhone[name], leaving);
    const phoneSize = pose('size') * (small ? 1.07 : 1);
    phone.position.y = .2 + 1.46 * phoneSize;
    phone.rotation.set(pose('lean'), Math.sin(blend * Math.PI) * -.16, 0);
    phone.scale.setScalar(phoneSize);
    if (go) {
      phone.position.y = lerp(phone.position.y, 0, go);
      phone.rotation.x = lerp(phone.rotation.x, FOLDED.lean, go);
      phone.rotation.y = lerp(phone.rotation.y, FOLDED.turn, go);
      phone.scale.setScalar(lerp(phone.scale.x, 1, go));
    }

    const sun = (hour - 6) / 9;
    key.position.set(lerp(-5.5, 5, sun), lerp(6.5, 7.2, sun), 5).lerp(INSIDE_KEY, go);
    key.color.copy(dawn).lerp(afternoon, sun).lerp(moon, go);
    key.intensity = lerp(2.6, 1.4, go);
    scene.environmentIntensity = lerp(.5, .4, go);
    rim.intensity = 6 * go;
    cool.intensity = 2.2 * go;

    position.lerpVectors(views[from][0], views[from + 1][0], blend);
    target.lerpVectors(views[from][1], views[from + 1][1], blend);
    position.lerp(INSIDE_VIEW[0], go);
    target.lerp(INSIDE_VIEW[1], go);
    const height = canvas.clientHeight;
    const risen = smoothstep(current, 0, .8);
    const frame = {shift:-.004, fit:1};
    if (small) {
      // Under the opening text at first, then between the header and the text panel.
      const below = stage.between(lead.offsetTop + lead.offsetHeight, height, 1.13, .016);
      const above = stage.between(64, pinnedTop(), 1.11, .098);
      frame.shift = lerp(below.shift, above.shift, risen);
      frame.fit = lerp(below.fit, above.fit, risen);
    }
    if (go) {
      const next = insideFrame(stage);
      const scale = small ? INSIDE_ZOOM.mobile / DAY_ZOOM.mobile : INSIDE_ZOOM.desktop / DAY_ZOOM.desktop;
      frame.shift = lerp(frame.shift, next.shift, go);
      frame.fit = lerp(frame.fit, next.fit * scale, go);
    }
    stage.frameAt(frame.shift, frame.fit);
    stage.place(position, target, k);

    stage.camera.updateMatrixWorld();
    spot.copy(CLOCK_SPOT);
    spot.y += sink;
    spot.project(stage.camera);
    // On short phones the label would slide under the text panel, so keep it just above.
    const lowest = (small ? lerp(height, pinnedTop(), risen) : height) - clock.offsetHeight / 2 - 8;
    const x = Math.min(canvas.clientWidth - clock.offsetWidth / 2 - 8, (spot.x + 1) / 2 * canvas.clientWidth);
    const y = Math.min(lowest, (1 - spot.y) / 2 * height);
    clock.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;

    if (chapter !== shownChapter) {
      shownChapter = chapter;
      stageElement.dataset.chapter = chapter;
      links.forEach((link, i) => {
        if (i + 1 === chapter) link.setAttribute('aria-current', 'step');
        else link.removeAttribute('aria-current');
      });
    }
    const quarter = Math.round(hour * 4) / 4;
    const time = String(Math.floor(quarter)).padStart(2, '0') + ':' + String(quarter % 1 * 60).padStart(2, '0');
    if (clock.textContent !== time) clock.textContent = time;
    return busy;
  };
  panel.addEventListener('change', () => stage.wake(1200));

  // The pinned phone panel has no scroll position of its own for each chapter, so work it out.
  const showChapter = (index, behavior) => {
    const top = scrollY + field.getBoundingClientRect().top - pinnedTop() + index * chapterTravel();
    scrollTo({top:top + 2, behavior});
  };
  const chapterOf = hash => hash === '#field' ? 0 : spreads.findIndex(spread => '#' + spread.id === hash);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    const index = link ? chapterOf(link.hash) : -1;
    if (index < 0 || !narrow() || !root.classList.contains('world3d')) return;
    event.preventDefault();
    showChapter(index, reduced.matches ? 'instant' : 'smooth');
  });
  panel.addEventListener('focusin', event => {
    const index = spreads.indexOf(event.target.closest('.spread'));
    if (narrow() && root.classList.contains('world3d') && index !== Math.max(0, shownChapter - 1)) showChapter(index, 'instant');
  });
  if (narrow() && chapterOf(location.hash) >= 0) showChapter(chapterOf(location.hash), 'instant');
  await stage.start();
}

/* ---------- B: inside the app ---------- */
async function buildInside(canvas) {
  const section = insideSection;
  const items = [...insideList.children];
  const stage = await createStage(canvas, {environment:.4, keyPower:1.4, zoom:INSIDE_ZOOM, offset:INSIDE_OFFSET});
  const {scene, key} = stage;
  const load = loader(stage);
  key.position.copy(INSIDE_KEY);
  nightLights(scene);

  const rig = new Group();
  scene.add(rig);
  const shade = new Color();
  const layers = [];
  for (const [i, name] of ['today', 'schedule', 'nutrition', 'activities', 'water', 'coach'].entries()) {
    await breath();
    // The first and last screens are whole phones: one comes from the dial, the other goes on to the demo.
    const whole = !i || i === 5;
    const layer = whole ? phoneBody() : new Group();
    if (!whole) add(layer, slab(1.54, 2.87, .02, .19), material([0, 0xf4e04d, 0xffa552, 0x7ee081, 0x8ec2ff, 0xf4e04d][i], .3, .25), 0, 0, .08);
    const face = screenFace(phoneScreen(stage, name));
    face.position.z = .15;
    layer.add(face);
    layer.light = 1;
    layer.picture = face.picture;
    rig.add(layer);
    layers.push(layer);
  }
  // Each name in the list becomes a button that scrolls to its screen.
  const STEPS = layers.length;
  // The last screenful of scrolling belongs to the handover to the demo.
  const travelIn = box => Math.max(1, box.height - 2 * canvas.clientHeight);
  const buttons = items.map((item, i) => {
    const heading = item.querySelector('h3');
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...heading.childNodes);
    heading.append(button);
    button.addEventListener('click', () => {
      const box = section.getBoundingClientRect();
      scrollTo({top:scrollY + box.top + travelIn(box) * (i + .5) / STEPS, behavior:reduced.matches ? 'instant' : 'smooth'});
    });
    return button;
  });
  const goal = new Vector3();
  const [position, target] = INSIDE_VIEW;

  /* The stack folds into its last phone, which then lands exactly on the working phone of the demo.
     `demo-meal-snap.webp` is a picture of that phone's first screen. */
  const demo = document.getElementById('demo');
  const handset = demo.querySelector('.handset');
  const glass = demo.querySelector('.glass-face');
  const FACE = {width:1.52, height:2.85, front:.156};
  const lander = layers[5];
  const snap = screenFace(load('demo-meal-snap'), FACE.width, FACE.height);
  snap.position.z = FACE.front;
  lander.add(snap);
  const eye = new Vector3();
  const spot = new Vector3();
  const size = new Vector3();
  let fold = 0;
  let landed = true;
  const land = value => {
    landed = value;
    section.classList.toggle('landed', value);
    demo.classList.toggle('flying', !value);
  };
  // Where the demo's screen will be on this canvas once the demo has arrived.
  const landingSpot = () => {
    const pinned = parseFloat(getComputedStyle(demo).getPropertyValue('--swap')) - demo.offsetTop;
    const inPage = element => {
      let x = 0;
      let y = 0;
      for (; element; element = element.offsetParent) {
        x += element.offsetLeft + element.clientLeft;
        y += element.offsetTop + element.clientTop;
      }
      return [x, y];
    };
    const [x, y] = inPage(glass);
    return {x:x + glass.offsetWidth / 2, y:y + glass.offsetHeight / 2 + pinned, width:glass.offsetWidth, height:glass.offsetHeight};
  };
  // Using the phone before it has landed finishes the landing, so nobody works a hidden screen.
  for (const type of ['click', 'focusin']) {
    demo.querySelector('.phone-stage').addEventListener(type, () => landed || demo.scrollIntoView());
  }
  // Without this a very fast scroll could leave the working phone hidden.
  new IntersectionObserver(([entry]) => entry.isIntersecting || land(true)).observe(canvas);

  let opened = 0;
  let active = -1;
  let placed = false;

  stage.update = k => {
    const box = section.getBoundingClientRect();
    const height = canvas.clientHeight;
    const progress = clamp(-box.top / travelIn(box), 0, 1);
    const left = (box.bottom - height) / height;
    const wantedFold = left < .002 ? 1 : clamp(1 - left, 0, 1);
    if (Math.abs(wantedFold - fold) > .6) placed = false; // a jump, not a scroll
    fold += (wantedFold - fold) * (placed ? k : 1);
    if (Math.abs(wantedFold - fold) < .001) fold = wantedFold;
    section.classList.toggle('leaving', wantedFold > 0);
    section.style.setProperty('--away', (1 - smoothstep(fold, 0, .2)).toFixed(3));
    // With reduced motion the stack only fades out.
    const flight = reduced.matches ? 0 : smoothstep(fold, .1, 1);
    const folded = reduced.matches ? 0 : smoothstep(fold, 0, .5);
    // Take over once the first scene's phone is in place, or at once if the visitor is already past it.
    const here = box.top <= 1;
    const arrived = here && (night.leave > .99 || box.top < -.25 * innerHeight);
    section.classList.toggle('arrived', arrived);
    const wantedOpen = reduced.matches ? 1 : arrived ? smoothstep(progress, .004, .09) : 0;
    opened += (wantedOpen - opened) * (placed ? k : 1);
    if (Math.abs(wantedOpen - opened) < .001) opened = wantedOpen;
    const open = opened * (1 - folded);
    const index = Math.min(layers.length - 1, Math.floor(progress * STEPS));
    if (index !== active) {
      active = index;
      items.forEach((item, i) => {
        item.classList.toggle('on', i === index);
        if (i === index) buttons[i].setAttribute('aria-current', 'true');
        else buttons[i].removeAttribute('aria-current');
      });
    }
    const ease = placed ? k * .8 : 1;
    placed = true;
    let busy = opened !== wantedOpen || fold !== wantedFold || here !== arrived;
    const spread = narrow() ? .5 : 1.02;
    const recentre = (index - (layers.length - 1) / 2) * spread * (narrow() ? .24 : .47);
    layers.forEach((layer, i) => {
      const front = i === index;
      const step = i - index;
      const reach = Math.abs(step) ** .75; // screens further back bunch up, so all six stay in view
      goal.set(
        (Math.sign(step) * (reach * spread + .42) + recentre) * open,
        front ? 0 : .06 * open,
        front ? 1.1 * open : -(.12 + (.9 + reach * .9) * open),
      );
      const size = front ? lerp(1, 1.3, open) : 1;
      layer.scale.setScalar(layer.scale.x + (size - layer.scale.x) * ease);
      if (layer.position.distanceToSquared(goal) > .00002) busy = true;
      layer.position.lerp(goal, ease);
      const turn = (front ? lerp(FOLDED.turn, -.14, open) : FOLDED.turn) * (1 - flight);
      layer.rotation.y += (turn - layer.rotation.y) * ease;
      const light = front ? 1 : lerp(1, .34, open);
      if (Math.abs(light - layer.light) > .003) busy = true;
      layer.light += (light - layer.light) * ease;
      layer.picture.material.color.copy(shade.setScalar(layer.light));
    });
    rig.rotation.x = lerp(FOLDED.lean, .03, open) * (1 - flight);
    const {shift, fit} = insideFrame(stage);
    stage.frameAt(shift, fit);

    rig.position.set(0, 0, 0);
    rig.scale.setScalar(1);
    snap.picture.material.opacity = smoothstep(flight, .4, .8);
    snap.glass.material.opacity = .45 * snap.picture.material.opacity * (1 - flight);
    snap.visible = snap.picture.material.opacity > 0;
    if (flight) {
      const goalBox = landingSpot();
      // The size of one pixel per unit of distance from the camera.
      const pixel = 2 * Math.tan(stage.camera.fov * Math.PI / 360) / (stage.camera.zoom * height);
      const share = goalBox.width * pixel / FACE.width;
      const scale = position.z * share / (1 + FACE.front * share);
      const unit = pixel * (position.z - FACE.front * scale);
      const middle = canvas.clientWidth * (narrow() ? .5 : .5 + INSIDE_OFFSET);
      spot.set((goalBox.x - middle) * unit, (height * (.5 + shift) - goalBox.y) * unit, 0);
      size.set(scale, goalBox.height * unit / FACE.height, scale);
      rig.position.lerp(spot, flight);
      rig.scale.lerp(size, flight);
      section.style.setProperty('--spot-x', goalBox.x + 'px');
      section.style.setProperty('--spot-y', goalBox.y + 'px');
      section.style.setProperty('--disc-size', getComputedStyle(handset.parentElement, '::before').width);
    }
    section.style.setProperty('--disc', smoothstep(fold, .4, .92).toFixed(3));
    demo.style.setProperty('--copy', smoothstep(fold, narrow() ? .85 : .5, 1).toFixed(3));
    const settled = fold === 1 && lander.position.lengthSq() < .0002 && Math.abs(lander.rotation.y) < .004;
    if (!reduced.matches) land(settled);
    eye.set(position.x, position.y * (1 - flight), position.z);
    stage.place(eye, target, k, 1 - flight);
    return busy;
  };
  await stage.start();
}

/* ---------- start ---------- */
const fonts = Promise.all([document.fonts.load('700 20px Public'), document.fonts.load('italic 500 20px News')]);
const failed = error => {
  root.classList.remove('world3d');
  console.error('3D scene unavailable', error);
};
fonts.catch(() => {}).then(async () => {
  await buildDay(document.getElementById('day-canvas'));
  // Prepare the second scene while the page is idle, so it does not interrupt scrolling.
  const inside = document.getElementById('inside-canvas');
  let built = false;
  const build = () => {
    if (built) return;
    built = true;
    near.disconnect();
    buildInside(inside).catch(failed);
  };
  const near = new IntersectionObserver(([entry]) => entry.isIntersecting && build(), {rootMargin:'120% 0px'});
  setTimeout(() => window.requestIdleCallback ? requestIdleCallback(build, {timeout:2000}) : build(), 2200);
  near.observe(inside.parentElement);
}).catch(failed);
