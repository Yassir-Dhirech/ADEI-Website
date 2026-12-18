import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const RINGS_DESKTOP = 7;
const RINGS_MOBILE = 5;
const SEGMENTS_DESKTOP = 10;
const SEGMENTS_MOBILE = 8;
const RING_SPACING = 3.2;
const EXIT_RADIUS = 3.1;
const ANGLE_GAP_RATIO = 0.035;
const DEPTH_GAP = 0.1;

type PhotoTile = {
  geometry: THREE.BufferGeometry;
  texture: THREE.Texture;
};

type PhotoRing = {
  depth: number;
  radius: number;
  direction: number;
  speed: number;
  tiles: PhotoTile[];
};

type TunnelProps = {
  images: string[];
  ringCount: number;
  segments: number;
};

function createSeededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function createCurvedTileGeometry(options: {
  angleStart: number;
  angleEnd: number;
  depthStart: number;
  depthEnd: number;
  tunnelLength: number;
  outerRadius: number;
  exitRadius: number;
  sourceAspect: number;
}): THREE.BufferGeometry {
  const { angleStart, angleEnd, depthStart, depthEnd, tunnelLength, outerRadius, exitRadius, sourceAspect } = options;
  const columns = 10;
  const rows = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tileAspect = (
    THREE.MathUtils.lerp(outerRadius, exitRadius, ((depthStart + depthEnd) * 0.5) / tunnelLength)
    * (angleEnd - angleStart)
  ) / (depthEnd - depthStart);

  let uMin = 0;
  let uMax = 1;
  let vMin = 0;
  let vMax = 1;
  if (sourceAspect > tileAspect) {
    const visibleWidth = tileAspect / sourceAspect;
    uMin = (1 - visibleWidth) * 0.5;
    uMax = 1 - uMin;
  } else {
    const visibleHeight = sourceAspect / tileAspect;
    vMin = (1 - visibleHeight) * 0.5;
    vMax = 1 - vMin;
  }

  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    const depth = THREE.MathUtils.lerp(depthStart, depthEnd, v);
    const radius = THREE.MathUtils.lerp(outerRadius, exitRadius, depth / tunnelLength);
    for (let column = 0; column <= columns; column += 1) {
      const u = column / columns;
      const angle = THREE.MathUtils.lerp(angleStart, angleEnd, u);
      positions.push(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        -(depth - depthStart)
      );
      uvs.push(
        THREE.MathUtils.lerp(uMin, uMax, u),
        THREE.MathUtils.lerp(vMin, vMax, v)
      );
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const topLeft = row * (columns + 1) + column;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + columns + 1;
      const bottomRight = bottomLeft + 1;
      indices.push(topLeft, topRight, bottomLeft, topRight, bottomRight, bottomLeft);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function createPortalGlow(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context?.createRadialGradient(128, 128, 2, 128, 128, 128);

  if (context && gradient) {
    gradient.addColorStop(0, 'rgba(255, 249, 230, 1)');
    gradient.addColorStop(0.22, 'rgba(255, 221, 165, 0.8)');
    gradient.addColorStop(0.55, 'rgba(255, 112, 77, 0.18)');
    gradient.addColorStop(1, 'rgba(255, 60, 60, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function PortalGlow({ z, size }: { z: number; size: number }) {
  const texture = useMemo(createPortalGlow, []);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function PhotoTunnel({ images, ringCount, segments }: TunnelProps) {
  const textures = useLoader(THREE.TextureLoader, images);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const { width: viewportWidth, height: viewportHeight } = useThree((state) => state.size);
  const ringRefs = useRef<Array<THREE.Group | null>>([]);
  const tunnelLength = ringCount * RING_SPACING;
  const cameraFov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 70;
  const viewHalfHeight = camera.position.z * Math.tan(THREE.MathUtils.degToRad(cameraFov / 2));
  const viewAspect = Math.max(viewportWidth, 1) / Math.max(viewportHeight, 1);
  const outerRadius = Math.max(4.2, viewHalfHeight * viewAspect * 1.08);

  useEffect(() => {
    textures.forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4);
    });
  }, [gl, textures]);

  const rings = useMemo<PhotoRing[]>(() => Array.from({ length: ringCount }, (_, ringIndex) => {
    const random = createSeededRandom(3917 + ringIndex * 5171);
    const depth = ringIndex * RING_SPACING;
    const radius = THREE.MathUtils.lerp(outerRadius, EXIT_RADIUS, depth / tunnelLength);
    const shuffledTextures = Array.from({ length: segments }, (_, index) => textures[index % textures.length]);
    for (let index = shuffledTextures.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [shuffledTextures[index], shuffledTextures[swapIndex]] = [shuffledTextures[swapIndex], shuffledTextures[index]];
    }

    const tiles = shuffledTextures.map((texture, segmentIndex) => {
      const slotAngle = (Math.PI * 2) / segments;
      const angleInset = slotAngle * ANGLE_GAP_RATIO * 0.5;
      const image = texture.image as { width?: number; height?: number } | undefined;
      const sourceAspect = image?.width && image?.height ? image.width / image.height : 4 / 3;
      const geometry = createCurvedTileGeometry({
        angleStart: segmentIndex * slotAngle + angleInset,
        angleEnd: (segmentIndex + 1) * slotAngle - angleInset,
        depthStart: depth + DEPTH_GAP * 0.5,
        depthEnd: depth + RING_SPACING - DEPTH_GAP * 0.5,
        tunnelLength,
        outerRadius,
        exitRadius: EXIT_RADIUS,
        sourceAspect
      });
      return { geometry, texture };
    });

    return {
      depth,
      radius,
      direction: ringIndex % 2 === 0 ? -1 : 1,
      speed: 0.018 + (ringIndex % 3) * 0.004,
      tiles
    };
  }), [ringCount, segments, textures, tunnelLength, outerRadius]);

  useEffect(() => () => {
    rings.forEach((ring) => ring.tiles.forEach(({ geometry }) => geometry.dispose()));
  }, [rings]);

  useFrame((state, delta) => {
    rings.forEach((ring, ringIndex) => {
      const group = ringRefs.current[ringIndex];
      if (!group) return;
      group.rotation.z = state.clock.elapsedTime * ring.speed * ring.direction + state.pointer.x * 0.045;
      group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, -state.pointer.y * 0.02, Math.min(delta * 4, 1));
      group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, state.pointer.x * 0.025, Math.min(delta * 4, 1));
    });
  });

  const exitZ = -(tunnelLength + 0.2);

  return (
    <>
      {rings.map((ring, ringIndex) => (
        <group
          key={`photo-ring-${ringIndex}`}
          ref={(group) => { ringRefs.current[ringIndex] = group; }}
          position={[0, 0, -ring.depth]}
        >
          {ring.tiles.map(({ geometry, texture }, tileIndex) => (
            <mesh key={`tile-${ringIndex}-${tileIndex}`} geometry={geometry}>
              <meshBasicMaterial map={texture} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          ))}
          <mesh scale={[ring.radius, ring.radius, 1]}>
            <torusGeometry args={[1, 0.006, 4, segments * 12]} />
            <meshBasicMaterial color="#9c263b" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        </group>
      ))}

      <PortalGlow z={exitZ} size={EXIT_RADIUS * 4.5} />
    </>
  );
}

type CameraRigProps = {
  active: boolean;
  duration: number;
  ringCount: number;
  onDone: () => void;
};

function easeInCubic(value: number): number {
  return value * value * value;
}

function CameraRig({ active, duration, ringCount, onDone }: CameraRigProps) {
  const progress = useRef(0);
  const completed = useRef(false);
  const previousActive = useRef(false);
  const camera = useThree((state) => state.camera);
  const startZ = 6;
  const endZ = -(ringCount * RING_SPACING + 0.9);

  useFrame((state, delta) => {
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, state.pointer.x * 0.34, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, state.pointer.y * 0.24, 0.05);

    if (!active) {
      previousActive.current = false;
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, startZ, 0.04);
      return;
    }

    if (!previousActive.current) {
      progress.current = 0;
      completed.current = false;
    }
    previousActive.current = true;
    progress.current = Math.min(1, progress.current + Math.min(delta, 0.05) / duration);
    const eased = easeInCubic(progress.current);
    camera.position.z = THREE.MathUtils.lerp(startZ, endZ, eased);
    camera.rotation.z = Math.sin(eased * Math.PI * 2) * 0.02;

    if (progress.current >= 1 && !completed.current) {
      completed.current = true;
      onDone();
    }
  });

  return null;
}

type IntroTunnelProps = {
  images: string[];
  active: boolean;
  duration: number;
  onDone: () => void;
};

export default function IntroTunnel({ images, active, duration, onDone }: IntroTunnelProps) {
  const isMobile = useMemo(() => window.matchMedia('(max-width: 640px)').matches, []);
  const ringCount = isMobile ? RINGS_MOBILE : RINGS_DESKTOP;
  const segments = isMobile ? SEGMENTS_MOBILE : SEGMENTS_DESKTOP;

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6], fov: 70, near: 0.1, far: 90 }}
      gl={{ alpha: false, antialias: false, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <color attach="background" args={['#09090b']} />
      <fog attach="fog" args={['#09090b', 32, 48]} />
      <Suspense fallback={null}>
        <PhotoTunnel images={images} ringCount={ringCount} segments={segments} />
        <CameraRig active={active} duration={duration} ringCount={ringCount} onDone={onDone} />
      </Suspense>
    </Canvas>
  );
}
