import * as THREE from "three";

/**
 * 3D 自驾：一片低多边形的小地形（荔波一簇喀斯特尖峰、龙脊一层层梯田），车沿路线开，镜头跟在车后。
 * 往上滑就是往前开；出发是深夜，开着大灯，越往后天越亮，到家是白天。走过的路会亮起来
 */

export interface Stop {
  name: string;
  /** 平面图上的坐标（0–380 × 0–520），换算成地形上的位置 */
  x: number;
  y: number;
  note: string;
  /** 这一站周围的地貌 */
  land?: "karst" | "terrace";
}

export interface Trip3D {
  start(): void;
  stop(): void;
  resize(): void;
}

const SIZE = 44, SEG = 150;
const world = (s: Stop) => new THREE.Vector2((s.x - 190) / 15, (s.y - 280) / 15);

/** 一个固定种子的随机数，地形每次都长一样 */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createTrip(canvas: HTMLCanvasElement, stops: Stop[], onStop: (i: number) => void, onDone: () => void): Trip3D {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  const night = new THREE.Color(0x0b1430), dawn = new THREE.Color(0xf29a72), day = new THREE.Color(0x9fd4f5);
  scene.background = night.clone();
  scene.fog = new THREE.Fog(night.clone(), 14, 46);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x2a3a22, 0.3);
  const sun = new THREE.DirectionalLight(0xffffff, 0.25);
  sun.position.set(-10, 14, 6);
  scene.add(hemi, sun);

  // ---- 地形 ----
  const rnd = seeded(7);
  const pts2 = stops.map(world);
  const karst = stops.map((s, i) => ({ s, p: pts2[i]! })).filter((x) => x.s.land === "karst").flatMap(({ p }) =>
    Array.from({ length: 26 }, () => ({ x: p.x + (rnd() - 0.5) * 9, z: p.y + (rnd() - 0.5) * 9, h: 1.6 + rnd() * 2.6, r: 0.35 + rnd() * 0.5 })),
  );
  const terraces = stops.map((s, i) => ({ s, p: pts2[i]! })).filter((x) => x.s.land === "terrace").map(({ p }) => p);
  const base = (x: number, z: number) => 0.45 * Math.sin(x * 0.33) + 0.4 * Math.cos(z * 0.29) + 0.22 * Math.sin((x + z) * 0.71);
  const route = new THREE.CatmullRomCurve3(pts2.map((p) => new THREE.Vector3(p.x, base(p.x, p.y) + 0.04, p.y)), false, "catmullrom", 0.3);
  const samples = route.getSpacedPoints(500);
  const ground = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  ground.rotateX(-Math.PI / 2);
  const gp = ground.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(gp.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    let h = base(x, z), kind = 0;
    for (const k of karst) {
      const d2 = (x - k.x) ** 2 + (z - k.z) ** 2;
      h += k.h * Math.exp(-d2 / (k.r * k.r));
      if (d2 < 1.4) kind = 1;
    }
    for (const t of terraces) {
      const d = Math.hypot(x - t.x, z - t.y);
      if (d < 5.5) {
        const hill = 3.2 * Math.exp(-(d * d) / 9);
        h += Math.floor(hill * 5) / 5; // 一阶一阶的梯田
        if (hill > 0.25) kind = 2;
      }
    }
    // 路两边压平，路面比地面略高
    let dr = Infinity, ry = 0;
    for (const s of samples) {
      const d = (x - s.x) ** 2 + (z - s.z) ** 2;
      if (d < dr) {
        dr = d;
        ry = s.y - 0.06;
      }
    }
    const k = smooth(0.6, 1.6, Math.sqrt(dr));
    h = ry + (h - ry) * k;
    gp.setY(i, h);
    if (kind === 1 && k > 0.5) c.setHSL(0.28, 0.25, 0.32 + h * 0.04);
    else if (kind === 2 && k > 0.5) c.setHSL(0.24 + (Math.floor(h * 5) % 2) * 0.03, 0.55, 0.42);
    else if (h < -0.35) c.setHSL(0.55, 0.45, 0.35); // 低处的水田
    else c.setHSL(0.3, 0.42, 0.3 + h * 0.05);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  ground.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  scene.add(new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })));

  // ---- 路：整条暗的，走过的那段亮起来 ----
  const tube = new THREE.TubeGeometry(route, 500, 0.07, 6, false);
  scene.add(new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.8 })));
  const lit = new THREE.Mesh(new THREE.TubeGeometry(route, 500, 0.08, 6, false), new THREE.MeshBasicMaterial({ color: 0xffd36e }));
  scene.add(lit);
  const litCount = lit.geometry.index!.count;

  // ---- 车 ----
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.17, 0.86), new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.4 }));
  body.position.y = 0.17;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.42), new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.2, metalness: 0.3 }));
  cabin.position.set(0, 0.32, -0.04);
  car.add(body, cabin);
  const wheel = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12);
  wheel.rotateZ(Math.PI / 2);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111111 });
  for (const [wx, wz] of [[-0.23, 0.28], [0.23, 0.28], [-0.23, -0.28], [0.23, -0.28]] as const) {
    const w = new THREE.Mesh(wheel, tyre);
    w.position.set(wx, 0.09, wz);
    car.add(w);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4c8 });
  for (const lx of [-0.15, 0.15]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), lampMat);
    l.position.set(lx, 0.19, 0.44);
    car.add(l);
  }
  const beam = new THREE.SpotLight(0xfff1c4, 6, 9, 0.5, 0.6, 1.2);
  beam.position.set(0, 0.3, 0.4);
  beam.target.position.set(0, 0, 4);
  car.add(beam, beam.target);
  scene.add(car);

  // ---- 站点：一根杆子一个灯，到过的变亮 ----
  const stopT = pts2.map((p) => {
    let best = 0, bd = Infinity;
    samples.forEach((s, i) => {
      const d = (s.x - p.x) ** 2 + (s.z - p.y) ** 2;
      if (d < bd) {
        bd = d;
        best = i / (samples.length - 1);
      }
    });
    return best;
  });
  const pins = pts2.map((p, i) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
    pole.position.y = 0.6;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: 0x6b7280 }));
    ball.position.y = 1.25;
    g.add(pole, ball);
    const lc = document.createElement("canvas");
    lc.width = 256;
    lc.height = 96;
    const lg = lc.getContext("2d")!;
    lg.font = "700 56px -apple-system, 'PingFang SC', sans-serif";
    lg.textAlign = "center";
    lg.fillStyle = "#fff";
    lg.shadowColor = "rgba(0,0,0,.6)";
    lg.shadowBlur = 10;
    lg.fillText(stops[i]!.name, 128, 64);
    const tex = new THREE.CanvasTexture(lc);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    sp.scale.set(1.05, 0.4, 1);
    sp.position.y = 1.8;
    g.add(sp);
    const s = samples[Math.round(stopT[i]! * (samples.length - 1))]!;
    g.position.set(p.x + 0.45, s.y, p.y);
    scene.add(g);
    return ball;
  });

  // ---- 往前开：上滑 / 拖动 / 方向键，松手有一点惯性 ----
  let p = 0, vel = 0, dragging = false, ly = 0, lt = 0, reached = -1, finished = false;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    ly = e.clientY;
    lt = performance.now();
    vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now(), d = (ly - e.clientY) * 0.0011;
    ly = e.clientY;
    p = Math.max(0, Math.min(1, p + d));
    vel = (d / Math.max(1, now - lt)) * 16;
    lt = now;
  });
  const up = () => {
    dragging = false;
    if (performance.now() - lt > 80) vel = 0;
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    p = Math.max(0, Math.min(1, p + e.deltaY * 0.0006));
  }, { passive: false });
  canvas.tabIndex = 0;
  canvas.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowRight"].includes(e.key)) p = Math.min(1, p + 0.03);
    if (["ArrowDown", "ArrowLeft"].includes(e.key)) p = Math.max(0, p - 0.03);
  });

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const camPos = new THREE.Vector3(0, 26, 20), camLook = new THREE.Vector3();
  const overviewPos = new THREE.Vector3(0, 26, 20), overviewLook = new THREE.Vector3(0, 0, 0);
  const tmpPos = new THREE.Vector3(), tmpLook = new THREE.Vector3(), sky = new THREE.Color();
  let raf = 0, prev = 0;
  const tick = (now: number) => {
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    if (!dragging && Math.abs(vel) > 0.00005) {
      p = Math.max(0, Math.min(1, p + vel));
      vel *= Math.pow(0.04, dt);
    }
    const u = Math.min(0.9999, p);
    const at = route.getPointAt(u), tan = route.getTangentAt(u);
    car.position.copy(at);
    car.lookAt(at.clone().add(tan));
    lit.geometry.setDrawRange(0, Math.floor((litCount * p) / 3) * 3);

    while (reached < stopT.length - 1 && p >= stopT[reached + 1]! - 0.004) {
      reached++;
      (pins[reached]!.material as THREE.MeshBasicMaterial).color.setHex(0xffd36e);
      onStop(reached);
    }
    if (!finished && p >= 0.995) {
      finished = true;
      onDone();
    }

    // 镜头：开头和终点俯瞰整条路，路上跟在车后
    const chase = smooth(0, 0.035, p) * (1 - smooth(0.975, 1, p));
    tmpPos.copy(at).addScaledVector(tan, -3.4).add(new THREE.Vector3(0, 2.1, 0));
    tmpLook.copy(at).addScaledVector(tan, 2.5);
    tmpPos.lerp(overviewPos, 1 - chase);
    tmpLook.lerp(overviewLook, 1 - chase);
    const k = 1 - Math.pow(0.02, dt);
    camPos.lerp(tmpPos, k);
    camLook.lerp(tmpLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    // 俯瞰时雾推远一点，不然整片地形发白
    const fog = scene.fog as THREE.Fog;
    fog.near = 14 + (1 - chase) * 22;
    fog.far = 46 + (1 - chase) * 45;

    // 天色：深夜 → 黎明 → 白天
    if (p < 0.5) sky.copy(night).lerp(dawn, smooth(0.2, 0.5, p));
    else sky.copy(dawn).lerp(day, smooth(0.5, 0.8, p));
    (scene.background as THREE.Color).copy(sky);
    scene.fog!.color.copy(sky);
    const light = smooth(0.15, 0.75, p);
    hemi.intensity = 0.3 + light * 1.0;
    sun.intensity = 0.25 + light * 1.7;
    sun.color.setHSL(0.08 + light * 0.05, 0.6 - light * 0.4, 0.75);
    beam.intensity = 6 * (1 - light);
    lampMat.color.setHex(light > 0.6 ? 0xd8d2bd : 0xfff4c8);

    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };

  return {
    start() {
      resize();
      if (!raf) raf = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
    },
    resize,
  };
}
