/**
 * Premium 3D Background Component
 * Creates an animated 3D particle field with depth and interactivity
 * Used across all platforms for a consistent luxury feel
 */

import * as THREE from 'three';

export interface Background3DConfig {
  particleCount?: number;
  particleSize?: number;
  speed?: number;
  interactive?: boolean;
  colorScheme?: 'blue' | 'purple' | 'green' | 'orange' | 'pink';
}

const COLOR_SCHEMES = {
  blue: [0x3b82f6, 0x60a5fa, 0x93c5fd],
  purple: [0x8b5cf6, 0xa78bfa, 0xc4b5fd],
  green: [0x10b981, 0x34d399, 0x6ee7b7],
  orange: [0xf59e0b, 0xfbbf24, 0xfcd34d],
  pink: [0xec4899, 0xf472b6, 0xf9a8d4],
};

export class Background3D {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private particles: THREE.Points | null = null;
  private mouseX = 0;
  private mouseY = 0;
  private config: Required<Background3DConfig>;
  private animationId: number | null = null;
  private velocities: Float32Array | null = null;

  constructor(container: HTMLElement, config: Background3DConfig = {}) {
    this.config = {
      particleCount: 2000,
      particleSize: 2,
      speed: 0.5,
      interactive: true,
      colorScheme: 'blue',
      ...config,
    };

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.z = 50;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // make canvas a fixed background
    this.renderer.domElement.style.position = 'fixed';
    this.renderer.domElement.style.top = '0';
    this.renderer.domElement.style.left = '0';
    this.renderer.domElement.style.zIndex = '-1';
    this.renderer.domElement.style.pointerEvents = 'none';

    container.appendChild(this.renderer.domElement);

    this.createParticles();

    if (this.config.interactive) {
      window.addEventListener('mousemove', this.onMouseMove.bind(this));
    }
    window.addEventListener('resize', this.onResize.bind(this));

    this.animate();
  }

  private createParticles(): void {
    const { particleCount, particleSize, colorScheme } = this.config;
    const colors = COLOR_SCHEMES[colorScheme];

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);
    this.velocities = new Float32Array(particleCount * 3);

    const color = new THREE.Color();

    for (let i = 0; i < particleCount; i++) {
      // distribute in a sphere-ish volume
      const radius = Math.random() * 80;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      // random velocity for drift
      this.velocities[i * 3] = (Math.random() - 0.5) * 0.02;
      this.velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.02;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;

      // random color from scheme
      const randomColor = colors[Math.floor(Math.random() * colors.length)] ?? colors[0]!;
      color.setHex(randomColor);
      particleColors[i * 3] = color.r;
      particleColors[i * 3 + 1] = color.g;
      particleColors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

    const material = new THREE.PointsMaterial({
      size: particleSize,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  private onMouseMove(event: MouseEvent): void {
    this.mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
    this.mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    if (this.particles && this.velocities) {
      const posAttr = this.particles.geometry.attributes.position;
      if (!posAttr) return;
      const positions = posAttr.array as Float32Array;
      const velocities = this.velocities;

      for (let i = 0; i < this.config.particleCount; i++) {
        const idx = i * 3;
        const px = positions[idx] ?? 0;
        const py = positions[idx + 1] ?? 0;
        const pz = positions[idx + 2] ?? 0;

        positions[idx] = px + (velocities[idx] ?? 0) * this.config.speed;
        positions[idx + 1] = py + (velocities[idx + 1] ?? 0) * this.config.speed;
        positions[idx + 2] = pz + (velocities[idx + 2] ?? 0) * this.config.speed;

        // wrap around bounds
        const bound = 80;
        if (Math.abs(positions[idx]!) > bound) positions[idx] = positions[idx]! * -0.9;
        if (Math.abs(positions[idx + 1]!) > bound) positions[idx + 1] = positions[idx + 1]! * -0.9;
        if (Math.abs(positions[idx + 2]!) > bound) positions[idx + 2] = positions[idx + 2]! * -0.9;
      }

      this.particles.geometry.attributes.position.needsUpdate = true;

      // subtle camera movement following mouse
      this.camera.position.x += (this.mouseX * 10 - this.camera.position.x) * 0.02;
      this.camera.position.y += (-this.mouseY * 10 - this.camera.position.y) * 0.02;
      this.camera.lookAt(this.scene.position);

      // slow rotation
      this.particles.rotation.y += 0.0003;
      this.particles.rotation.x += 0.0001;
    }

    this.renderer.render(this.scene, this.camera);
  }

  public destroy(): void {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    window.removeEventListener('mousemove', this.onMouseMove.bind(this));
    window.removeEventListener('resize', this.onResize.bind(this));
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
