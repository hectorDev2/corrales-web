"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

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

/** Ruido barato y suave para dar relieve a la piel del pollo. */
const noise = (x: number, y: number, z: number) =>
  Math.sin(x * 4.1 + z * 1.7) * Math.cos(y * 5.3 - x * 2.1) * 0.5 +
  Math.sin(z * 7.7 + y * 3.1) * 0.25 +
  Math.sin(x * 13.1 + y * 9.7 + z * 11.3) * 0.12;

// ─── Materiales compartidos ───────────────────────────────────────────────────
const M = {
  bone: new THREE.MeshStandardMaterial({ color: "#f5ecd8", roughness: 0.6 }),
  chicken: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.04 }),
  fryA: new THREE.MeshStandardMaterial({ color: "#f6c244", roughness: 0.55 }),
  fryB: new THREE.MeshStandardMaterial({ color: "#e9a323", roughness: 0.6 }),
  fryC: new THREE.MeshStandardMaterial({ color: "#cf8a17", roughness: 0.65 }),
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
  tomato: new THREE.MeshPhysicalMaterial({ color: "#d92b1f", roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 }),
  tomatoIn: new THREE.MeshStandardMaterial({ color: "#ff7a63", roughness: 0.4 }),
  cukeSkin: new THREE.MeshStandardMaterial({ color: "#2f7d32", roughness: 0.4 }),
  cukeIn: new THREE.MeshStandardMaterial({ color: "#c9e8a8", roughness: 0.4 }),
  cup: new THREE.MeshPhysicalMaterial({ color: "#e4002b", roughness: 0.3, clearcoat: 0.7 }),
  lid: new THREE.MeshStandardMaterial({ color: "#f1f2f4", roughness: 0.35 }),
  soda: new THREE.MeshStandardMaterial({ color: "#3b2218", roughness: 0.2 }),
  straw: new THREE.MeshStandardMaterial({ color: "#e4002b", roughness: 0.35 }),
};

const greens = ["#5fae43", "#74c24e", "#4b9a3a", "#8fd25f", "#3f8a2e"].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, side: THREE.DoubleSide }),
);

const FRY_GEO = new THREE.BoxGeometry(0.07, 1, 0.07);
const SPHERE = new THREE.SphereGeometry(1, 20, 14);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28);


// ─── Vapor ────────────────────────────────────────────────────────────────────
/** Volutas de vapor que suben y se desvanecen. Aparecen un instante después de caer la pieza. */
function Steam({ y = 0.35, puffs = 5, spread = 0.1 }: { y?: number; puffs?: number; spread?: number }) {
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  const born = useRef<number | null>(null);
  const mats = useMemo(
    () =>
      Array.from(
        { length: puffs },
        () => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }),
      ),
    [puffs],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (born.current === null) born.current = t;
    const fadeIn = Math.min(1, Math.max(0, (t - born.current - 1.1) / 0.8));
    refs.current.forEach((m, i) => {
      if (!m) return;
      const phase = (t * 0.28 + i / puffs) % 1;
      m.position.set(Math.sin(t * 0.9 + i * 2.1) * spread * phase, y + phase * 0.5, Math.cos(t * 0.7 + i) * spread * phase);
      m.scale.setScalar(0.05 + phase * 0.14);
      mats[i].opacity = Math.sin(Math.PI * phase) * 0.2 * fadeIn;
    });
  });

  return (
    <group>
      {mats.map((mat, i) => (
        <mesh key={i} ref={(el) => void (refs.current[i] = el)} geometry={SPHERE} material={mat} />
      ))}
    </group>
  );
}

// ─── Pollo ────────────────────────────────────────────────────────────────────
/** Lóbulo de piel crocante: esfera con relieve de dos octavas y color tostado por zonas. */
function useSkin(seed: number) {
  return useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 6);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const gold = new THREE.Color("#f0b24a");
    const amber = new THREE.Color("#c7701f");
    const burnt = new THREE.Color("#6e2f0a");
    const c = new THREE.Color();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n1 = noise(v.x + seed, v.y + seed * 0.3, v.z - seed);
      const n2 = noise(v.x * 3.3 + seed, v.y * 3.3, v.z * 3.3 - seed);
      v.multiplyScalar(1 + n1 * 0.09 + n2 * 0.05);
      pos.setXYZ(i, v.x, v.y, v.z);
      const t = Math.min(1, Math.max(0, 0.4 + n1 * 1.0 + (0.45 - v.y) * 0.3));
      c.copy(gold).lerp(amber, t);
      if (n2 > 0.2) c.lerp(burnt, Math.min(1, (n2 - 0.2) * 3)); // manchas tostadas
      const n3 = noise(v.x * 11 + seed, v.y * 11, v.z * 11 - seed);
      if (n3 > 0.3) c.lerp(burnt, 0.55); // especias
      else if (n3 < -0.32) c.lerp(gold, 0.5).multiplyScalar(1.12); // brillo de grasa
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [seed]);
}

const SKIN_MAT = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.42,
  clearcoat: 0.45, // brillo de grasa
  clearcoatRoughness: 0.5,
});

function Pollo({ seed }: { seed: number }) {
  const thigh = useSkin(seed);
  const drum = useSkin(seed + 11);
  return (
    <group scale={0.92}>
      {/* muslo */}
      <mesh geometry={thigh} material={SKIN_MAT} position={[-0.1, 0.17, 0]} rotation={[0, 0, 0.12]} scale={[0.27, 0.17, 0.2]} />
      {/* pierna (más delgada hacia el hueso) */}
      <mesh geometry={drum} material={SKIN_MAT} position={[0.13, 0.15, 0.01]} rotation={[0, 0, -0.18]} scale={[0.2, 0.115, 0.12]} />
      {/* hueso */}
      <group position={[0.3, 0.14, 0.01]} rotation={[0, 0, -0.1]}>
        <mesh geometry={CYL} material={M.bone} position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.032, 0.2, 0.032]} />
        <mesh geometry={SPHERE} material={M.bone} position={[0.19, 0.022, 0.032]} scale={0.045} />
        <mesh geometry={SPHERE} material={M.bone} position={[0.19, 0.022, -0.032]} scale={0.045} />
      </group>
      <Steam y={0.32} puffs={4} spread={0.08} />
    </group>
  );
}

// ─── Papas ────────────────────────────────────────────────────────────────────
/** Montón de papas tiradas sobre el plato (sin cartucho). */
function Papas({ seed }: { seed: number }) {
  const fries = useMemo(() => {
    const r = rng(seed * 97 + 3);
    return Array.from({ length: 34 }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.2;
      const len = 0.34 + r() * 0.2;
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: 0.045 + (1 - d / 0.2) * 0.13 + r() * 0.035,
        len,
        yaw: r() * Math.PI,
        lean: (r() - 0.5) * 0.7,
        roll: (r() - 0.5) * 0.5,
        mat: i % 5 === 0 ? M.fryC : i % 3 === 0 ? M.fryB : M.fryA,
      };
    });
  }, [seed]);

  return (
    <group>
      {fries.map((f, i) => (
        <group key={i} position={[f.x, f.y, f.z]} rotation={[0, f.yaw, f.lean]}>
          <mesh
            geometry={FRY_GEO}
            material={f.mat}
            rotation={[f.roll, 0, Math.PI / 2]}
            scale={[1, f.len, 1]}
          />
        </group>
      ))}
      <Steam y={0.3} puffs={6} spread={0.14} />
    </group>
  );
}

// ─── Ensalada ─────────────────────────────────────────────────────────────────
/** Altura del montículo a distancia d del centro. */
const dome = (d: number) => 0.03 + Math.max(0, 1 - d / 0.34) * 0.15;

function Ensalada({ seed }: { seed: number }) {
  const leaves = useMemo(() => {
    const r = rng(seed * 31 + 7);
    return Array.from({ length: 22 }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.3;
      return {
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: dome(d) + r() * 0.04,
        s: [0.09 + r() * 0.07, 0.022, 0.065 + r() * 0.045] as [number, number, number],
        rot: [(r() - 0.5) * 0.9, r() * Math.PI * 2, (r() - 0.5) * 0.9] as [number, number, number],
        mat: greens[i % greens.length],
      };
    });
  }, [seed]);

  const slices = [
    { d: 0.1, a: 0.6, mat: "t" },
    { d: 0.2, a: 2.7, mat: "t" },
    { d: 0.16, a: 4.3, mat: "t" },
    { d: 0.05, a: 3.5, mat: "c" },
    { d: 0.22, a: 5.6, mat: "c" },
  ] as const;

  return (
    <group>
      {leaves.map((l, i) => (
        <mesh key={i} geometry={SPHERE} material={l.mat} position={[l.x, l.y, l.z]} rotation={l.rot} scale={l.s} />
      ))}
      {slices.map((s, i) => {
        const x = Math.cos(s.a) * s.d;
        const z = Math.sin(s.a) * s.d;
        const tomato = s.mat === "t";
        return (
          <group key={i} position={[x, dome(s.d) + 0.045, z]} rotation={[0.25 * Math.sin(i), i, 0.2]}>
            <mesh geometry={CYL} material={tomato ? M.tomato : M.cukeSkin} scale={[tomato ? 0.062 : 0.052, 0.02, tomato ? 0.062 : 0.052]} />
            <mesh geometry={CYL} material={tomato ? M.tomatoIn : M.cukeIn} position={[0, 0.011, 0]} scale={[tomato ? 0.043 : 0.042, 0.012, tomato ? 0.043 : 0.042]} />
          </group>
        );
      })}
    </group>
  );
}

// ─── Gaseosa ──────────────────────────────────────────────────────────────────
function Bebida() {
  return (
    <group>
      <mesh material={M.cup} position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.17, 0.12, 0.54, 32]} />
      </mesh>
      <mesh material={M.lid} position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.1535, 0.1405, 0.16, 32, 1, true]} />
      </mesh>
      <mesh geometry={CYL} material={M.lid} position={[0, 0.555, 0]} scale={[0.185, 0.03, 0.185]} />
      <mesh geometry={CYL} material={M.soda} position={[0, 0.575, 0]} scale={[0.15, 0.005, 0.15]} />
      <mesh material={M.straw} position={[0.035, 0.74, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.014, 0.014, 0.36, 10]} />
      </mesh>
    </group>
  );
}

// ─── Cremas ───────────────────────────────────────────────────────────────────
function Crema({ color }: { color: string }) {
  return (
    <group>
      <mesh geometry={CYL} material={M.paperWhite} position={[0, 0.045, 0]} scale={[0.115, 0.09, 0.115]} />
      <mesh geometry={CYL} position={[0, 0.092, 0]} scale={[0.1, 0.012, 0.1]}>
        <meshStandardMaterial color={color} roughness={0.2} />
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
