import * as THREE from "three";
import { data } from "../data";
import { seasonOf, type Season } from "../tunnel/sky";

/**
 * 3D 年轮：12 个月是一圈扇形块，块的高度是那个月的消息量，颜色按季节；每个故事是块上的一盏小灯。
 * 左右拨动转盘，转到正前方的月份升起来、灯亮起；点任意一块直接转过去。四周飘当季的东西
 */

const SEASON_COLOR: Record<Season, number> = { spring: 0x6fbf52, summer: 0x25a9c2, autumn: 0xe0702a, winter: 0xb8cff2 };
const PARTICLE_COLOR: Record<Season, number> = { spring: 0xb6f08a, summer: 0xfff17a, autumn: 0xff9a3d, winter: 0xffffff };
const R0 = 3.2, R1 = 4.8, STEP = Math.PI / 6;

export interface Wheel3D {
  start(): void;
  stop(): void;
  resize(): void;
}

function label(text: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "700 72px -apple-system, 'PingFang SC', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fff";
  g.shadowColor = "rgba(0,0,0,.5)";
  g.shadowBlur = 12;
  g.fillText(text, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.1, 0.55, 1);
  return s;
}

/** 方位角：从 +z（朝着镜头）往 +x 量 */
const azimuth = (theta: number) => Math.atan2(Math.cos(theta), -Math.sin(theta));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createWheel(canvas: HTMLCanvasElement, startMonth: number, onMonth: (m: number) => void): Wheel3D {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a2433, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(5, 10, 7);
  scene.add(sun);

  const ring = new THREE.Group();
  scene.add(ring);
  const max = Math.max(1, ...data.months.map((m) => m[1]));
  const blocks: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshStandardMaterial>[] = [];
  const heights: number[] = [];
  for (let i = 0; i < 12; i++) {
    const a0 = i * STEP + 0.03, a1 = (i + 1) * STEP - 0.03;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, R1, a0, a1, false);
    shape.absarc(0, 0, R0, a1, a0, true);
    const msgs = data.months[i]?.[1] ?? 0;
    const h = 0.14 + 1.7 * (msgs / max);
    heights.push(h);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 18 });
    geo.rotateX(-Math.PI / 2);
    const color = SEASON_COLOR[seasonOf(i + 1)];
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05, emissive: color, emissiveIntensity: 0.06 }));
    mesh.userData.month = i + 1;
    ring.add(mesh);
    blocks.push(mesh);
    const theta = (i + 0.5) * STEP, lr = R1 + 0.85;
    const l = label(`${i + 1}月`);
    l.position.set(Math.cos(theta) * lr, 0.45, -Math.sin(theta) * lr);
    ring.add(l);
  }
  // 地面：一圈淡淡的光
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R1 + 1.6, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  ring.add(floor);

  // 故事灯：立在当月那块的顶上
  const lights: { g: THREE.Group; month: number; base: number }[] = [];
  const stem = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
  const bulb = new THREE.SphereGeometry(0.1, 12, 8);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xf3e6c4, roughness: 0.6 });
  data.stories.forEach((s, k) => {
    const m = Number(s.date.slice(5, 7)), d = Number(s.date.slice(8, 10));
    const theta = (m - 1 + (d - 0.5) / 31) * STEP;
    const r = R0 + 0.35 + ((k * 0.37) % 1) * (R1 - R0 - 0.7);
    const g = new THREE.Group();
    const st = new THREE.Mesh(stem, stemMat);
    st.position.y = 0.25;
    const b = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true }));
    b.position.y = 0.55;
    g.add(st, b);
    const base = heights[m - 1]! + 0.05;
    g.position.set(Math.cos(theta) * r, base, -Math.sin(theta) * r);
    g.scale.setScalar(0.5);
    ring.add(g);
    lights.push({ g, month: m, base });
  });

  // 四周飘的东西：一团点，按季节换颜色和走向
  const N = 280;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = Math.random() * 8;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pmat = new THREE.PointsMaterial({ size: 0.09, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  scene.add(new THREE.Points(pgeo, pmat));

  // 每个月转到正前方需要的角度
  const front = blocks.map((_, i) => -azimuth((i + 0.5) * STEP));
  let rot = front[startMonth - 1]!, vel = 0, target = rot, dragging = false, month = 0, season: Season = seasonOf(startMonth);
  const monthAt = (r: number) => {
    let best = 0, bd = Infinity;
    front.forEach((f, i) => {
      const d = Math.abs(wrap(r - f));
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best + 1;
  };
  const snapTo = (m: number) => {
    const f = front[m - 1]!;
    target = rot + wrap(f - rot);
    vel = 0;
  };

  // ---- 输入：左右拨、点一块、滚轮、方向键 ----
  let lastX = 0, downX = 0, downY = 0, lastT = 0;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = downX = e.clientX;
    downY = e.clientY;
    lastT = performance.now();
    vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX;
    lastX = e.clientX;
    rot += dx * 0.0075;
    vel = (dx * 0.0075) / Math.max(1, now - lastT) * 16;
    lastT = now;
  });
  const ray = new THREE.Raycaster();
  const release = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObjects(blocks)[0];
      if (hit) snapTo(hit.object.userData.month as number);
      return;
    }
    if (performance.now() - lastT > 80) vel = 0;
    target = NaN; // 先让惯性转完，再吸附
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  let wheelTimer = 0;
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    rot += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.004;
    target = NaN;
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => snapTo(monthAt(rot)), 140);
  }, { passive: false });
  canvas.tabIndex = 0;
  canvas.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const m = monthAt(rot);
    snapTo(((m - 1 + (e.key === "ArrowRight" ? 1 : 11)) % 12) + 1);
  });

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 竖屏时镜头离近一点、视角大一点，正前方那几个月占满画面
    camera.fov = camera.aspect < 0.9 ? 58 : 44;
    camera.position.set(0, 5.6, 11.8);
    camera.lookAt(0, 0.2, 1.4);
    camera.updateProjectionMatrix();
  };

  let raf = 0, prev = 0;
  const tick = (now: number) => {
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    if (!dragging) {
      if (Number.isNaN(target)) {
        rot += vel * dt * 60;
        vel *= Math.pow(0.004, dt);
        if (Math.abs(vel) < 0.002) snapTo(monthAt(rot));
      } else {
        rot += (target - rot) * (1 - Math.pow(0.0005, dt));
      }
    }
    ring.rotation.y = rot;
    const m = monthAt(rot);
    if (m !== month) {
      month = m;
      season = seasonOf(m);
      pmat.color.setHex(PARTICLE_COLOR[season]);
      onMonth(m);
    }
    // 正前方那个月升起来、亮一点；它的灯放大
    blocks.forEach((b, i) => {
      const on = i + 1 === month;
      b.position.y += ((on ? 0.28 : 0) - b.position.y) * Math.min(1, dt * 8);
      b.material.emissiveIntensity += ((on ? 0.32 : 0.05) - b.material.emissiveIntensity) * Math.min(1, dt * 6);
    });
    for (const l of lights) {
      const on = l.month === month;
      const s = l.g.scale.x + ((on ? 1 : 0.45) - l.g.scale.x) * Math.min(1, dt * 7);
      l.g.scale.setScalar(s);
      l.g.position.y = l.base + blocks[l.month - 1]!.position.y;
    }
    const p = pgeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const up = season === "summer";
      let y = p.getY(i) + (up ? 0.25 : -(season === "winter" ? 0.45 : 0.6)) * dt;
      if (y < 0) y = 8;
      if (y > 8) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(now / 900 + i) * 0.004);
    }
    p.needsUpdate = true;
    pmat.opacity = season === "summer" ? 0.55 + 0.35 * Math.sin(now / 300) : 0.85;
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
