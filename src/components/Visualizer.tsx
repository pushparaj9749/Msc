import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { activeLevels, activeSpectrum } from '../lib/audio';
import { BeatTracker, type BeatFrame } from '../lib/beat';

export const SCENES = [
  { id: 'orb', name: 'Energy Orb' },
  { id: 'tunnel', name: 'Beat Tunnel' },
  { id: 'particles', name: 'Galaxy' },
  { id: 'mountains', name: 'Mountains' },
  { id: 'helix', name: 'DNA Helix' },
  { id: 'bars', name: 'Equalizer' },
  { id: 'vinyl', name: 'Vinyl' },
  { id: 'aurora', name: 'Aurora' },
  { id: 'blob', name: 'Liquid Metal' },
  { id: 'city', name: 'Skyline' },
  { id: 'crystal', name: 'Crystal' },
  { id: 'orbit', name: '09D Orbit' },
] as const;

type Build = (
  sceneId: string,
  scene: THREE.Scene,
  camera: THREE.Camera,
) => (f: BeatFrame, spec: number[], t: number) => void;

const css = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** Soft point-sprite texture so particles look like light, not squares. */
function glowTexture(): THREE.Texture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const build: Build = (sceneId, scene, camera) => {
  const A = new THREE.Color(css('--accent', '#00e5ff'));
  const B = new THREE.Color(css('--accent-2', '#00a3c4'));
  const verts = { A, B, camera };

  scene.clear();
  scene.fog = new THREE.FogExp2(0x000000, 0.045);
  (camera as THREE.PerspectiveCamera).position.set(0, 0, 6);
  camera.lookAt(0, 0, 0);

  const sprite = glowTexture();

  const lights = () => {
    const l1 = new THREE.PointLight(A, 55, 40);
    l1.position.set(3.5, 4, 5);
    const l2 = new THREE.PointLight(B, 42, 40);
    l2.position.set(-4.5, -2.5, 3);
    const l3 = new THREE.DirectionalLight(0xffffff, 0.55);
    l3.position.set(0, 6, 4);
    scene.add(l1, l2, l3, new THREE.AmbientLight(0xffffff, 0.22));
    return { l1, l2 };
  };

  /** subtle starfield in every scene → depth */
  const stars = () => {
    const N = 900;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 12 + Math.random() * 22;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.13,
        opacity: 0.5,
        transparent: true,
        depthWrite: false,
        map: sprite,
        blending: THREE.AdditiveBlending,
      }),
    );
    scene.add(pts);
    return pts;
  };

  const starField = stars();

  switch (sceneId) {
    case 'tunnel': {
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 30; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? A : B,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
        });
        const m = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.014, 8, 96), mat);
        m.position.z = -i * 1.05;
        rings.push(m);
        scene.add(m);
      }
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 32, 24),
        new THREE.MeshStandardMaterial({ color: 0x0a0b0e, emissive: A, emissiveIntensity: 0.9, metalness: 1, roughness: 0.2 }),
      );
      scene.add(core);
      lights();
      return (f, _s, t) => {
        rings.forEach((r, i) => {
          r.position.z += 0.05 + f.bass * 0.55;
          if (r.position.z > 3) r.position.z -= 30 * 1.05;
          r.scale.setScalar(1 + f.bass * 0.22 + Math.sin(t * 1.2 + i * 0.4) * 0.02);
          r.rotation.z = t * 0.12 + i * 0.06;
          (r.material as THREE.MeshBasicMaterial).opacity = 0.16 + f.bass * 0.7;
        });
        core.scale.setScalar(0.9 + f.bass * 0.5);
        core.scale.y = 1 + f.bass * 0.8;
      };
    }

    case 'particles': {
      const N = 3400;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 3);
      const base = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const arm = i % 3;
        const r = 0.7 + Math.pow(Math.random(), 0.55) * 3.1;
        const ang = (arm / 3) * Math.PI * 2 + r * 1.5 + Math.random() * 0.5;
        const y = (Math.random() - 0.5) * (0.35 + r * 0.1);
        base[i * 3] = Math.cos(ang) * r;
        base[i * 3 + 1] = y;
        base[i * 3 + 2] = Math.sin(ang) * r;
        const c = Math.random() > 0.5 ? A : B;
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      pos.set(base);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          size: 0.055,
          vertexColors: true,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          map: sprite,
          blending: THREE.AdditiveBlending,
        }),
      );
      scene.add(pts);
      return (f, _s, t) => {
        pts.rotation.y = t * (0.1 + f.mid * 0.35);
        pts.rotation.x = Math.sin(t * 0.18) * 0.22;
        const arr = geo.attributes.position.array as Float32Array;
        const k = 1 + f.bass * 0.3;
        for (let i = 0; i < N * 3; i++) arr[i] = base[i] * k;
        geo.attributes.position.needsUpdate = true;
        (pts.material as THREE.PointsMaterial).size = 0.045 + f.bass * 0.05;
      };
    }

    case 'mountains': {
      const geo = new THREE.PlaneGeometry(16, 16, 64, 64);
      const wire = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: A, wireframe: true, transparent: true, opacity: 0.55 }),
      );
      wire.rotation.x = -Math.PI / 2.15;
      wire.position.y = -1.2;
      scene.add(wire);
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      const sun = new THREE.Mesh(
        new THREE.CircleGeometry(1.7, 48),
        new THREE.MeshBasicMaterial({ color: B, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending }),
      );
      sun.position.set(0, 1.6, -6);
      scene.add(sun);
      return (f, spec, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const x = orig[i];
          const y = orig[i + 1];
          const band = Math.floor(((x + 8) / 16) * spec.length) % spec.length;
          const s = spec[band] ?? 0;
          arr[i + 2] =
            Math.sin(x * 0.7 + t * 1.1) * 0.22 +
            Math.cos(y * 0.65 - t * 0.8) * 0.22 +
            s * (1.5 + f.bass * 1.6) +
            Math.sin((x + y) * 1.4 - t) * 0.1;
        }
        geo.attributes.position.needsUpdate = true;
        sun.scale.setScalar(1 + f.bass * 0.25);
      };
    }

    case 'helix': {
      const group = new THREE.Group();
      const strand = (color: THREE.Color, phase: number) => {
        const N = 260;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const pts = new THREE.Points(
          geo,
          new THREE.PointsMaterial({
            color,
            size: 0.07,
            transparent: true,
            map: sprite,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        group.add(pts);
        return { geo, phase, pts };
      };
      const s1 = strand(A, 0);
      const s2 = strand(B, Math.PI);
      scene.add(group);
      return (f, _s, t) => {
        group.rotation.y = t * 0.32;
        const radius = 1.45 + f.bass * 0.45;
        [s1, s2].forEach((s) => {
          const arr = s.geo.attributes.position.array as Float32Array;
          const N = arr.length / 3;
          for (let i = 0; i < N; i++) {
            const p = i / N;
            const ang = p * Math.PI * 4.2 + s.phase + t * 0.55;
            arr[i * 3] = Math.cos(ang) * radius;
            arr[i * 3 + 1] = (p - 0.5) * 4.8;
            arr[i * 3 + 2] = Math.sin(ang) * radius;
          }
          s.geo.attributes.position.needsUpdate = true;
          (s.pts.material as THREE.PointsMaterial).size = 0.055 + f.treble * 0.12;
        });
      };
    }

    case 'bars': {
      const N = 64;
      const group = new THREE.Group();
      const geo = new THREE.BoxGeometry(0.1, 1, 0.1);
      const bars: THREE.Mesh[] = [];
      for (let i = 0; i < N; i++) {
        const c = i % 2 ? A : B;
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: 0.75,
            metalness: 0.85,
            roughness: 0.2,
          }),
        );
        const ang = (i / N) * Math.PI * 2;
        m.position.set(Math.cos(ang) * 2.05, 0, Math.sin(ang) * 2.05);
        bars.push(m);
        group.add(m);
      }
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.2, 64),
        new THREE.MeshStandardMaterial({ color: 0x05060a, metalness: 1, roughness: 0.35 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.15;
      scene.add(floor, group);
      const { l1, l2 } = lights();
      return (f, spec, t) => {
        bars.forEach((m, i) => {
          const v = spec[Math.floor((i / bars.length) * spec.length)] ?? 0;
          const h = 0.16 + v * 3.2 + f.bass * 0.5;
          m.scale.y = h;
          m.position.y = h / 2 - 0.1;
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + v * 1.5;
        });
        group.rotation.y = t * 0.18;
        l1.intensity = 40 + f.bass * 90;
        l2.intensity = 30 + f.mid * 60;
      };
    }

    case 'vinyl': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 1.4, 0.05, 96),
        new THREE.MeshStandardMaterial({ color: 0x0c0e12, metalness: 0.95, roughness: 0.22 }),
      );
      disc.rotation.x = Math.PI / 2;
      scene.add(disc);
      const label = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 48),
        new THREE.MeshStandardMaterial({ color: A, emissive: A, emissiveIntensity: 0.45, metalness: 0.7, roughness: 0.3 }),
      );
      label.position.z = 0.031;
      scene.add(label);
      const halo: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.55 + i * 0.28, 0.006, 8, 128),
          new THREE.MeshBasicMaterial({ color: i % 2 ? A : B, transparent: true, opacity: 0.22 }),
        );
        halo.push(ring);
        scene.add(ring);
      }
      lights();
      return (f, _s, t) => {
        disc.rotation.z = t * 0.55;
        label.rotation.z = -disc.rotation.z;
        halo.forEach((r, i) => {
          r.scale.setScalar(1 + f.bass * (0.12 + i * 0.05));
          (r.material as THREE.MeshBasicMaterial).opacity = 0.1 + f.bass * 0.35;
        });
      };
    }

    case 'aurora': {
      const group = new THREE.Group();
      const meshes: THREE.Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const geo = new THREE.PlaneGeometry(11, 3.6, 70, 14);
        geo.userData.orig = Float32Array.from(geo.attributes.position.array as Float32Array);
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({
            color: k % 2 ? A : B,
            wireframe: true,
            transparent: true,
            opacity: 0.22 - k * 0.025,
            blending: THREE.AdditiveBlending,
          }),
        );
        m.position.set(0, -1.6 + k * 0.8, -k * 0.75);
        m.rotation.x = -0.48 - k * 0.07;
        meshes.push(m);
        group.add(m);
      }
      scene.add(group);
      return (f, _s, t) => {
        meshes.forEach((m, k) => {
          const geo = m.geometry as THREE.PlaneGeometry;
          const arr = geo.attributes.position.array as Float32Array;
          const orig = geo.userData.orig as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            const x = orig[i];
            arr[i + 2] =
              Math.sin(x * 0.85 + t * 1.05 + k) * (0.3 + f.bass * 0.9) +
              Math.sin(x * 2.2 - t * 0.75 + k) * (0.06 + f.treble * 0.25);
          }
          geo.attributes.position.needsUpdate = true;
          (m.material as THREE.MeshBasicMaterial).opacity = 0.12 + f.mid * 0.28;
        });
        group.rotation.y = Math.sin(t * 0.18) * 0.22;
      };
    }

    case 'blob': {
      const geo = new THREE.IcosahedronGeometry(1.55, 5);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xc6d2dd,
        metalness: 1,
        roughness: 0.1,
        emissive: A,
        emissiveIntensity: 0.12,
        envMapIntensity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 20, 16),
        new THREE.MeshBasicMaterial({ color: B, wireframe: true, transparent: true, opacity: 0.07 }),
      );
      scene.add(shell);
      const { l1 } = lights();
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      return (f, spec, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const x = orig[i];
          const y = orig[i + 1];
          const z = orig[i + 2];
          const n =
            Math.sin(x * 2.1 + t * 1.25) * Math.cos(y * 2.35 - t) * Math.sin(z * 2.05 + t * 0.8);
          const band = spec[(i / 3) % spec.length] ?? 0;
          const k = 1 + n * 0.1 + f.bass * 0.24 + band * 0.1;
          arr[i] = x * k;
          arr[i + 1] = y * k;
          arr[i + 2] = z * k;
        }
        geo.attributes.position.needsUpdate = true;
        mesh.rotation.y = t * 0.22;
        mat.emissiveIntensity = 0.08 + f.bass * 0.5;
        l1.intensity = 45 + f.bass * 80;
        shell.rotation.y = -t * 0.08;
      };
    }

    case 'city': {
      const group = new THREE.Group();
      const boxes: THREE.Mesh[] = [];
      for (let i = 0; i < 120; i++) {
        const gx = i % 12;
        const gz = Math.floor(i / 12);
        const h0 = 0.3 + Math.random() * 0.6;
        const c = i % 3 === 0 ? A : B;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 1, 0.42),
          new THREE.MeshStandardMaterial({
            color: 0x0b0d12,
            emissive: c,
            emissiveIntensity: 0.6,
            metalness: 0.9,
            roughness: 0.35,
          }),
        );
        m.position.set((gx - 5.5) * 0.66, 0, (gz - 5) * 0.66);
        m.userData.h0 = h0;
        boxes.push(m);
        group.add(m);
      }
      const grid = new THREE.GridHelper(16, 24, A.getHex(), B.getHex());
      (grid.material as THREE.Material).opacity = 0.18;
      (grid.material as THREE.Material).transparent = true;
      grid.position.y = -0.35;
      scene.add(grid, group);
      lights();
      return (f, spec, t) => {
        boxes.forEach((m, i) => {
          const v = spec[Math.floor((i / boxes.length) * spec.length)] ?? 0;
          const h = (m.userData.h0 as number) * (0.6 + v * 3.4 + f.bass * 0.8);
          m.scale.y = h;
          m.position.y = h / 2 - 0.35;
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + v * 1.4;
        });
        group.rotation.y = Math.sin(t * 0.12) * 0.3 + t * 0.04;
      };
    }

    case 'crystal': {
      const group = new THREE.Group();
      const shards: THREE.Mesh[] = [];
      for (let i = 0; i < 18; i++) {
        const c = i % 2 ? A : B;
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.3 + Math.random() * 0.28, 0),
          new THREE.MeshStandardMaterial({
            color: c,
            metalness: 0.95,
            roughness: 0.12,
            transparent: true,
            opacity: 0.9,
            emissive: c,
            emissiveIntensity: 0.35,
          }),
        );
        m.userData.seed = Math.random() * 10;
        shards.push(m);
        group.add(m);
      }
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.55, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: A, emissiveIntensity: 0.6, metalness: 1, roughness: 0.15 }),
      );
      group.add(core);
      scene.add(group);
      lights();
      return (f, spec, t) => {
        group.rotation.y = t * 0.26;
        core.rotation.x = t * 0.5;
        core.scale.setScalar(1 + f.bass * 0.45);
        shards.forEach((m, i) => {
          const ang = (i / shards.length) * Math.PI * 2 + t * 0.35 + (m.userData.seed as number);
          const v = spec[i % spec.length] ?? 0;
          const r = 1.5 + v * 1.5 + f.bass * 0.5;
          m.position.set(Math.cos(ang) * r, Math.sin(ang * 1.7 + (m.userData.seed as number)) * r * 0.55, Math.sin(ang) * r);
          m.rotation.x = t + i;
          m.rotation.y = t * 0.8 + i;
          m.scale.setScalar(0.65 + v * 1.1);
        });
      };
    }

    case 'orbit': {
      const group = new THREE.Group();
      const spheres: THREE.Mesh[] = [];
      for (let i = 0; i < 9; i++) {
        const c = i % 2 ? A : B;
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.11 + (i === 4 ? 0.12 : 0), 22, 18),
          new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: 1.1,
            metalness: 0.7,
            roughness: 0.2,
          }),
        );
        spheres.push(m);
        group.add(m);
      }
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.62, 2),
        new THREE.MeshStandardMaterial({
          color: 0xe9f2f7,
          metalness: 1,
          roughness: 0.08,
          emissive: A,
          emissiveIntensity: 0.16,
        }),
      );
      group.add(core);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.95, 0.004, 6, 160),
        new THREE.MeshBasicMaterial({ color: A, transparent: true, opacity: 0.3 }),
      );
      ring.rotation.x = Math.PI / 2.3;
      group.add(ring);
      scene.add(group);
      lights();
      return (f, spec, t) => {
        group.rotation.y = t * 0.22;
        core.rotation.y = t * 0.55;
        core.scale.setScalar(1 + f.bass * 0.3);
        ring.scale.setScalar(1 + f.bass * 0.12);
        spheres.forEach((m, i) => {
          const ang = (i / spheres.length) * Math.PI * 2 + t * (0.42 + i * 0.035);
          const r = 1.95 + (spec[i % spec.length] ?? 0) * 0.7;
          m.position.set(Math.cos(ang) * r, Math.sin(ang * 1.35 + i) * 0.85, Math.sin(ang) * r);
          m.scale.setScalar(0.85 + f.bass * 0.5);
        });
      };
    }

    case 'orb':
    default: {
      const geo = new THREE.IcosahedronGeometry(1.6, 4);
      const wire = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: A, wireframe: true, transparent: true, opacity: 0.32 }),
      );
      scene.add(wire);
      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(1.18, 64, 48),
        new THREE.MeshStandardMaterial({
          color: 0x0a0b0e,
          metalness: 1,
          roughness: 0.08,
          emissive: A,
          emissiveIntensity: 0.4,
        }),
      );
      scene.add(inner);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 32, 24),
        new THREE.MeshBasicMaterial({
          color: B,
          transparent: true,
          opacity: 0.1,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
        }),
      );
      scene.add(halo);
      const { l1 } = lights();
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      return (f, spec, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const k =
            1 +
            Math.sin(orig[i] * 1.8 + t * 1.8) * 0.05 +
            Math.cos(orig[i + 1] * 2.2 - t * 1.4) * 0.05 +
            f.bass * 0.26 +
            (spec[(i / 3) % spec.length] ?? 0) * 0.14;
          arr[i] = orig[i] * k;
          arr[i + 1] = orig[i + 1] * k;
          arr[i + 2] = orig[i + 2] * k;
        }
        geo.attributes.position.needsUpdate = true;
        wire.rotation.y = t * 0.2;
        inner.rotation.y = -t * 0.26;
        inner.scale.setScalar(1 + f.bass * 0.16);
        halo.scale.setScalar(1 + f.bass * 0.24);
        (inner.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + f.bass * 0.9;
        l1.intensity = 50 + f.bass * 100;
      };
    }
  }
};

export function Visualizer({
  scene,
  className = '',
  paused = false,
}: {
  scene: string;
  className?: string;
  paused?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth || 300, el.clientHeight || 300);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';

    const scene3 = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(56, (el.clientWidth || 1) / (el.clientHeight || 1), 0.1, 200);
    const update = build(scene, scene3, camera);
    const tracker = new BeatTracker();

    let raf = 0;
    let visible = true;
    const onVis = () => {
      visible = !document.hidden;
      if (visible && !raf) loop();
    };
    document.addEventListener('visibilitychange', onVis);

    const resize = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const clock = new THREE.Clock();
    let beatPulse = 0;

    const loop = () => {
      if (!visible) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      const now = performance.now();

      const lv = activeLevels();
      const spec = activeSpectrum(56);
      // Embed backend has no analyser → synthesise a musical pulse so the scene stays alive.
      const frame = lv
        ? tracker.push(lv.bass, lv.mid, lv.treble, now)
        : tracker.synthetic(now, 104);

      if (frame.beat) beatPulse = 1;
      beatPulse *= 0.9;

      update({ ...frame, bass: frame.bass + beatPulse * 0.18 }, spec, t);

      // camera breathing + beat punch
      const cam = camera as THREE.PerspectiveCamera;
      cam.position.z = 6 - frame.bass * 0.35 - beatPulse * 0.12;
      cam.position.x = Math.sin(t * 0.24) * 0.25;
      cam.position.y = Math.cos(t * 0.19) * 0.18;
      cam.lookAt(0, 0, 0);

      renderer.render(scene3, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      renderer.dispose();
      scene3.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mm = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose?.();
      });
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [scene]);

  return <div ref={host} className={className} />;
}
