import * as THREE from 'three';
import {
  BOWL_ARC_CENTER_Y,
  BOWL_ARC_RX,
  BOWL_ARC_RY,
  FRUITS,
  WARNING_LINE_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH
} from '../config/fruits';
import { FruitBody } from '../physics/bowlPhysics';
import { FruitAssets, MESH_SCALE_FACTOR } from '../textures/fruitTexture';

interface Particle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class GameScene2D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private assets: FruitAssets;

  private sharedPlaneGeo: THREE.PlaneGeometry;
  private sharedDotGeo: THREE.CircleGeometry;

  private fruitMeshes = new Map<number, THREE.Mesh>();
  private aimMesh: THREE.Mesh;
  private aimMaterial: THREE.MeshBasicMaterial;
  private aimDots: THREE.Mesh[] = [];
  private warningDashes: THREE.MeshBasicMaterial[] = [];
  private particles: Particle[] = [];

  private container: HTMLElement;

  constructor(container: HTMLElement, assets: FruitAssets) {
    this.container = container;
    this.assets = assets;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141416');

    this.camera = new THREE.OrthographicCamera(
      -WORLD_WIDTH / 2,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      -WORLD_HEIGHT / 2,
      0.1,
      100
    );
    this.camera.position.z = 50;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.sharedPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.sharedDotGeo = new THREE.CircleGeometry(3.2, 16);

    this.buildGrid();
    this.buildBowlArc();
    this.buildWarningLine();
    this.buildAimDots();

    // Aiming preview fruit mesh
    this.aimMaterial = new THREE.MeshBasicMaterial({
      map: this.assets.textures[0],
      transparent: true,
      opacity: 0.74,
      depthWrite: false
    });
    this.aimMesh = new THREE.Mesh(this.sharedPlaneGeo, this.aimMaterial);
    this.aimMesh.position.z = 8;
    this.scene.add(this.aimMesh);

    this.resize();
  }

  public get domElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public resize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.renderer.setSize(w, h, false);
  }

  public clientToWorldX(clientX: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    return (normX - 0.5) * WORLD_WIDTH;
  }

  private buildGrid(): void {
    const positions: number[] = [];
    const step = 30;
    const halfW = WORLD_WIDTH / 2;
    const halfH = WORLD_HEIGHT / 2;

    for (let x = -halfW + step; x < halfW; x += step) {
      positions.push(x, -halfH, 0, x, halfH, 0);
    }
    for (let y = -halfH + step; y < halfH; y += step) {
      positions.push(-halfW, y, 0, halfW, y, 0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x222328,
      transparent: true,
      opacity: 0.85
    });
    const grid = new THREE.LineSegments(geo, mat);
    grid.position.z = 0.1;
    this.scene.add(grid);
  }

  private buildBowlArc(): void {
    // Crisp anti-aliased ribbon stroke along the lower semi-ellipse
    const segments = 96;
    const halfStroke = 1.6;
    const vertices: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const t = -Math.PI + (i / segments) * Math.PI;
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);
      const x = BOWL_ARC_RX * cosT;
      const y = BOWL_ARC_CENTER_Y + BOWL_ARC_RY * sinT;

      // Outward unit normal
      const rawNx = BOWL_ARC_RY * cosT;
      const rawNy = BOWL_ARC_RX * sinT;
      const len = Math.hypot(rawNx, rawNy) || 1;
      const nx = rawNx / len;
      const ny = rawNy / len;

      vertices.push(x - nx * halfStroke, y - ny * halfStroke, 0.5);
      vertices.push(x + nx * halfStroke, y + ny * halfStroke, 0.5);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      color: 0x71747d,
      side: THREE.DoubleSide
    });
    const arcMesh = new THREE.Mesh(geo, mat);
    this.scene.add(arcMesh);
  }

  private buildWarningLine(): void {
    const dashCount = 19;
    const margin = 18;
    const totalSpan = WORLD_WIDTH - margin * 2;
    const slot = totalSpan / dashCount;
    const dashW = slot * 0.58;
    const dashH = 3.2;

    const dashGeo = new THREE.PlaneGeometry(dashW, dashH);

    for (let i = 0; i < dashCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9ca3af,
        transparent: true,
        opacity: 0.78
      });
      const mesh = new THREE.Mesh(dashGeo, mat);
      const x = -WORLD_WIDTH / 2 + margin + slot * (i + 0.5);
      mesh.position.set(x, WARNING_LINE_Y, 0.8);
      this.scene.add(mesh);
      this.warningDashes.push(mat);
    }
  }

  private buildAimDots(): void {
    const maxDots = 34;
    for (let i = 0; i < maxDots; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc84646,
        transparent: true,
        opacity: 0.82
      });
      const dot = new THREE.Mesh(this.sharedDotGeo, mat);
      dot.position.z = 0.7;
      dot.visible = false;
      this.scene.add(dot);
      this.aimDots.push(dot);
    }
  }

  public updateAimPreview(
    visible: boolean,
    level: number,
    aimX: number,
    bowlBottomY: number
  ): void {
    this.aimMesh.visible = visible;

    if (!visible) {
      for (const dot of this.aimDots) {
        dot.visible = false;
      }
      return;
    }

    const r = FRUITS[level].radius;
    const size = r * 2 * MESH_SCALE_FACTOR;
    const aimY = WARNING_LINE_Y + 6 + r;

    this.aimMaterial.map = this.assets.textures[level];
    this.aimMaterial.needsUpdate = true;
    this.aimMesh.scale.set(size, size, 1);
    this.aimMesh.position.set(aimX, aimY, 8);

    // Position red dotted vertical guideline from fruit bottom to bowl arc
    const startY = aimY - r - 6;
    const endY = bowlBottomY + 8;
    const spacing = 14.5;

    let idx = 0;
    for (let y = startY; y >= endY && idx < this.aimDots.length; y -= spacing) {
      const dot = this.aimDots[idx++];
      dot.position.set(aimX, y, 0.7);
      dot.visible = true;
    }
    for (; idx < this.aimDots.length; idx++) {
      this.aimDots[idx].visible = false;
    }
  }

  public updateWarningLine(isWarning: boolean, warningProgress: number, elapsedTime: number): void {
    if (!isWarning) {
      for (const mat of this.warningDashes) {
        mat.color.setHex(0x9ca3af);
        mat.opacity = 0.76;
      }
      return;
    }

    const blink = 0.5 + 0.5 * Math.sin(elapsedTime * (10 + warningProgress * 14));
    const color = new THREE.Color(0x9ca3af).lerp(new THREE.Color(0xef4444), 0.55 + 0.45 * blink);
    const opacity = 0.72 + 0.28 * blink;

    for (const mat of this.warningDashes) {
      mat.color.copy(color);
      mat.opacity = opacity;
    }
  }

  public spawnMergeBurst(x: number, y: number, colorHex: string, radius: number): void {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 70 + Math.random() * 140;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sharedDotGeo, mat);
      const baseScale = Math.max(0.75, Math.min(2.1, radius / 34)) * (0.65 + Math.random() * 0.65);
      mesh.position.set(x, y, 12);
      mesh.scale.set(baseScale, baseScale, 1);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.2,
        baseScale
      });
    }
  }

  public syncFruits(bodies: FruitBody[], dt: number): void {
    const activeIds = new Set<number>();

    for (const body of bodies) {
      activeIds.add(body.id);
      let mesh = this.fruitMeshes.get(body.id);

      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          map: this.assets.textures[body.level],
          transparent: true,
          depthWrite: false
        });
        mesh = new THREE.Mesh(this.sharedPlaneGeo, mat);
        this.scene.add(mesh);
        this.fruitMeshes.set(body.id, mesh);
      }

      const popScale = body.spawnAnim < 1 ? easeOutBack(body.spawnAnim) : 1;
      const size = body.radius * 2 * MESH_SCALE_FACTOR * popScale;

      mesh.position.set(body.x, body.y, 2 + body.level * 0.05);
      mesh.scale.set(size, size, 1);
      mesh.rotation.z = body.angle;
    }

    // Remove meshes for merged/deleted fruits
    for (const [id, mesh] of this.fruitMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.fruitMeshes.delete(id);
      }
    }

    // Update merge particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      const s = p.baseScale * (1 - progress * 0.8);
      p.mesh.scale.set(s, s, 1);
      p.mat.opacity = (1 - progress) * 0.9;
    }
  }

  public clearAllFruits(): void {
    for (const mesh of this.fruitMeshes.values()) {
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    this.fruitMeshes.clear();

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.particles = [];
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
