import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { activeSpectrum } from '../lib/audio';

export const SCENES = [
  { id: 'orb', name: 'Cyber Energy Orb' },
  { id: 'tunnel', name: 'Neon Beat Tunnel' },
  { id: 'particles', name: 'Particle Galaxy' },
  { id: 'mountains', name: 'Synthwave Mountains' },
  { id: 'helix', name: 'DNA Helix' },
  { id: 'bars', name: '3D Equalizer City' },
  { id: 'vinyl', name: 'Floating Vinyl' },
  { id: 'aurora', name: 'Aurora Ribbons' },
  { id: 'blob', name: 'Liquid Metal' },
  { id: 'city', name: 'Neon Skyline' },
  { id: 'crystal', name: 'Crystal Shatter' },
  { id: 'orbit', name: '09D Orbit Sphere' },
] as const;

type Updater = (freq: number[], bass: number, t: number) => void;

const accent = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00e5ff';
const accent2 = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim() || '#00a3c4';

function build(id: string, scene: THREE.Scene, camera: THREE.PerspectiveCamera): Updater {
  const a = new THREE.Color(accent());
  const b = new THREE.Color(accent2());
  scene.clear();
  camera.position.set(0, 0, 5.2);
  camera.lookAt(0, 0, 0);

  const addLights = () => {
    const l1 = new THREE.PointLight(a, 40, 30);
    l1.position.set(3, 4, 5);
    const l2 = new THREE.PointLight(b, 30, 30);
    l2.position.set(-4, -2, 3);
    scene.add(l1, l2);
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  };

  switch (id) {
    case 'tunnel': {
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(1.5, 0.012, 6, 90),
          new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? a : b, transparent: true, opacity: 0.75 }),
        );
        m.position.z = -i * 1.1;
        rings.push(m);
        scene.add(m);
      }
      return (freq, bass, t) => {
        rings.forEach((r, i) => {
          r.position.z += 0.06 + bass * 0.5;
          if (r.position.z > 2.5) r.position.z -= 26 * 1.1;
          const s = 1 + bass * 0.25 + Math.sin(t * 1.4 + i * 0.4) * 0.03;
          r.scale.setScalar(s);
          r.rotation.z = t * 0.15 + i * 0.05;
          (r.material as THREE.MeshBasicMaterial).opacity = 0.18 + (freq[i % freq.length] ?? 0) * 0.7;
        });
      };
    }

    case 'particles':
    case 'galaxy': {
      const N = 2600;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 3);
      const base = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const r = 1.2 + Math.pow(Math.random(), 0.6) * 2.6;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        base[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        base[i * 3 + 1] = r * Math.cos(phi) * 0.7;
        base[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        pos.set(base.subarray(i * 3, i * 3 + 3), i * 3);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: a,
        size: 0.028,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      return (_f, bass, t) => {
        pts.rotation.y = t * 0.12;
        pts.rotation.x = Math.sin(t * 0.2) * 0.25;
        const arr = geo.attributes.position.array as Float32Array;
        const k = 1 + bass * 0.45;
        for (let i = 0; i < N * 3; i++) arr[i] = base[i] * k;
        geo.attributes.position.needsUpdate = true;
        mat.size = 0.024 + bass * 0.03;
      };
    }

    case 'mountains': {
      const geo = new THREE.PlaneGeometry(14, 14, 60, 60);
      const mat = new THREE.MeshBasicMaterial({ color: a, wireframe: true, transparent: true, opacity: 0.75 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2.2;
      mesh.position.y = -1;
      scene.add(mesh);
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      return (freq, bass, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const x = orig[i];
          const y = orig[i + 1];
          const idx = Math.floor(((x + 7) / 14) * freq.length) % freq.length;
          const f = freq[idx] ?? 0;
          arr[i + 2] =
            Math.sin(x * 0.8 + t * 1.2) * 0.25 +
            Math.cos(y * 0.7 - t * 0.9) * 0.25 +
            f * (1.4 + bass) +
            Math.sin((x + y) * 1.6 - t) * 0.12;
        }
        geo.attributes.position.needsUpdate = true;
      };
    }

    case 'helix': {
      const group = new THREE.Group();
      const mk = (color: THREE.Color, phase: number) => {
        const N = 220;
        const geo = new THREE.BufferGeometry();
        const arr = new Float32Array(N * 3);
        geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        const mat = new THREE.PointsMaterial({ color, size: 0.055, transparent: true, blending: THREE.AdditiveBlending });
        group.add(new THREE.Points(geo, mat));
        return { geo, phase };
      };
      const s1 = mk(a, 0);
      const s2 = mk(b, Math.PI);
      scene.add(group);
      return (_f, bass, t) => {
        group.rotation.y = t * 0.35;
        const upd = (s: { geo: THREE.BufferGeometry; phase: number }) => {
          const arr = s.geo.attributes.position.array as Float32Array;
          const N = arr.length / 3;
          for (let i = 0; i < N; i++) {
            const p = i / N;
            const ang = p * Math.PI * 4 + s.phase + t * 0.6;
            const r = 1.5 + bass * 0.35;
            arr[i * 3] = Math.cos(ang) * r;
            arr[i * 3 + 1] = (p - 0.5) * 4.4;
            arr[i * 3 + 2] = Math.sin(ang) * r;
          }
          s.geo.attributes.position.needsUpdate = true;
        };
        upd(s1);
        upd(s2);
      };
    }

    case 'bars':
    case 'city': {
      const N = id === 'city' ? 100 : 56;
      const bars: THREE.Mesh[] = [];
      const geo = new THREE.BoxGeometry(0.11, 1, 0.11);
      for (let i = 0; i < N; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 ? a : b,
          emissive: i % 2 ? a : b,
          emissiveIntensity: 0.55,
          metalness: 0.7,
          roughness: 0.25,
        });
        const m = new THREE.Mesh(geo, mat);
        if (id === 'city') {
          const gx = i % 10;
          const gz = Math.floor(i / 10);
          m.position.set((gx - 4.5) * 0.85, 0, (gz - 4.5) * 0.85);
        } else {
          const ang = (i / N) * Math.PI * 2;
          m.position.set(Math.cos(ang) * 2.1, 0, Math.sin(ang) * 2.1);
        }
        bars.push(m);
        scene.add(m);
      }
      addLights();
      return (freq, bass, t) => {
        bars.forEach((m, i) => {
          const f = freq[Math.floor((i / bars.length) * freq.length)] ?? 0;
          const h = 0.18 + f * 3.4 + bass * 0.4;
          m.scale.y = h;
          m.position.y = h / 2 - 0.6;
        });
        scene.rotation.y = id === 'city' ? Math.sin(t * 0.15) * 0.35 + t * 0.05 : t * 0.25;
      };
    }

    case 'vinyl': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 0.055, 72),
        new THREE.MeshStandardMaterial({ color: 0x0d0f13, metalness: 0.85, roughness: 0.32 }),
      );
      disc.rotation.x = Math.PI / 2;
      scene.add(disc);
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 40; i++) {
        const ang = (i / 40) * Math.PI * 2;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.07, 0.5),
          new THREE.MeshStandardMaterial({ color: i % 2 ? a : b, emissive: i % 2 ? a : b, emissiveIntensity: 0.7 }),
        );
        m.position.set(Math.cos(ang) * 2.05, Math.sin(ang) * 2.05, 0);
        m.lookAt(0, 0, 0);
        rings.push(m);
        scene.add(m);
      }
      addLights();
      return (freq, bass, t) => {
        disc.rotation.z = t * 0.6;
        rings.forEach((m, i) => {
          const ang = (i / rings.length) * Math.PI * 2 + t * 0.15;
          const r = 2.05 + (freq[i % freq.length] ?? 0) * 0.6;
          m.position.set(Math.cos(ang) * r, Math.sin(ang) * r, (freq[i % freq.length] ?? 0) * 0.8);
          m.scale.z = 0.5 + bass * 1.6;
        });
      };
    }

    case 'aurora': {
      const group = new THREE.Group();
      const meshes: THREE.Mesh[] = [];
      for (let k = 0; k < 4; k++) {
        const geo = new THREE.PlaneGeometry(9, 3.4, 60, 12);
        const mat = new THREE.MeshBasicMaterial({
          color: k % 2 ? a : b,
          wireframe: true,
          transparent: true,
          opacity: 0.28 - k * 0.03,
        });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(0, -1.2 + k * 0.75, -k * 0.6);
        m.rotation.x = -0.5 - k * 0.08;
        meshes.push(m);
        group.add(m);
      }
      scene.add(group);
      return (_f, bass, t) => {
        meshes.forEach((m, k) => {
          const arr = (m.geometry as THREE.PlaneGeometry).attributes.position.array as Float32Array;
          const orig = (m.geometry.userData.orig ??= Float32Array.from(arr)) as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            const x = orig[i];
            arr[i + 2] = Math.sin(x * 0.9 + t * 1.1 + k) * (0.35 + bass * 0.9) + Math.sin(x * 2.1 - t * 0.7) * 0.12;
          }
          (m.geometry as THREE.PlaneGeometry).attributes.position.needsUpdate = true;
        });
        group.rotation.y = Math.sin(t * 0.2) * 0.2;
      };
    }

    case 'blob': {
      const geo = new THREE.IcosahedronGeometry(1.5, 4);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xb9c6d2,
        metalness: 1,
        roughness: 0.12,
        flatShading: false,
        emissive: a,
        emissiveIntensity: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      const env = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 16, 16),
        new THREE.MeshBasicMaterial({ color: b, wireframe: true, transparent: true, opacity: 0.12 }),
      );
      scene.add(env);
      addLights();
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      return (freq, bass, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const x = orig[i];
          const y = orig[i + 1];
          const z = orig[i + 2];
          const n =
            Math.sin(x * 2.2 + t * 1.3) * Math.cos(y * 2.4 - t) * Math.sin(z * 2.1 + t * 0.8);
          const k = 1 + n * 0.12 + bass * 0.28 + (freq[i % freq.length] ?? 0) * 0.1;
          arr[i] = x * k;
          arr[i + 1] = y * k;
          arr[i + 2] = z * k;
        }
        geo.attributes.position.needsUpdate = true;
        mesh.rotation.y = t * 0.25;
        env.rotation.y = -t * 0.1;
      };
    }

    case 'crystal': {
      const group = new THREE.Group();
      const shards: THREE.Mesh[] = [];
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32 + Math.random() * 0.3),
          new THREE.MeshStandardMaterial({
            color: i % 2 ? a : b,
            metalness: 0.9,
            roughness: 0.15,
            transparent: true,
            opacity: 0.85,
            emissive: i % 2 ? a : b,
            emissiveIntensity: 0.25,
          }),
        );
        shards.push(m);
        group.add(m);
      }
      scene.add(group);
      addLights();
      return (freq, bass, t) => {
        group.rotation.y = t * 0.3;
        shards.forEach((m, i) => {
          const ang = (i / shards.length) * Math.PI * 2 + t * 0.4;
          const f = freq[i % freq.length] ?? 0;
          const r = 1.5 + f * 1.6 + bass * 0.4;
          m.position.set(Math.cos(ang) * r, Math.sin(ang * 1.7) * r * 0.6, Math.sin(ang) * r);
          m.rotation.x = t + i;
          m.rotation.y = t * 0.7 + i;
          m.scale.setScalar(0.7 + f * 0.9);
        });
      };
    }

    case 'orbit': {
      const group = new THREE.Group();
      const spheres: THREE.Mesh[] = [];
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.13 + (i === 4 ? 0.14 : 0), 20, 20),
          new THREE.MeshStandardMaterial({
            color: i % 2 ? a : b,
            emissive: i % 2 ? a : b,
            emissiveIntensity: 0.9,
            metalness: 0.6,
            roughness: 0.2,
          }),
        );
        spheres.push(m);
        group.add(m);
      }
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.55, 2),
        new THREE.MeshStandardMaterial({ color: 0xdfe8ef, metalness: 1, roughness: 0.1, emissive: a, emissiveIntensity: 0.12 }),
      );
      group.add(core);
      scene.add(group);
      addLights();
      return (freq, bass, t) => {
        group.rotation.y = t * 0.25;
        core.rotation.y = t * 0.6;
        core.scale.setScalar(1 + bass * 0.25);
        spheres.forEach((m, i) => {
          const ang = (i / spheres.length) * Math.PI * 2 + t * (0.5 + i * 0.03);
          const r = 1.9 + (freq[i % freq.length] ?? 0) * 0.7;
          m.position.set(
            Math.cos(ang) * r,
            Math.sin(ang * 1.4 + i) * 0.9,
            Math.sin(ang) * r,
          );
        });
      };
    }

    case 'orb':
    default: {
      const geo = new THREE.IcosahedronGeometry(1.55, 3);
      const mat = new THREE.MeshBasicMaterial({ color: a, wireframe: true, transparent: true, opacity: 0.55 });
      const wire = new THREE.Mesh(geo, mat);
      scene.add(wire);
      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 32, 24),
        new THREE.MeshStandardMaterial({
          color: 0x0a0b0e,
          metalness: 1,
          roughness: 0.15,
          emissive: a,
          emissiveIntensity: 0.35,
        }),
      );
      scene.add(inner);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 24, 18),
        new THREE.MeshBasicMaterial({ color: b, transparent: true, opacity: 0.09, side: THREE.BackSide }),
      );
      scene.add(halo);
      addLights();
      const orig = Float32Array.from(geo.attributes.position.array as Float32Array);
      return (freq, bass, t) => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const k =
            1 +
            Math.sin(orig[i] * 2 + t * 2) * 0.05 +
            Math.cos(orig[i + 1] * 2.4 - t * 1.6) * 0.05 +
            bass * 0.22 +
            (freq[(i / 3) % freq.length] ?? 0) * 0.12;
          arr[i] = orig[i] * k;
          arr[i + 1] = orig[i + 1] * k;
          arr[i + 2] = orig[i + 2] * k;
        }
        geo.attributes.position.needsUpdate = true;
        wire.rotation.y = t * 0.22;
        inner.rotation.y = -t * 0.3;
        inner.scale.setScalar(1 + bass * 0.14);
        halo.scale.setScalar(1 + bass * 0.2);
      };
    }
  }
}

export function Visualizer({ scene, className = '' }: { scene: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene3 = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(58, el.clientWidth / el.clientHeight, 0.1, 100);
    const update = build(scene, scene3, camera);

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
    const loop = () => {
      if (!visible) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      const freq = activeSpectrum(48);
      const bass = freq.slice(0, 6).reduce((a, b) => a + b, 0) / 6;
      update(freq, bass, t);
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
        if (m.geometry) m.geometry.dispose();
        const mm = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose();
      });
      el.removeChild(renderer.domElement);
    };
  }, [scene]);

  return <div ref={host} className={className} />;
}
