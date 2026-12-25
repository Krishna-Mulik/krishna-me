// The product photographs on the demo page: stoneware turned on a lathe, lit and shot by three.js.
import {
  Scene, PerspectiveCamera, Mesh, LatheGeometry, SphereGeometry, PlaneGeometry, CylinderGeometry,
  MeshStandardMaterial, DirectionalLight, HemisphereLight, SplineCurve, Vector2, Color,
  CanvasTexture, DoubleSide,
} from './vendor/three.min.js';

// each profile runs from the foot up the outside, over the lip and a little way back in
const PROFILES = {
  bottle: [[0, 0], [0.42, 0], [0.62, 0.3], [0.66, 0.75], [0.42, 1.2], [0.15, 1.5], [0.13, 1.95],
    [0.21, 2.1], [0.16, 2.08], [0.09, 1.9]],
  jar: [[0, 0], [0.4, 0], [0.74, 0.35], [0.86, 0.85], [0.68, 1.3], [0.46, 1.44], [0.5, 1.56],
    [0.42, 1.53], [0.38, 1.35]],
  bowl: [[0, 0], [0.3, 0], [0.34, 0.1], [0.72, 0.26], [0.98, 0.62], [1.02, 0.7], [0.96, 0.68],
    [0.66, 0.34], [0, 0.2]],
  cup: [[0, 0], [0.3, 0], [0.42, 0.1], [0.46, 0.45], [0.44, 0.82], [0.4, 0.82],
    [0.4, 0.4], [0, 0.12]],
};

function speckle() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1100; i += 1) {
    const a = (i * 0.7548776662) % 1;
    const b = (i * 0.5698402910) % 1;
    ctx.fillStyle = `rgb(60 60 60 / ${20 + ((i * 37) % 50)}%)`;
    ctx.beginPath();
    ctx.arc(a * 512, b * 256, 0.4 + ((i * 13) % 10) / 9, 0, 7);
    ctx.fill();
  }
  return new CanvasTexture(canvas);
}

/** @returns {Promise<Object<string, HTMLCanvasElement>>} photographs by name */
export default async function takePhotos(renderer) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 0.1, 40);
  const key = new DirectionalLight(0xffffff, 3.1);
  key.position.set(-4, 4.6, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 7;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, {
    left: -5, right: 5, top: 5, bottom: -4,
  });
  scene.add(key, new HemisphereLight(0xffffff, 0x777777, 1));

  const wall = new MeshStandardMaterial({ roughness: 1 });
  const floor = new Mesh(new PlaneGeometry(40, 40), wall);
  floor.rotation.x = -Math.PI / 2;
  const back = new Mesh(new PlaneGeometry(40, 20), wall);
  back.position.z = -2.4;
  [floor, back].forEach((plane) => { plane.receiveShadow = true; });
  scene.add(floor, back);

  const map = speckle();
  let props = [];
  const add = (geometry, color, [x, y, z], scale = 1, plain = false) => {
    const mesh = new Mesh(geometry, new MeshStandardMaterial({
      color, map: plain ? null : map, roughness: plain ? 0.95 : 0.5, side: DoubleSide,
    }));
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    props.push(mesh);
  };
  const pot = (name, color, at, scale) => {
    const curve = new SplineCurve(PROFILES[name].map(([x, y]) => new Vector2(x, y)));
    const line = curve.getPoints(90).map((p) => new Vector2(Math.max(p.x, 0), p.y));
    add(new LatheGeometry(line, 96), color, at, scale);
  };
  const block = (radius, height, at, tone) => add(
    new CylinderGeometry(radius, radius, height, 96),
    tone,
    [at[0], at[1] + height / 2, at[2]],
    1,
    true,
  );

  const shots = {
    still: [1500, 860, 0xd9d9d6, [0, 1.5, 11.5], [0, 1.3, 0], () => {
      block(1.25, 0.42, [2.5, 0, -0.5], 0xe8e8e6);
      pot('bottle', 0xf4f4f1, [2.35, 0.42, -0.5], 1.05);
      pot('jar', 0x2b2b2b, [0.85, 0, 0.1], 1);
      pot('cup', 0xb9b9b6, [2.05, 0, 1.15], 0.72);
      add(new SphereGeometry(0.2, 48, 32), 0xf4f4f1, [3.35, 0.2, 1.05], 1, true);
    }],
    bottle: [560, 560, 0xc9c9c6, [0, 1.5, 8], [0, 1.08, 0], () => pot('bottle', 0xf4f4f1, [0, 0, 0], 1)],
    jar: [560, 560, 0xe6e6e3, [0, 1.5, 7.2], [0, 0.8, 0], () => pot('jar', 0x262626, [0, 0, 0], 1)],
    cup: [560, 560, 0x8e8e8c, [0, 1.6, 6], [0, 0.6, 0], () => {
      pot('cup', 0xf4f4f1, [-0.42, 0, 0], 1);
      pot('cup', 0x3a3a3a, [0.55, 0, -0.35], 1);
    }],
    bowl: [900, 660, 0x3b3b3b, [0, 3.2, 6.6], [0, 0.36, 0], () => {
      pot('bowl', 0xf4f4f1, [-0.15, 0, 0], 1.15);
      pot('cup', 0x9a9a98, [1.45, 0, -0.75], 0.8);
    }],
  };

  const photos = {};
  renderer.setPixelRatio(1);
  // one photograph per task
  await Object.entries(shots).reduce(async (before, [name, [w, h, tone, from, to, set]]) => {
    await before;
    await new Promise((resolve) => { setTimeout(resolve); });
    set();
    await renderer.compileAsync(scene, camera);
    wall.color = new Color(tone);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.position.set(...from);
    camera.lookAt(...to);
    renderer.render(scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    photos[name] = canvas;
    props.forEach((mesh) => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    props = [];
  }, null);
  floor.geometry.dispose();
  back.geometry.dispose();
  wall.dispose();
  map.dispose();
  key.dispose();
  return photos;
}
