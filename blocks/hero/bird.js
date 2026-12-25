// The agent: a hummingbird. A smooth body carries about a thousand small feathers laid from head
// to tail; the wings and the tail are built from single long feathers.
import {
  Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, SphereGeometry, CanvasTexture,
  MeshStandardMaterial, DoubleSide, SRGBColorSpace, Matrix4, Vector3, Color,
} from './vendor/three.min.js';

// from the root of the tail to the face: where the body is, and how far it reaches
// to the back, to the belly and to the sides
const SPINE = [
  [-0.98, -1.16, 0.06, 0.06, 0.07], [-0.76, -0.84, 0.17, 0.2, 0.2],
  [-0.46, -0.42, 0.29, 0.36, 0.33], [-0.12, 0.06, 0.37, 0.47, 0.42],
  [0.22, 0.5, 0.35, 0.47, 0.41], [0.48, 0.86, 0.27, 0.34, 0.31],
  [0.66, 1.1, 0.26, 0.25, 0.27], [0.86, 1.25, 0.24, 0.22, 0.25],
  [1.02, 1.32, 0.17, 0.15, 0.17], [1.14, 1.355, 0.05, 0.05, 0.05],
];
const LENGTH = 3.35;
// where the tip of the beak is, so a scene can point with it
export const TIP = [2.28, 1.55];

const mix = (a, b, f) => a + (b - a) * f;
const step = (from, to, v) => {
  const f = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return f * f * (3 - 2 * f);
};
const chance = (n) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

function along(list, v) {
  const at = Math.min(Math.max(v, 0), 0.9999) * (list.length - 1);
  const i = Math.floor(at);
  const f = at - i;
  const [a, b, c, d] = [-1, 0, 1, 2]
    .map((n) => list[Math.max(0, Math.min(list.length - 1, i + n))]);
  return b.map((_, k) => b[k] + 0.5 * f * (c[k] - a[k]
    + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k]))));
}

/* a point on the body: v from tail to face, a around it with 0 on the back */
function skin(v, a, target = new Vector3()) {
  const [x, y, back, belly, side] = along(SPINE, v);
  const [x0, y0] = along(SPINE, v - 0.01);
  const [x1, y1] = along(SPINE, v + 0.01);
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const up = Math.cos(a) * (Math.cos(a) > 0 ? back : belly);
  return target.set(
    x - ((y1 - y0) / long) * up,
    y + ((x1 - x0) / long) * up,
    Math.sin(a) * side,
  );
}

/* how light the bird is at a point: dark back and crown, black throat, white collar, grey belly */
function tone(v, up) {
  const back = mix(0.08, 0.13, step(0.3, 0.7, v));
  const belly = mix(0.3, 0.9, step(0.28, 0.6, v));
  const below = step(0.28, -0.22, up);
  const throat = step(0.62, 0.67, v) * step(0.16, 0.02, up);
  return mix(mix(back, belly, below), 0.05, throat);
}
const isThroat = (v, up) => v > 0.645 && up < 0.1;

function geometryOf(position, uv, index, color) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  if (color) geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/* a sheet of points; `at` gives the place of each one */
function grid(rows, cols, at, paint) {
  const [position, uv, index, color] = [[], [], [], []];
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j <= cols; j += 1) {
      position.push(...at(i / rows, j / cols));
      uv.push(j / cols, i / rows);
      if (paint) color.push(...Array(3).fill(paint(i / rows, j / cols)));
      if (i < rows && j < cols) {
        const n = i * (cols + 1) + j;
        index.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1);
      }
    }
  }
  return {
    position, uv, index, color: paint && color,
  };
}

const build = ({
  position, uv, index, color,
}) => geometryOf(position, uv, index, color);

function merge(parts) {
  const all = { position: [], uv: [], index: [] };
  parts.forEach(({ position, uv, index }) => {
    const start = all.position.length / 3;
    all.position = all.position.concat(position);
    all.uv = all.uv.concat(uv);
    all.index = all.index.concat(index.map((n) => n + start));
  });
  return build(all);
}

/* a round tube through points of [x, y, z, radius] */
function tube(points, rows = 20, sides = 12) {
  return build(grid(rows, sides, (v, u) => {
    const [x, y, z, r] = along(points, v);
    const [x0, y0] = along(points, v - 0.02);
    const [x1, y1] = along(points, v + 0.02);
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    const a = u * Math.PI * 2;
    const out = Math.cos(a) * r;
    return [x - ((y1 - y0) / long) * out, y + ((x1 - x0) / long) * out, z + Math.sin(a) * r];
  }));
}

/* one feather, drawn from its shaft outwards; the root is at the bottom of the picture */
function plume(w, h, {
  fray, shaft, dark, point,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const lines = h * 1.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < lines; i += 1) {
    const f = i / lines;
    const wide = Math.sin(Math.min(1, f * 3.2) * (Math.PI / 2)) * (1 - f ** point) ** 0.6;
    [-1, 1].forEach((side) => {
      const n = i * 2 + side;
      const reach = (w / 2 - 1) * wide * (1 - chance(n) * fray);
      const y = h - f * h * 0.9;
      const light = 205 + chance(n + 0.5) * 50 - dark * 90 * f;
      ctx.strokeStyle = `rgb(${light} ${light} ${light} / 92%)`;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(w / 2, y);
      const to = w / 2 + side * reach;
      ctx.quadraticCurveTo(w / 2 + side * reach * 0.6, y - h * 0.03, to, y - h * 0.075);
      ctx.stroke();
    });
  }
  ctx.strokeStyle = shaft;
  ctx.lineWidth = w * 0.035;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, h * 0.1);
  ctx.stroke();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* lays feathers on the body, the way they grow: over each other, pointing to the tail */
function plumage() {
  const coat = [];
  const throat = [];
  const [at, ahead, beside] = [new Vector3(), new Vector3(), new Vector3()];
  let n = 0;
  let v = 0.965;
  while (v > 0.03) {
    const size = mix(0.17, 0.078, step(0.35, 0.8, v)) * mix(0.75, 1, step(0.02, 0.2, v));
    const [, , back, belly, side] = along(SPINE, v);
    const around = (Math.PI * (back + belly + side * 2)) / 2;
    const count = Math.max(7, Math.round(around / (size * 0.42)));
    for (let i = 0; i < count; i += 1) {
      n += 1;
      const a = ((i + (n % 2) * 0.1 + chance(n) * 0.55) / count) * Math.PI * 2;
      const up = Math.cos(a);
      const place = v + (chance(n + 0.3) - 0.5) * size * 0.2;
      skin(place, a, at);
      const down = skin(place - 0.012, a, ahead).sub(at).normalize().clone();
      const across = skin(place, a + 0.05, beside).sub(at).normalize().clone();
      const out = across.clone().cross(down).normalize();
      const [x, y] = along(SPINE, place);
      if (out.dot(at.clone().sub(new Vector3(x, y, 0))) < 0) out.negate();
      // the tip stands off the body a little
      down.addScaledVector(out, 0.1 + chance(n + 0.7) * 0.1).normalize();
      down.addScaledVector(across, (chance(n + 0.9) - 0.5) * 0.24).normalize();
      const right = down.clone().cross(out).normalize();
      const face = right.clone().cross(down).normalize();
      const scale = size * (0.85 + chance(n + 0.1) * 0.35);
      const matrix = new Matrix4().makeBasis(
        right.multiplyScalar(scale * (isThroat(v, up) ? 0.95 : 0.8)),
        down.multiplyScalar(scale * 1.35),
        face.multiplyScalar(scale),
      ).setPosition(at.addScaledVector(face, 0.012));
      const shade = tone(place, up + (chance(n + 0.6) - 0.5) * 0.18);
      (isThroat(v, up) ? throat : coat).push([matrix, shade * (0.82 + chance(n + 0.2) * 0.36)]);
    }
    v -= (size * 0.36) / LENGTH;
  }
  return { coat, throat };
}

/* the blade of a long feather: root at [x, y], pointing along `angle`, bent back like a sabre */
function blade([x, y], angle, length, width, bend, lift) {
  return grid(9, 2, (v, u) => {
    const turn = angle + bend * v * v;
    const reach = length * v;
    const out = (u - 0.5) * width;
    return [
      x + Math.cos(turn) * reach - Math.sin(turn) * out,
      y + Math.sin(turn) * reach + Math.cos(turn) * out,
      lift + (u - 0.5) ** 2 * width * 0.3,
    ];
  });
}

const SPAN = 2.5;

/* the wing lies flat: y runs to its tip, x to its front edge */
function wingShape() {
  const parts = [];
  // ten long feathers from the hand, then six short ones from the arm
  for (let i = 0; i < 10; i += 1) {
    const f = i / 9;
    parts.push(blade(
      [0.06 - f * 0.04, 0.62 - f * 0.26],
      1.62 + f * 0.98,
      1.92 - f * 0.86,
      0.25 + f * 0.05,
      0.34 - f * 0.12,
      -i * 0.006,
    ));
  }
  for (let i = 0; i < 6; i += 1) {
    const f = i / 5;
    const lift = -0.06 - i * 0.006;
    parts.push(blade([0.02, 0.38 - f * 0.34], 2.62 + f * 0.42, 0.92 - f * 0.2, 0.27, 0.1, lift));
  }
  // the small ones that cover their roots
  [[0.62, 0.42], [0.44, 0.34]].forEach(([length, width], row) => {
    for (let i = 0; i < 9; i += 1) {
      const f = i / 8;
      parts.push(blade(
        [0.09, 0.78 - f * 0.74],
        1.75 + f * 1.15,
        length * (1 - f * 0.25),
        width * 0.5,
        0.1,
        0.012 + row * 0.012,
      ));
    }
  });
  return merge(parts);
}

/* a wing bends against the air: the further out, the more it stays behind */
function wingMaterial(map, opacity) {
  const uniforms = { bend: { value: 0 }, twist: { value: 0 } };
  const material = new MeshStandardMaterial({
    map,
    color: 0xa2a2a2,
    roughness: 0.55,
    side: DoubleSide,
    transparent: true,
    opacity,
    alphaTest: 0.12 * opacity,
    depthWrite: opacity > 0.6,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float bend, twist;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float reach = max(position.y, 0.) / ${SPAN.toFixed(1)};
        transformed.z += bend * reach * reach + twist * position.x * reach;`);
  };
  material.customProgramCacheKey = () => 'wing';
  return Object.assign(material, { uniforms });
}

let shared;

/* both birds are made of the same pieces */
function pieces() {
  if (shared) return shared;
  const small = plume(64, 96, {
    fray: 0.32, shaft: 'rgb(255 255 255 / 25%)', dark: -0.1, point: 3,
  });
  const long = plume(96, 512, {
    fray: 0.05, shaft: '#2a2a2a', dark: 0.55, point: 4,
  });
  const { coat, throat } = plumage();
  shared = {
    small,
    long,
    coat,
    throat,
    body: build(grid(64, 36, (v, u) => skin(v, u * Math.PI * 2).toArray(), (v, u) => (
      tone(v, Math.cos(u * Math.PI * 2)) * 0.7
    ))),
    feather: build(grid(2, 2, (v, u) => [
      u - 0.5, v, -((u - 0.5) ** 2) * 0.55 - v * v * 0.1,
    ])),
    beak: tube([[1.05, 1.335, 0, 0.075], [1.2, 1.375, 0, 0.05], [1.5, 1.44, 0, 0.034],
      [1.9, 1.51, 0, 0.027], [TIP[0], TIP[1], 0, 0.006]], 30, 14),
    wing: wingShape(),
    tail: merge(Array.from({ length: 10 }, (_, i) => blade(
      [0, 0],
      (i - 4.5) * 0.105,
      1.12 - Math.abs(Math.abs(i - 4.5) - 3) * 0.05,
      0.23,
      (i - 4.5) * 0.02,
      (i % 2) * 0.006 + i * 0.003,
    ))),
    foot: tube([[0, 0, 0, 0.02], [0.05, -0.09, 0, 0.018], [0.13, -0.1, 0, 0.012]], 8, 6),
  };
  return shared;
}

export default function createBird() {
  const set = pieces();
  const bird = new Group();
  const add = (geometry, material, [x, y, z] = [0, 0, 0], parent = bird) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  add(set.body, new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  const lay = (list, options) => {
    const mesh = new InstancedMesh(set.feather, new MeshStandardMaterial({
      map: set.small, side: DoubleSide, alphaTest: 0.35, alphaToCoverage: true, ...options,
    }), list.length);
    const color = new Color();
    list.forEach(([matrix, shade], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setScalar(shade));
    });
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    bird.add(mesh);
  };
  lay(set.coat, { roughness: 0.6, metalness: 0.05 });
  // the throat shines like cut metal when it catches the light
  lay(set.throat.map(([matrix, shade]) => [matrix, 0.03 + shade * 1.6]), {
    roughness: 0.24, metalness: 0.9,
  });

  const dark = new MeshStandardMaterial({ color: 0x151515, roughness: 0.32 });
  add(set.beak, dark);
  const white = new MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.8 });
  const glossy = new MeshStandardMaterial({ color: 0x030303, roughness: 0.04 });
  const ball = new SphereGeometry(1, 24, 16);
  [-1, 1].forEach((side) => {
    add(ball, glossy, [0.9, 1.29, side * 0.215])
      .scale.set(0.07, 0.07, 0.05);
    // the light spot behind the eye
    add(ball, white, [0.795, 1.315, side * 0.243]).scale.set(0.036, 0.024, 0.016);
    add(set.foot, dark, [-0.16, -0.5, side * 0.12]);
  });

  // the tail is fanned and a little tilted, so it is seen from the side as well
  const tail = add(set.tail, new MeshStandardMaterial({
    map: set.long,
    color: 0x7a7a7a,
    roughness: 0.5,
    side: DoubleSide,
    alphaTest: 0.3,
    alphaToCoverage: true,
  }), [-0.86, -0.98, 0]);
  tail.rotation.set(0.75, 0.1, 4.05, 'ZXY');

  // each wing is shown a few times along its beat, the way a camera blurs it
  const wings = [-1, 1].flatMap((side) => [0.95, 0.4, 0.26, 0.17, 0.1].map((opacity, lag) => {
    const pivot = new Group();
    pivot.position.set(0.24, 0.62, side * 0.25);
    const material = wingMaterial(set.long, opacity);
    const wing = new Mesh(set.wing, material);
    wing.castShadow = !lag;
    pivot.add(wing);
    bird.add(pivot);
    return {
      pivot, side, lag, uniforms: material.uniforms,
    };
  }));

  const beat = (time) => {
    wings.forEach(({
      pivot, side, lag, uniforms,
    }) => {
      const swing = time * 52 - lag * 0.3;
      pivot.rotation.x = side * (0.85 + Math.sin(swing) * 0.95);
      pivot.rotation.y = side * Math.cos(swing) * 0.3;
      pivot.rotation.z = 0.12;
      uniforms.bend.value = -side * Math.cos(swing) * 0.5;
      uniforms.twist.value = side * Math.cos(swing) * 0.35;
    });
    // the tail steers slowly
    tail.rotation.z = 4.05 + Math.sin(time * 2.1) * 0.07;
    tail.scale.y = 1 + Math.sin(time * 1.3) * 0.14;
  };
  beat(0);
  return { bird, beat };
}
