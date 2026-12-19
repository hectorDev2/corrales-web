"use client";

import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ElementRef, type RefObject } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

import { PLATES, getTrayItem, type Plate } from "./catalog";
import { Food3D } from "./foods3d";

export interface PlacedPiece {
  uid: number;
  itemId: string;
  slot: number;
  leaving: boolean;
}

const TRAY_W = 4.1;
const TRAY_D = 2.7;
const FLOOR_Y = 0.1; // cara superior del fondo de la bandeja
const DROP_HEIGHT = 2.8;
const DROP_SECS = 0.9;
const LEAVE_SECS = 0.28;
/** Instante (s) en que la pieza toca por primera vez la bandeja. */
const FIRST_IMPACT = DROP_SECS * (1 / 2.75);

/** Variación mínima por slot para que no se vea "en regla". */
const jitter = (slot: number) => ((((slot + 3) * 37) % 11) - 5) * 0.02;

function easeOutBounce(t: number) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

function roundedRect(shape: THREE.Shape | THREE.Path, w: number, d: number, r: number) {
  const x = -w / 2;
  const y = -d / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
}

// ─── Bandeja ──────────────────────────────────────────────────────────────────
function TrayBody() {
  const { floor, rim } = useMemo(() => {
    const outer = new THREE.Shape();
    roundedRect(outer, TRAY_W, TRAY_D, 0.32);

    const floorGeo = new THREE.ExtrudeGeometry(outer, {
      depth: FLOOR_Y - 0.04,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 4,
      curveSegments: 16,
    });
    floorGeo.rotateX(-Math.PI / 2);

    const wall = new THREE.Shape();
    roundedRect(wall, TRAY_W, TRAY_D, 0.32);
    const hole = new THREE.Path();
    roundedRect(hole, TRAY_W - 0.26, TRAY_D - 0.26, 0.22);
    wall.holes.push(hole);
    const rimGeo = new THREE.ExtrudeGeometry(wall, {
      depth: 0.2,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 3,
      curveSegments: 16,
    });
    rimGeo.rotateX(-Math.PI / 2);
    return { floor: floorGeo, rim: rimGeo };
  }, []);

  const liner = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d")!;
    g.fillStyle = "#c99f6d";
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "rgba(110,70,35,0.22)";
    g.lineWidth = 2;
    for (let i = -512; i < 1024; i += 22) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 512, 512);
      g.stroke();
    }
    g.fillStyle = "rgba(150,20,30,0.14)";
    for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) g.fillRect(x, y, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.4, 2.2);
    tex.anisotropy = 8;
    return tex;
  }, []);

  useEffect(() => () => liner.dispose(), [liner]);

  return (
    <group>
      <mesh geometry={floor} receiveShadow castShadow>
        <meshPhysicalMaterial color="#d10027" roughness={0.38} clearcoat={0.5} clearcoatRoughness={0.3} />
      </mesh>
      <mesh geometry={rim} position={[0, FLOOR_Y - 0.04, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#e4002b" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y + 0.003, 0]} receiveShadow>
        <planeGeometry args={[TRAY_W - 0.3, TRAY_D - 0.3]} />
        <meshStandardMaterial map={liner} roughness={0.9} />
      </mesh>
    </group>
  );
}

// ─── Mesa de madera ───────────────────────────────────────────────────────────
function WoodTable() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d")!;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const plank = 170;
    for (let y = 0, i = 0; y < 1024; y += plank, i++) {
      const l = 34 + rand() * 8;
      g.fillStyle = `hsl(27 38% ${l}%)`;
      g.fillRect(0, y, 1024, plank);
      for (let k = 0; k < 70; k++) {
        g.strokeStyle = `hsla(25 40% ${18 + rand() * 14}% / ${0.12 + rand() * 0.18})`;
        g.lineWidth = 1 + rand() * 2;
        const gy = y + rand() * plank;
        g.beginPath();
        g.moveTo(0, gy);
        g.bezierCurveTo(300, gy + (rand() - 0.5) * 14, 700, gy + (rand() - 0.5) * 14, 1024, gy + (rand() - 0.5) * 8);
        g.stroke();
      }
      g.fillStyle = "rgba(20,10,4,0.55)";
      g.fillRect(0, y, 1024, 3); // junta entre tablones
      g.fillRect(((i * 397) % 900) + 40, y, 3, plank);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial map={tex} roughness={0.62} />
    </mesh>
  );
}

// ─── Platos ───────────────────────────────────────────────────────────────────
const PLATE_MAT = new THREE.MeshPhysicalMaterial({
  color: "#fbfbf8",
  roughness: 0.2,
  clearcoat: 0.7,
  clearcoatRoughness: 0.2,
  side: THREE.DoubleSide,
});

function PlateMesh({ plate }: { plate: Plate }) {
  const geo = useMemo(() => {
    const r = plate.radius;
    const pts = [
      [0.001, 0],
      [r * 0.6, 0],
      [r * 0.78, 0.012],
      [r * 0.94, 0.04],
      [r, 0.058],
      [r * 0.985, 0.062],
      [r * 0.9, 0.044],
      [r * 0.7, 0.024],
      [r * 0.6, 0.02],
      [0.001, 0.02],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 64);
  }, [plate.radius]);
  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh
      geometry={geo}
      material={PLATE_MAT}
      position={[plate.x, FLOOR_Y + 0.003, plate.z]}
      castShadow
      receiveShadow
    />
  );
}

// ─── Pieza animada ────────────────────────────────────────────────────────────
function Piece({ piece }: { piece: PlacedPiece }) {
  const item = getTrayItem(piece.itemId)!;
  const slot = item.slots[piece.slot];
  const ref = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const leaveStart = useRef<number | null>(null);
  const reduced = useRef(false);

  const baseY = FLOOR_Y + 0.003 + slot.lift;
  const yaw = slot.rot + jitter(piece.slot);
  const seed = piece.slot * 13 + item.id.length * 7 + 1;

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Todas las mallas proyectan y reciben sombra
    ref.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, []);

  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const now = state.clock.elapsedTime;
    if (start.current === null) start.current = now;

    if (piece.leaving) {
      if (leaveStart.current === null) leaveStart.current = now;
      const k = Math.min((now - leaveStart.current) / LEAVE_SECS, 1);
      g.position.y = baseY + k * 0.7;
      g.scale.setScalar(Math.max(0.001, 1 - k * 0.9));
      g.rotation.y = yaw + k * 1.2;
      return;
    }

    const t = reduced.current ? 1 : Math.min((now - start.current) / DROP_SECS, 1);
    const inv = 1 - t;
    g.position.y = baseY + (1 - easeOutBounce(t)) * DROP_HEIGHT;
    g.rotation.y = yaw + inv * inv * -3.2;
    g.rotation.x = inv * inv * 0.9;
    g.rotation.z = inv * inv * -0.5;
    // squash & stretch en el primer impacto
    const since = (now - start.current) - FIRST_IMPACT;
    const squash = since > 0 && since < 0.25 ? Math.sin((since / 0.25) * Math.PI) * 0.07 : 0;
    g.scale.set(1 + squash, 1 - squash, 1 + squash);
  });

  return (
    <group position={[slot.x, 0, slot.z]}>
      <group ref={ref} position={[0, baseY + DROP_HEIGHT, 0]}>
        <Food3D item={item} seed={seed} />
      </group>
    </group>
  );
}

// ─── Oclusión ambiental ───────────────────────────────────────────────────────
/** Oscurece huecos y contactos: es lo que "asienta" la comida sobre el plato. */
function AmbientOcclusion() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const fx = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, target);
    const ao = new GTAOPass(scene, camera);
    ao.updateGtaoMaterial({ radius: 0.22, thickness: 0.5, scale: 1.4 });
    const passes = [new RenderPass(scene, camera), ao, new OutputPass()];
    passes.forEach((p) => composer.addPass(p));
    return { composer, passes };
  }, [gl, scene, camera]);

  useEffect(() => {
    fx.composer.setPixelRatio(dpr);
    fx.composer.setSize(width, height);
  }, [fx, width, height, dpr]);

  useEffect(
    () => () => {
      fx.passes.forEach((p) => p.dispose());
      fx.composer.dispose();
    },
    [fx],
  );

  // Prioridad 1: este render reemplaza al automático de r3f.
  useFrame(() => fx.composer.render(), 1);
  return null;
}

// ─── Escena ───────────────────────────────────────────────────────────────────
function Scene({ placed, dropAt }: { placed: PlacedPiece[]; dropAt: RefObject<number> }) {
  const tray = useRef<THREE.Group>(null);
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resume.current) clearTimeout(resume.current);
    },
    [],
  );

  // La bandeja "recibe" el golpe cuando cae una pieza.
  useFrame(() => {
    const g = tray.current;
    if (!g) return;
    const dt = (performance.now() - dropAt.current) / 1000 - FIRST_IMPACT;
    g.position.y = dt > 0 && dt < 1.2 ? -0.05 * Math.exp(-6 * dt) * Math.sin(dt * 24) : 0;
  });

  return (
    <>
      <hemisphereLight args={["#fff0dc", "#7a5232", 0.35]} />
      <directionalLight
        position={[3, 6.5, 3.5]}
        intensity={1.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={1.1} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[9, 9, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[-5, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 4, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[5, 1.5, -2]} rotation-y={-Math.PI / 2} scale={[5, 4, 1]} />
      </Environment>

      <color attach="background" args={["#b98a5c"]} />
      <fog attach="fog" args={["#b98a5c", 11, 24]} />
      <WoodTable />
      <AmbientOcclusion />

      <group ref={tray}>
        <TrayBody />
        {PLATES.map((pl, i) => (
          <PlateMesh key={i} plate={pl} />
        ))}
        {placed.map((p) => (
          <Piece key={p.uid} piece={p} />
        ))}
      </group>

      <OrbitControls
        ref={controls}
        autoRotate
        autoRotateSpeed={0.7}
        onStart={() => {
          if (resume.current) clearTimeout(resume.current);
          if (controls.current) controls.current.autoRotate = false;
        }}
        onEnd={() => {
          resume.current = setTimeout(() => {
            if (controls.current) controls.current.autoRotate = true;
          }, 4000);
        }}
        target={[0, 0.2, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={3.6}
        maxDistance={9}
        minPolarAngle={0.2}
        maxPolarAngle={1.45}
      />
    </>
  );
}

export default function Tray3D({
  placed,
  dropAt,
}: {
  placed: PlacedPiece[];
  dropAt: RefObject<number>;
}) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1.5, 2]}
      camera={{ position: [0, 4.4, 4.9], fov: 36 }}
      gl={{ antialias: true }}
      style={{ touchAction: "none" }}
    >
      <Scene placed={placed} dropAt={dropAt} />
    </Canvas>
  );
}
