// One website, four acts. Each act only says where things belong at a given second; springs take
// them there, so every change is smooth, also when the visitor jumps from one act to another.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute,
  Object3D, Shape, ExtrudeGeometry, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture,
  DirectionalLight, PMREMGenerator, BoxGeometry, PlaneGeometry, PCFSoftShadowMap, BackSide,
} from './vendor/three.min.js';
import takePhotos from './photos.js';
import {
  BLOCKS, PAGE, WINDOW, printBlocks, printClutter, printWindows, printWall,
} from './prints.js';
import {
  PANEL, ROW, SOURCE, printTools, printPanels,
} from './panels.js';
import createBird, { TIP } from './bird.js';
import { createWord, createCounter } from './keywords.js';

const FOV = 24;
const VIEW = [7.1, 7.1]; // world units that always fit in the stage
const UNIT = 3.6 / PAGE; // the page is 3.6 wide
const GAP = 0.075;

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const nextTask = () => new Promise((resolve) => { setTimeout(resolve); });

/* ---------- things ---------- */

function slabGeometry(w, h, depth, radius, detail = 3) {
  const [x, y] = [w / 2, h / 2];
  const shape = new Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0);
  shape.lineTo(x, y - radius);
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2);
  shape.lineTo(-x + radius, y);
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + radius);
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5);
  const bevel = 0.01;
  const geometry = new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: detail,
    curveSegments: detail * 3 + 1,
  });
  geometry.translate(0, 0, -depth + bevel);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  }
  return geometry;
}

/**
 * A face that holds two prints. `wipe` moves from the first to the second, top to bottom; with
 * `back` the second is on the other side of the sheet. With `cells`, both prints hold that many
 * pages side by side and every instance shows the one in its `cell`.
 */
function faceMaterial(first, second, { back = false, cells = 0 } = {}) {
  const uniforms = {
    second: { value: second },
    wipe: { value: 0 },
    back: { value: back ? 1 : 0 },
    cells: { value: cells },
  };
  const material = new MeshStandardMaterial({ map: first, roughness: 0.62 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying float vSide;
        varying float vCell;
        ${cells ? 'attribute float cell;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSide = normal.z;
        vCell = ${cells ? 'cell' : '0.'};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vSide;
        varying float vCell;
        uniform sampler2D second;
        uniform float wipe, back, cells;
        vec4 ink(vec4 c) {
          vec3 bright = pow((c.rgb + .055) / 1.055, vec3(2.4));
          return vec4(mix(bright, c.rgb / 12.92, step(c.rgb, vec3(.04045))), c.a);
        }`)
      .replace('#include <map_fragment>', `
        vec2 one = vMapUv;
        vec2 other = vMapUv;
        float edge = wipe * 1.06 - .03 - (1. - vMapUv.y);
        float shown = smoothstep(-.004, .004, edge);
        if (back > .5) {
          shown = step(vSide, 0.);
          other.x = 1. - other.x;
        }
        if (cells > .5) {
          one.x = (vCell + clamp(one.x, .01, .99)) / cells;
          other.x = (vCell + clamp(other.x, .01, .99)) / cells;
        }
        diffuseColor *= ink(mix(texture2D(map, one), texture2D(second, other), shown));
        // the edge of the new print casts a thin shadow on the old one
        if (back < .5) diffuseColor.rgb *= 1. - .45 * smoothstep(-.05, 0., edge) * (1. - shown);`);
  };
  // the wall needs its own program, the rest can share one
  material.customProgramCacheKey = () => `face${cells ? 'wall' : ''}`;
  return Object.assign(material, { uniforms });
}

/* a face with one print */
function plainMaterial(print) {
  const material = faceMaterial(print, print);
  material.uniforms.wipe.value = 1;
  return material;
}

const POSE = 7; // x, y, z, turn x, turn y, turn z, scale

/* anything that moves: it has a target pose and a spring with weight */
function actor(object, stiffness = 34) {
  const now = new Float32Array(POSE);
  const speed = new Float32Array(POSE);
  const goal = new Float32Array(POSE);
  const self = {
    object, stiffness, now, speed,
  };
  self.to = (x, y, z = 0, rx = 0, ry = 0, rz = 0, scale = 1) => {
    goal.set([x, y, z, rx, ry, rz, scale]);
    return self;
  };
  self.jump = () => {
    now.set(goal);
    speed.fill(0);
  };
  self.hidden = () => now[6] < 0.02;
  self.step = (dt) => {
    // nothing slides in from where it was last hidden
    if (!dt || (self.hidden() && goal[6] > 0.02 && self.from)) {
      if (dt) {
        now.set(self.from);
        now[6] = 0.02;
        speed.fill(0);
      } else self.jump();
    }
    const damping = 2 * Math.sqrt(self.stiffness);
    const steps = Math.ceil(dt / 0.008);
    for (let n = 0; n < steps; n += 1) {
      const h = dt / steps;
      for (let i = 0; i < POSE; i += 1) {
        speed[i] += (self.stiffness * (goal[i] - now[i]) - damping * speed[i]) * h;
        now[i] += speed[i] * h;
      }
    }
    object.position.set(now[0], now[1], now[2]);
    object.rotation.set(now[3], now[4], now[5]);
    object.scale.setScalar(Math.max(now[6], 0.0001));
    object.visible = now[6] > 0.015;
  };
  return self;
}

/* a studio: a dark room with three soft boxes, used only for light and reflections */
function studio(renderer) {
  const room = new Scene();
  const add = (size, at, light, side) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ side }));
    mesh.material.color.setScalar(light);
    mesh.position.set(...at);
    room.add(mesh);
  };
  add([20, 14, 20], [0, 0, 0], 0.34, BackSide);
  add([7, 0.2, 6], [-2, 6.6, 3], 7);
  add([0.2, 7, 5], [-9.6, 1, 3], 4);
  add([0.2, 8, 1.6], [9.6, 0, -2], 6);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.03);
  generator.dispose();
  room.traverse((mesh) => {
    mesh.geometry?.dispose();
    mesh.material?.dispose();
  });
  return texture;
}

/* ---------- the stage ---------- */

/**
 * @param {Element} container the stage
 * @param {string[][]} words the keywords of each act
 */
export default async function createStage(container, words = []) {
  await Promise.all(['500 40px geist', '600 40px geist', '400 40px geist-mono']
    .map((font) => document.fonts.load(font)));
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const { domElement: canvas } = renderer;
  canvas.setAttribute('aria-hidden', 'true');

  // every step below is its own task, so the page stays responsive
  const photos = await takePhotos(renderer);
  await nextTask();
  const prints = printBlocks(photos);
  await nextTask();
  const windowPrints = printWindows(prints, GAP);
  await nextTask();
  const wallPrints = printWall(photos, prints);
  await nextTask();
  const toolPrints = printTools(photos);
  await nextTask();
  const panelPrints = printPanels(photos);
  await nextTask();

  const scene = new Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.86;
  const key = new DirectionalLight(0xffffff, 2);
  key.position.set(-4, 6, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, {
    left: -5.5, right: 5.5, top: 5, bottom: -5, near: 1, far: 24,
  });
  scene.add(key);
  const camera = new PerspectiveCamera(FOV, 1, 1, 60);

  const textures = [];
  // no colour space here: browsers convert it on the processor, which takes longer than a frame,
  // so the face material does it on the graphics card
  const texture = (print) => {
    const map = new CanvasTexture(print);
    map.anisotropy = 8;
    textures.push(map);
    return map;
  };
  const rim = new MeshStandardMaterial({ color: 0xe9e9e6, roughness: 0.55 });
  const slab = (w, h, depth, radius, face, side = rim) => {
    const mesh = new Mesh(slabGeometry(w, h, depth, radius), [face, side]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const actors = [];
  const cast = (object, stiffness, parent = scene) => {
    parent.add(object);
    const one = actor(object, stiffness);
    actors.push(one);
    return one;
  };

  /* the page: five blocks in one group */
  const page = cast(new Group(), 20);
  const total = BLOCKS.reduce((sum, [, h]) => sum + h * UNIT, 0) + GAP * (BLOCKS.length - 1);
  let top = total / 2;
  const blocks = prints.map((print) => {
    const h = print.h * UNIT;
    const looks = {
      before: texture(print.before), design: texture(print.design), after: texture(print.after),
    };
    const face = faceMaterial(looks.before, looks.after);
    const one = cast(slab(3.6, h, 0.11, 0.055, face), 30, page.object);
    Object.assign(one, {
      h, y: top - h / 2, looks, face, wipe: 0,
    });
    top -= h + GAP;
    return one;
  });
  const clutter = printClutter().map(({ w, h, face }) => cast(
    slab(w * UNIT, h * UNIT, 0.06, 0.02, plainMaterial(texture(face))),
    40,
    page.object,
  ));
  await nextTask();

  /* where a build starts: the design file and the current site, both beside the page */
  const windows = windowPrints.map((print) => cast(
    slab(WINDOW.w, WINDOW.h, 0.08, 0.09, plainMaterial(texture(print))),
    26,
    page.object,
  ));

  /* the whole site: a wall of pages, each with its redesign on the back */
  const COLS = 23;
  const ROWS = 11;
  const SHEET = 0.267;
  const STEP = [0.308, 0.462];
  const inWall = SHEET / 3.6; // the size of the page when it hangs in the wall
  const chance = (i, n) => {
    const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const places = Array.from({ length: COLS * ROWS }, (_, i) => {
    const x = ((i % COLS) - (COLS - 1) / 2) * STEP[0];
    const y = ((ROWS - 1) / 2 - Math.floor(i / COLS)) * STEP[1];
    const first = !x && !y;
    return {
      x,
      y,
      first,
      // the change spreads from the page that is already done
      start: first ? -9 : 1.5 + Math.hypot(x, y) * 0.5 + chance(i, 1) * 0.3,
      loose: [0, 1, 2, 3].map((n) => chance(i, n + 2) - 0.5),
      cell: first ? 0 : 1 + Math.floor(chance(i, 7) * (wallPrints.count - 1)),
    };
  });
  const sheetShape = slabGeometry(SHEET, total * inWall, 0.018, 0.009, 1);
  sheetShape.setAttribute('cell', new InstancedBufferAttribute(
    new Float32Array(places.map(({ cell }) => cell)),
    1,
  ));
  const wallFace = faceMaterial(texture(wallPrints.before), texture(wallPrints.after), {
    back: true, cells: wallPrints.count,
  });
  const wallRim = rim.clone();
  const sheets = new InstancedMesh(sheetShape, [wallFace, wallRim], places.length);
  sheets.castShadow = true;
  sheets.receiveShadow = true;
  sheets.frustumCulled = false;
  const wall = cast(new Group().add(sheets), page.stiffness);
  const dummy = new Object3D();
  const hang = (t) => {
    // stepping back, the neighbours come into view from outside
    const apart = 1 + 1.8 * (1 - smooth(t / 1.1));
    places.forEach(({
      x, y, first, start, loose: [a, b, c, d],
    }, i) => {
      const turn = smooth((t - start) / 0.85);
      const old = 1 - turn;
      dummy.position.set(
        x * apart + a * 0.11 * old,
        y * apart + b * 0.11 * old,
        first ? -0.03 : c * 0.12 * old + Math.sin(turn * Math.PI) * 0.45,
      );
      dummy.rotation.set(0, turn * Math.PI, d * 0.24 * old);
      dummy.updateMatrix();
      sheets.setMatrixAt(i, dummy.matrix);
    });
    sheets.instanceMatrix.needsUpdate = true;
  };
  hang(0);
  // how many pages have been moved after `t` seconds
  const moved = (t) => places
    .reduce((sum, { start }) => sum + smooth((t - start - 0.25) / 0.35), 0);
  await nextTask();

  /* the parts of the site people use: old in front, new and working on the back */
  const screens = []; // prints that change while they are looked at
  const screen = (print) => {
    const map = texture(print.el);
    screens.push({ map, print });
    return map;
  };
  const tools = toolPrints.map(({ size: [w, h], before, after }) => cast(
    slab(w, h, 0.09, 0.1, faceMaterial(texture(before), screen(after), { back: true })),
    22,
  ));

  /* the three places where a page is judged */
  const panel = (map, size = PANEL, depth = 0.09, radius = 0.12) => slab(
    ...size,
    depth,
    radius,
    plainMaterial(map),
  );
  const panels = [
    screen(panelPrints.speed), texture(panelPrints.search), screen(panelPrints.answer),
  ].map((map) => cast(panel(map), 24));
  const rows = panelPrints.rows.map((print) => cast(
    panel(texture(print), ROW, 0.05, 0.06),
    30,
    panels[1].object,
  ));
  const source = cast(
    panel(texture(panelPrints.source), SOURCE, 0.05, 0.08),
    40,
    panels[2].object,
  );
  await nextTask();

  const birds = [createBird(), createBird()].map(({ bird, beat }) => Object.assign(
    cast(bird, 60),
    { beat },
  ));

  /* the outlines of the design, laid over what was built from it */
  const chalk = new MeshBasicMaterial({ color: 0xf6f6f4, transparent: true, opacity: 0 });
  const outlines = blocks.map(({ h }) => {
    const group = new Group();
    const [x, y] = [1.8 + GAP / 2, (h + GAP) / 2];
    const bar = (w, tall, left, up) => {
      const mesh = new Mesh(new PlaneGeometry(w, tall), chalk);
      mesh.position.set(left, up, 0);
      group.add(mesh);
    };
    [-1, 1].forEach((side) => {
      bar(x * 2, 0.022, 0, side * y);
      bar(0.022, y * 2, side * x, 0);
      [-1, 1].forEach((end) => bar(0.12, 0.12, side * x, end * y));
    });
    return cast(group, 44, page.object);
  });

  /* the words that go with an act, in the lower left corner of the stage */
  const SIZE = 0.92;
  const corner = [-3.42, -2.98, 0.5];
  const seat = (one) => {
    one.object.position.set(...corner);
    scene.add(one.object);
    textures.push(one.map);
    return one;
  };
  const say = (act, i) => {
    const word = words[act]?.[i];
    return word ? seat(createWord(word, SIZE)) : { show() {} };
  };
  const [fast, accurate] = [say(1, 0), say(1, 1)];
  const counter = seat(createCounter(`${places.length}`.length, SIZE));
  const unit = say(2, 0);
  /* the number starts at the corner, however many digits it has */
  const tally = (value) => {
    counter.count(value);
    const digits = 1 + smooth(value - 9) + smooth(value - 99);
    const left = corner[0] - (3 - digits) * (counter.width / 3);
    counter.object.position.x = left;
    if (unit.object) unit.object.position.x = left + counter.width + SIZE * 0.22;
  };
  tally(0);
  const functions = say(2, 1);
  const spoken = [
    [1, fast, 1.3, 4.9], [1, accurate, 5.2, 99],
    [2, counter, 1.9, 5.3], [2, unit, 2, 5.3], [2, functions, 5.6, 99],
  ];
  await nextTask();

  /* where things come in from, instead of appearing in place */
  birds.forEach((bird, i) => { bird.from = [4.8, i ? -2.6 : 3.6, 2, 0, Math.PI, 0, 0]; });
  windows.forEach((one, i) => { one.from = [6.5, i ? -2.4 : 2.4, -2, 0, -0.9, 0, 0]; });
  tools.forEach((tool, i) => { tool.from = [[-0.8, 1.2, -0.6][i], 0, -3, 0, 0, 0, 0]; });
  panels.forEach((one, i) => { one.from = [[-0.4, 0.4, 0][i], -3.4, 0, -0.5, 0, 0, 0]; });
  source.from = [0, -0.85, 0, 0, 0, 0, 0];

  /* ---------- the acts ---------- */

  const away = {
    page: () => page.to(0, 0, -2.4, 0, 0, 0, 0),
    clutter: () => clutter.forEach((piece) => piece.to(3.2, -3, 1, 0, 0, -1, 0)),
    windows: () => windows.forEach((one, i) => one.to(5, i ? -2 : 2, -3, 0, -0.9, 0, 0)),
    birds: () => birds.forEach((bird, i) => bird.to(4.8, i ? -2.6 : 3.6, 2, 0, Math.PI, 0, 0)),
    wall: () => wall.to(0, 0, -5, 0, 0, 0, 0),
    tools: () => tools.forEach((tool, i) => tool.to((i - 1) * 2, -3, -2, 0, Math.PI, 0, 0)),
    panels: () => panels.forEach((one, i) => one.to((i - 1) * 2, -3, -3, 0, 0, 0, 0)),
  };
  const leave = (...names) => names.forEach((name) => away[name]());

  // how the old page sat: too tight, out of line, some of it on top of the rest
  const crooked = [[0.12, -0.03, 0.02, 0.012], [-0.17, 0.09, 0.2, -0.022], [0.2, 0.2, 0.34, 0.03],
    [-0.1, 0.32, 0.12, -0.028], [0.24, 0.4, 0.3, 0.018]];
  const stuck = [[0.72, 0.1, 0.62, 0.05], [-1.42, 1.5, 0.5, -0.16], [0.1, -2.06, 0.66, -0.02],
    [1.28, -1.36, 0.6, 0.07]];

  const acts = [
    /* taste: the clutter goes, then every block is redrawn and finds its line */
    (t) => {
      page.to(0, 0, 0, 0.03, -0.36 + 0.14 * clamp((t - 3) / 4), 0, 1.06);
      blocks.forEach((block, i) => {
        const done = t > 3 + i * 0.36;
        const [x, y, z, rz] = done ? [0, 0, 0, 0] : crooked[i];
        block.to(x, block.y + y, z, 0, 0, rz);
        block.first = 'before';
        block.goal = done ? 1 : 0;
      });
      clutter.forEach((piece, i) => {
        const [x, y, z, rz] = stuck[i];
        const gone = t - 1.5 - i * 0.32;
        // swept off to the right, away from the words
        if (gone > 0.7) piece.to(3.6, y - 2.6, 2.2, 0.5, 0.6, -0.9, 0);
        else if (gone > 0) piece.to(2.6, y - 0.9, 2, 0.3, 0.4, -0.45);
        else piece.to(x, y, z, 0, 0, rz);
      });
      leave('windows', 'birds', 'wall', 'tools', 'panels');
    },
    /* agent: two of them work at once, one from the design file and one from the current site */
    (t) => {
      const begin = 1.4;
      const each = 1.05;
      const rise = 0.42; // leaves room for the words below
      const built = t > begin + each * 3 + 0.55;
      const [left, scale] = built ? [-1.2, 0.94] : [-1.62, 0.86];
      page.to(left, rise, 0, 0.02, built ? 0.16 : 0.1, 0, scale);

      const lean = -0.24;
      const at = [[3.98, 1.52, 0.4], [3.98, -1.52, 0.4]];
      windows.forEach((one, i) => {
        const [x, y, z] = at[i];
        if (built) one.to(x + 0.1, y * 0.92, z - 2.2, 0, lean - 0.16, 0, 0.9);
        else one.to(x, y, z, 0, lean, 0);
      });

      const points = [
        [-0.6, 1.9 + Math.sin(t * 1.4) * 0.1], [-0.6, -0.8 + Math.sin(t * 1.6) * 0.1],
      ];
      const above = 0.07;
      const spotOn = ([x, y, z], block) => [
        x + WINDOW.x * Math.cos(lean) + above * Math.sin(lean),
        y + WINDOW.y + block.y * WINDOW.page,
        z - WINDOW.x * Math.sin(lean) + above * Math.cos(lean),
      ];
      // the design gives the first two blocks, the current site the other three
      blocks.forEach((block, i) => {
        const from = i < 2 ? 0 : 1;
        const turn = from ? i - 2 : i + 0.3;
        const time = t - begin - turn * each;
        const spot = spotOn(at[from], block);
        if (time < 0) block.to(...spot, 0, lean, 0, WINDOW.page);
        else if (time < 0.2) block.to(spot[0] - 0.6, spot[1], spot[2] + 0.8, 0, lean, 0, 0.5);
        else block.to(0, block.y, 0);
        block.first = from ? 'before' : 'design';
        block.goal = time > 0.42 ? 1 : 0;
        // first to the block, then along with it to its place
        if (time > -0.4 && time < 0.2) {
          points[from] = [left + (at[from][0] + 0.3) * scale, rise + spot[1] * scale];
        } else if (time >= 0.2 && time < each - 0.4) {
          points[from] = [left + 1.86 * scale, rise + block.y * scale];
        }
        // when all is built, the outlines of the design fly over and fit
        if (t < 5.1 + i * 0.13) {
          outlines[i].to(...spotOn(at[0], block), 0, lean, 0, WINDOW.page);
          if (chalk.opacity < 0.02) outlines[i].jump();
        } else outlines[i].to(0, block.y, 0.03);
      });
      birds.forEach((bird, i) => {
        const size = built ? 0.52 : 0.36;
        const [x, y] = built
          ? [1.2 + i * 0.25, (i ? -0.75 : 1.95) + Math.sin(t * 1.7 + i * 2) * 0.1]
          : points[i];
        bird.to(x + TIP[0] * size, y - TIP[1] * size, 1.3, 0, Math.PI + 0.16, 0, size);
      });
      leave('clutter', 'wall', 'tools', 'panels');
    },
    /* migration: the page turns out to be one of many; they all follow, then their parts work */
    (t) => {
      const using = t > 5.3;
      if (wall.hidden() && t < 0.3) {
        // start exactly where the page is now, so stepping back from it shows its neighbours
        page.now.forEach((v, i) => {
          wall.now[i] = i === 6 ? v / inWall : v;
          wall.speed[i] = i === 6 ? page.speed[i] / inWall : page.speed[i];
        });
      }
      const pose = [0, 0.5, 0, 0, -0.14 + 0.03 * Math.min(t, 5), 0];
      page.to(...pose, using ? 0 : inWall);
      if (using) wall.to(0, 0.6, -3.2, 0, 0.16, 0, 1.14);
      else wall.to(...pose, 1);
      hang(t);
      if (t < 6) tally(moved(t));
      const light = 1 - 0.72 * smooth((t - 5.2) / 0.9);
      wallFace.color.setScalar(light);
      wallRim.color.setScalar(0.8 * light);
      blocks.forEach((block) => {
        block.to(0, block.y, 0);
        block.goal = 1;
      });
      const spots = [[-1.42, 1.6, 0.7], [1.95, 0.5, 0.6], [-1.42, -0.92, 0.8]];
      tools.forEach((tool, i) => {
        const time = t - 5.3 - i * 0.28;
        const [x, y, z] = spots[i];
        if (time < 0) tool.to(...tool.from);
        else if (time < 0.4) tool.to(x * 0.9, y * 0.9, z + 0.6, 0, 0.35, 0, 0.8);
        else tool.to(x, y, z, 0, Math.PI + (i === 1 ? -0.07 : 0.07), 0);
      });
      leave('clutter', 'windows', 'birds', 'panels');
    },
    /* visibility: speed, search and AI answers; each steps forward for its moment */
    (t) => {
      const turn = [0, 3.4, 6.6, 9.6].filter((from) => t >= from).length - 1;
      const spots = [[-1.74, 1.45], [1.74, 1.45], [0, -1.45]];
      panels.forEach((one, i) => {
        const [x, y] = spots[i];
        const quiet = turn < 3;
        // nothing waits behind the others before its turn
        if (i > turn) one.to(x * 0.24, -3.4, 0, -0.5, 0, 0, 0);
        else if (i === turn) one.to(x * 0.24, y * 0.2, 2.1, 0, 0, 0, 1.3);
        else one.to(x, y, quiet ? -1.3 : 0, 0, x * -0.05, 0);
      });
      // the shop's result passes the others, one at a time
      const place = 3 - [4.3, 4.8, 5.3].filter((from) => t > from).length;
      rows.forEach((row, i) => {
        const slot = i ? i - 1 + (i - 1 >= place ? 1 : 0) : place;
        const moving = !i && t > 4.1 && t < 5.9;
        row.to(0, 0.32 - slot * 0.45, moving ? 0.34 : 0.07, 0, 0, 0, i ? 1 : 1.02);
      });
      source.to(0, -0.9, t > 8.6 ? 0.2 : 0, 0, 0, 0, t > 8.6 ? 1.02 : 0);
      leave('page', 'clutter', 'windows', 'birds', 'wall', 'tools');
    },
  ];

  const pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  let clock = 0;
  let quality = Math.min(window.devicePixelRatio || 1, 2);
  let late = 0;

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas.isConnected ? canvas : container;
    if (!w || !h) return;
    renderer.setPixelRatio(quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // the canvas is larger than the stage, so nothing is cut off at the stage's edge
    const spare = h / container.clientHeight;
    const wide = w / container.clientWidth;
    const half = Math.tan((FOV * Math.PI) / 360);
    camera.userData.far = Math.max(
      (VIEW[1] * spare) / (2 * half),
      (VIEW[0] * wide) / (2 * half * camera.aspect),
    );
    camera.updateProjectionMatrix();
  };

  /**
   * @param {number} index the act
   * @param {number} t seconds into it
   * @param {number} dt seconds since the last frame; 0 shows the result at once
   */
  const render = (index, t, dt) => {
    clock += dt;
    acts[index](t);
    const ease = (rate) => (dt ? 1 - Math.exp(-rate * dt) : 1);

    blocks.forEach((block) => {
      const { uniforms } = block.face;
      // the first print is only changed while the second one covers it
      const wanted = block.looks[block.first];
      const covered = block.face.map === wanted;
      if (!covered && (block.wipe > 0.995 || !dt)) block.face.map = wanted;
      const goal = block.face.map === wanted ? block.goal : 1;
      const pace = covered ? dt / 0.55 : dt / 0.2;
      const left = goal - block.wipe;
      block.wipe = dt ? clamp(block.wipe + Math.sign(left) * Math.min(pace, Math.abs(left))) : goal;
      uniforms.wipe.value = block.wipe;
    });
    spoken.forEach(([act, word, from, to]) => {
      word.show(index === act && t >= from && t < to, dt);
    });
    const drawnOver = index === 1 && t > 4.9 ? 1 : 0;
    chalk.opacity += (drawnOver - chalk.opacity) * ease(9);
    // only what is in view is drawn again
    screens.forEach(({ map, print }, i) => {
      if (index === (i < tools.length ? 2 : 3) && print.show(t)) map.needsUpdate = true;
    });
    actors.forEach((one) => one.step(dt));
    outlines.forEach(({ object }) => { object.visible = chalk.opacity > 0.01; });
    birds.forEach(({ object, beat, speed }, i) => {
      if (!object.visible) return;
      beat(clock + i * 0.7);
      // it leans into its flight
      object.rotation.z += Math.max(-0.5, Math.min(0.35, speed[0] * 0.07));
      object.position.y += Math.sin(clock * 3.4 + i * 2) * 0.03;
    });

    lean.x += (pointer.x - lean.x) * ease(3);
    lean.y += (pointer.y - lean.y) * ease(3);
    const { far } = camera.userData;
    camera.position.set(
      lean.x * 1.1 + Math.sin(clock * 0.35) * 0.25,
      0.5 - lean.y * 0.7 + Math.sin(clock * 0.27) * 0.12,
      far,
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    // a slow device gets fewer pixels, never fewer frames; the first seconds do not count, as the
    // rest of the page is still settling then
    if (clock > 3) late = Math.max(0, late + (dt > 0.024 ? 1 : -1));
    if (late > 45 && quality > 1) {
      quality = Math.max(1, quality - 0.5);
      late = 0;
      fit();
    }
  };

  container.append(canvas);
  fit();
  // get everything onto the graphics card before the first act, one piece per task, so nothing
  // is prepared in the middle of an act and the page can still be scrolled meanwhile
  await renderer.compileAsync(scene, camera);
  const inTurn = (list, work) => list.reduce(async (before, one) => {
    await before;
    await nextTask();
    work(one);
  }, null);
  await inTurn(textures, (map) => renderer.initTexture(map));
  camera.position.set(0, 0, 30);
  const pieces = actors.map(({ object }) => object).filter((object) => object !== page.object);
  pieces.forEach((object) => { object.visible = false; });
  await inTurn(pieces, (object) => {
    object.visible = true;
    renderer.render(scene, camera);
    object.visible = false;
  });
  renderer.clear();
  return { render, fit, point: (x, y) => Object.assign(pointer, { x, y }) };
}
