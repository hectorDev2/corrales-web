"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { FoodKind, TrayItem } from "./catalog";

/** PRNG determinista (mulberry32): cada pieza luce igual entre renders. */
function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const perlin = new ImprovedNoise();
/** Ruido fractal (3 octavas) en el rango aproximado -1..1. */
const fbm = (x: number, y: number, z: number) =>
  perlin.noise(x, y, z) + perlin.noise(x * 2.1, y * 2.1, z * 2.1) * 0.5 + perlin.noise(x * 4.3, y * 4.3, z * 4.3) * 0.25;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Pinta cada vértice con el color que devuelve `paint`. */
function paintVertices(g: THREE.BufferGeometry, paint: (v: THREE.Vector3, c: THREE.Color) => void) {
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    paint(v.fromBufferAttribute(pos, i), c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

// ─── Materiales compartidos ───────────────────────────────────────────────────
const M = {
  bone: new THREE.MeshStandardMaterial({ color: "#f5ecd8", roughness: 0.6 }),
  paperRed: new THREE.MeshStandardMaterial({
    color: "#e4002b",
    roughness: 0.55,
    side: THREE.DoubleSide,
  }),
  paperWhite: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }),
  ceramic: new THREE.MeshPhysicalMaterial({
    color: "#fbfbf8",
    roughness: 0.18,
    clearcoat: 0.6,
    side: THREE.DoubleSide,
  }),
  cup: new THREE.MeshPhysicalMaterial({ color: "#e4002b", roughness: 0.3, clearcoat: 0.7 }),
  soda: new THREE.MeshStandardMaterial({ color: "#3b2218", roughness: 0.2 }),
  straw: new THREE.MeshStandardMaterial({ color: "#e4002b", roughness: 0.35 }),
  lid: new THREE.MeshPhysicalMaterial({ color: "#f4f6f8", roughness: 0.12, transparent: true, opacity: 0.55 }),
  onion: new THREE.MeshStandardMaterial({ color: "#8e3a7a", roughness: 0.35 }),
};

const LEAF_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
const SPHERE = new THREE.SphereGeometry(1, 20, 14);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28);

// ─── Pollo ────────────────────────────────────────────────────────────────────
type Profile = ReadonlyArray<readonly [number, number]>; // [radio, posición a lo largo]

const DRUM: Profile = [[0.001, -0.25], [0.11, -0.23], [0.172, -0.14], [0.17, -0.05], [0.12, 0.05], [0.07, 0.14], [0.048, 0.21], [0.001, 0.235]];
const THIGH: Profile = [[0.001, -0.23], [0.13, -0.2], [0.19, -0.09], [0.2, 0.03], [0.165, 0.13], [0.09, 0.19], [0.001, 0.21]];

/** Presa asada: perfil torneado, piel arrugada y dorado desigual. */
function useMeat(profile: Profile, seed: number) {
  const geo = useMemo(() => {
    const curve = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
    const points = curve.getPoints(90).map((p) => p.set(Math.max(0.001, p.x), p.y));
    const lathe = new THREE.LatheGeometry(points, 96);
    lathe.rotateZ(-Math.PI / 2); // el largo queda sobre X
    lathe.deleteAttribute("uv");
    lathe.deleteAttribute("normal");
    const g = mergeVertices(lathe); // cierra la costura del torneado
    lathe.dispose();

    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const lump = fbm(v.x * 7 + seed, v.y * 7, v.z * 7);
      const wrinkle = 1 - Math.abs(perlin.noise(v.x * 24, v.y * 24 + seed, v.z * 24));
      const k = 1 + lump * 0.11 + wrinkle * 0.06;
      pos.setXYZ(i, v.x, v.y * k * 0.8, v.z * k);
    }

    const golden = new THREE.Color("#d98a24");
    const mahogany = new THREE.Color("#8f3b0a");
    const char = new THREE.Color("#2e1003");
    paintVertices(g, (p, c) => {
      const roast = clamp01(0.5 + fbm(p.x * 8 - seed, p.y * 8, p.z * 8) * 0.9 + p.y * 1.6);
      c.copy(golden).lerp(mahogany, roast);
      const burnt = fbm(p.x * 17, p.y * 17 + seed, p.z * 17);
      if (burnt > 0.25) c.lerp(char, clamp01((burnt - 0.25) * 2.5));
      if (perlin.noise(p.x * 60, p.y * 60, p.z * 60 + seed) > 0.42) c.lerp(char, 0.6); // especias
    });
    g.computeVertexNormals();

    // UV cilíndricas para el poro de la piel; la costura queda abajo, fuera de la vista.
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv.set([pos.getX(i) * 4, (Math.atan2(pos.getZ(i), pos.getY(i)) / (Math.PI * 2)) * 2], i * 2);
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  }, [profile, seed]);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

/** Relieve de poros: puntos claros y oscuros repetibles. */
function poreTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  const r = rng(11);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)";
    g.beginPath();
    g.arc(r() * 256, r() * 256, 1 + r() * 4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 1/8 de pollo: pierna o entrepierna según el lugar en el plato. */
function Pollo({ seed }: { seed: number }) {
  const drumstick = seed % 2 === 0;
  const meat = useMeat(drumstick ? DRUM : THIGH, seed);
  const pores = useMemo(() => poreTexture(), []);
  useEffect(() => () => pores.dispose(), [pores]);
  const skin = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.34,
        clearcoat: 0.6, // brillo de grasa
        clearcoatRoughness: 0.2,
        bumpMap: pores,
        bumpScale: 2.5,
      }),
    [pores],
  );
  useEffect(() => () => skin.dispose(), [skin]);
  return (
    <group scale={1.65}>
      <mesh
        geometry={meat}
        material={skin}
        position={[drumstick ? -0.05 : 0, 0.13, 0]}
        scale={drumstick ? 1 : [1.25, 0.8, 0.85]} // la entrepierna es alargada y plana
      />
      {drumstick && (
        <group position={[0.23, 0.13, 0]}>
          <mesh geometry={CYL} material={M.bone} rotation={[0, 0, Math.PI / 2]} scale={[0.028, 0.11, 0.028]} />
          <mesh geometry={SPHERE} material={M.bone} position={[0.06, 0, 0.022]} scale={0.036} />
          <mesh geometry={SPHERE} material={M.bone} position={[0.06, 0, -0.022]} scale={0.036} />
        </group>
      )}
    </group>
  );
}

// ─── Papas ────────────────────────────────────────────────────────────────────
/** Piel de fritura: ampollas tostadas, miga clara y granos de sal. */
function fryTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff3cc";
  g.fillRect(0, 0, 256, 256);
  const r = rng(23);
  const dots = (n: number, min: number, max: number, color: string) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.arc(r() * 256, r() * 256, min + r() * (max - min), 0, Math.PI * 2);
      g.fill();
    }
  };
  dots(260, 4, 16, "rgba(255,250,225,0.45)"); // miga
  dots(150, 3, 13, "rgba(240,175,45,0.35)"); // dorado
  dots(60, 1.5, 5, "rgba(180,95,10,0.45)"); // ampollas tostadas
  dots(110, 1, 2.5, "rgba(255,255,255,0.95)"); // sal
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Bastones ligeramente curvos, de cantos suaves y puntas más doradas. */
function useFryShapes() {
  const shapes = useMemo(
    () =>
      [-1, -0.5, 0.2, 0.6, 1].map((bend, i) => {
        const g = new RoundedBoxGeometry(0.064, 0.4, 0.064, 6, 0.012);
        const pos = g.attributes.position;
        for (let j = 0; j < pos.count; j++) {
          const y = pos.getY(j);
          pos.setX(j, pos.getX(j) + bend * y * y * 0.9);
        }
        const flesh = new THREE.Color("#fff0a0");
        const crust = new THREE.Color("#ffcb3d");
        const tip = new THREE.Color("#e39a24");
        paintVertices(g, (p, c) => {
          c.copy(flesh).lerp(crust, clamp01(0.15 + fbm(p.x * 20 + i * 5, p.y * 9, p.z * 20)));
          c.lerp(tip, clamp01((Math.abs(p.y) - 0.14) * 14));
        });
        g.computeVertexNormals();
        return g;
      }),
    [],
  );
  useEffect(() => () => shapes.forEach((g) => g.dispose()), [shapes]);
  return shapes;
}

/** Montón de papas tiradas sobre el plato (sin cartucho). */
function Papas({ seed }: { seed: number }) {
  const shapes = useFryShapes();
  const material = useMemo(() => {
    const map = fryTexture();
    return new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      map,
      bumpMap: map,
      bumpScale: 1.5,
      roughness: 0.42,
      emissive: "#3a2400", // la papa deja pasar algo de luz
      clearcoat: 0.25, // aceite
      clearcoatRoughness: 0.35,
    });
  }, []);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  const fries = useMemo(() => {
    const r = rng(seed * 97 + 3);
    return Array.from({ length: 55 }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.24;
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: 0.03 + (1 - d / 0.24) * 0.19 * r() + r() * 0.025,
        len: 0.75 + r() * 0.45,
        yaw: r() * Math.PI,
        lean: (r() - 0.5) * 0.7,
        roll: r() * Math.PI,
        shape: i % 5,
      };
    });
  }, [seed]);

  return (
    <group scale={1.55}>
      {fries.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]} rotation={[0, f.yaw, f.lean]}>
          <mesh
            geometry={shapes[f.shape]}
            material={material}
            rotation={[f.roll, 0, Math.PI / 2]}
            scale={[1, f.len, 1]}
          />
        </group>
      ))}
    </group>
  );
}

// ─── Ensalada ─────────────────────────────────────────────────────────────────
/** Altura del montículo a distancia d del centro. */
const dome = (d: number) => 0.03 + Math.max(0, 1 - d / 0.34) * 0.15;

/** Hojas de lechuga: disco ahuecado con el borde rizado. */
function useLeafShapes() {
  const shapes = useMemo(
    () =>
      ["#5fae2f", "#7cc63c", "#3f8a22", "#9bd455"].map((edgeColor, i) => {
        const g = new THREE.RingGeometry(0.001, 1, 48, 10);
        const pos = g.attributes.position;
        for (let j = 0; j < pos.count; j++) {
          const x = pos.getX(j);
          const y = pos.getY(j);
          const d = Math.hypot(x, y);
          const ruffle = Math.sin(Math.atan2(y, x) * (7 + i)) * 0.16 * d * d;
          pos.setZ(j, d * d * 0.45 + ruffle + fbm(x * 3 + i, y * 3, 0) * 0.18);
        }
        const heart = new THREE.Color("#e4f2b0");
        const edge = new THREE.Color(edgeColor);
        paintVertices(g, (p, c) => {
          const vein = Math.abs(p.y) < 0.07 ? 0.35 : 0;
          c.copy(heart).lerp(edge, clamp01(Math.hypot(p.x, p.y) * 1.25 - vein));
        });
        g.rotateX(-Math.PI / 2);
        g.computeVertexNormals();
        return g;
      }),
    [],
  );
  useEffect(() => () => shapes.forEach((g) => g.dispose()), [shapes]);
  return shapes;
}

/** Cara cortada de una rodaja, con pulpa y semillas. */
function sliceTexture(skin: string, flesh: string, core: string, chambers: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const disc = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  disc(128, 128, 128, skin);
  disc(128, 128, 114, flesh);
  for (let i = 0; i < chambers; i++) {
    const a = (i / chambers) * Math.PI * 2;
    const x = 128 + Math.cos(a) * 60;
    const y = 128 + Math.sin(a) * 60;
    disc(x, y, 30, core);
    for (let k = -1; k <= 1; k++) disc(x + Math.cos(a + k * 1.4) * 14, y + Math.sin(a + k * 1.4) * 14, 6, "#f6e7a1");
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Materiales de cilindro: [piel, cara superior, cara inferior]. */
function useSliceMaterials() {
  const mats = useMemo(() => {
    const make = (skin: string, map: THREE.Texture) => {
      const face = new THREE.MeshStandardMaterial({ map, roughness: 0.25 });
      return [new THREE.MeshStandardMaterial({ color: skin, roughness: 0.3 }), face, face];
    };
    return {
      tomato: make("#c41f14", sliceTexture("#c41f14", "#e8402c", "#f58a5c", 5)),
      cucumber: make("#2c6b25", sliceTexture("#2c6b25", "#d6efb4", "#b9dd8a", 3)),
    };
  }, []);
  useEffect(
    () => () =>
      Object.values(mats).forEach(([side, face]) => {
        side.dispose();
        face.map?.dispose();
        face.dispose();
      }),
    [mats],
  );
  return mats;
}

function Ensalada({ seed }: { seed: number }) {
  const shapes = useLeafShapes();
  const slice = useSliceMaterials();
  const leaves = useMemo(() => {
    const r = rng(seed * 31 + 7);
    return Array.from({ length: 30 }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.27;
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: dome(d) - 0.035 + r() * 0.04,
        s: 0.1 + r() * 0.07,
        rot: [(r() - 0.5) * 0.8, r() * Math.PI * 2, (r() - 0.5) * 0.8] as [number, number, number],
        shape: i % 4,
      };
    });
  }, [seed]);

  const slices = [
    { d: 0.12, a: 0.6, kind: "tomato" },
    { d: 0.22, a: 2.4, kind: "tomato" },
    { d: 0.16, a: 4.3, kind: "tomato" },
    { d: 0.04, a: 3.5, kind: "cucumber" },
    { d: 0.23, a: 5.6, kind: "cucumber" },
    { d: 0.2, a: 1.4, kind: "cucumber" },
  ] as const;

  return (
    <group scale={1.4}>
      {leaves.map((l, i) => (
        <mesh key={i} geometry={shapes[l.shape]} material={LEAF_MAT} position={[l.x, l.y, l.z]} rotation={l.rot} scale={l.s} />
      ))}
      {slices.map((s, i) => (
        <mesh
          key={i}
          geometry={CYL}
          material={slice[s.kind]}
          position={[Math.cos(s.a) * s.d, dome(s.d) + 0.05, Math.sin(s.a) * s.d]}
          rotation={[0.3 * Math.sin(i), i, 0.25 * Math.cos(i)]}
          scale={[0.075, 0.022, 0.075]}
        />
      ))}
      {[0.9, 3, 5].map((a) => (
        <mesh
          key={a}
          material={M.onion}
          position={[Math.cos(a) * 0.09, 0.24, Math.sin(a) * 0.09]}
          rotation={[Math.PI / 2 + 0.3 * Math.sin(a), 0.2, a]}
        >
          <torusGeometry args={[0.065, 0.007, 8, 32, Math.PI * 1.5]} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Gaseosa ──────────────────────────────────────────────────────────────────
function Bebida() {
  const label = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 160;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 1024, 160);
    g.fillStyle = "#e4002b";
    g.font = "900 84px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("CORRALES", 256, 84);
    g.fillText("CORRALES", 768, 84);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => label.dispose(), [label]);

  return (
    <group scale={1.35}>
      <mesh material={M.cup} position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.17, 0.12, 0.54, 48]} />
      </mesh>
      <mesh position={[0, 0.27, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <cylinderGeometry args={[0.1538, 0.14, 0.17, 48, 1, true]} />
        <meshStandardMaterial map={label} roughness={0.4} />
      </mesh>
      <mesh material={M.paperWhite} position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.172, 0.012, 10, 48]} />
      </mesh>
      <mesh geometry={CYL} material={M.soda} position={[0, 0.535, 0]} scale={[0.165, 0.012, 0.165]} />
      <mesh material={M.lid} position={[0, 0.54, 0]} scale={[1, 0.4, 1]}>
        <sphereGeometry args={[0.172, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={M.straw} position={[0.035, 0.73, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.017, 0.017, 0.4, 12]} />
      </mesh>
    </group>
  );
}

// ─── Cremas ───────────────────────────────────────────────────────────────────
function Crema({ color }: { color: string }) {
  return (
    <group scale={1.15}>
      <mesh material={M.ceramic} position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.13, 0.095, 0.1, 36, 1, true]} />
      </mesh>
      <mesh material={M.ceramic} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.13, 0.009, 8, 40]} />
      </mesh>
      <mesh geometry={SPHERE} position={[0, 0.082, 0]} scale={[0.122, 0.022, 0.122]}>
        <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0.103, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.05, 0.011, 8, 32, Math.PI * 1.6]} />
        <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={0.6} />
      </mesh>
    </group>
  );
}

export function Food3D({ item, seed }: { item: TrayItem; seed: number }) {
  const render: Record<FoodKind, React.ReactNode> = {
    pollo: <Pollo seed={seed} />,
    papas: <Papas seed={seed} />,
    ensalada: <Ensalada seed={seed} />,
    bebida: <Bebida />,
    crema: <Crema color={item.color ?? "#fff"} />,
  };
  return <>{render[item.kind]}</>;
}
