import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RetroAudio8Bit } from './audio8bit';
import {
  loadLeaderboard,
  loadSavedPlayerName,
  recordRunScore,
  savePlayerName,
  validatePlayerName,
  type LeaderboardEntry,
} from './leaderboard';
import {
  CELL_SIZE,
  getLevelConfig,
  MAX_HEARTS,
  PLAYER_BASE_SPEED,
  PLAYER_BOOST_MULTIPLIER,
  PLAYER_RADIUS,
  PLAYER_SPRINT_MULTIPLIER,
  PLAYER_TURN_SPEED,
} from './levels';
import { generateLevelMaze, gridToWorld, worldToGrid } from './maze';
import {
  createAppleModel,
  createGrandmaCottage,
  createRedRidingHood,
  createWolfModel,
  type AppleRig,
  type CottageRig,
  type RedRidingHoodRig,
  type WolfRig,
} from './models';
import {
  calculateApplePoints,
  calculateLevelClearBreakdown,
  COMBO_WINDOW_SEC,
  createWolfEntities,
  hasLineOfSight,
  loadPersistedProgress,
  resolveGridMovement,
  savePersistedProgress,
  updateWolves,
} from './rules';
import { createRetroTextures, type RetroTextureSet } from './textures';
import type {
  CameraMode,
  DefeatSnapshot,
  GamePhase,
  GeneratedMaze,
  HudSnapshot,
  LevelClearBreakdown,
  LevelConfig,
  VirtualInputState,
  WolfEntity,
} from './types';

// Reusable scratch math objects (zero GC allocations in render loop)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _color = new THREE.Color();

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  colorHex: number;
}

const PARTICLE_POOL_SIZE = 72;

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ForestMazeEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture;
  private textures: RetroTextureSet;
  private audio: RetroAudio8Bit;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private levelGroup: THREE.Group;
  private particleMesh: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  // Dynamic level entities
  private config: LevelConfig;
  private maze: GeneratedMaze;
  private playerRig: RedRidingHoodRig | null = null;
  private cottageRig: CottageRig | null = null;
  private appleRigs: Map<number, AppleRig> = new Map();
  private wolves: WolfEntity[] = [];
  private wolfRigs: WolfRig[] = [];
  private explored: boolean[][] = [];

  // Game state
  private phase: GamePhase = 'title';
  private playerName = '';
  private currentRunId = '';
  private runApplesBeforeLevel = 0;
  private leaderboard: LeaderboardEntry[] = [];
  private level = 1;
  private score = 0;
  private bestScore = 0;
  private highestLevel = 1;
  private hearts = MAX_HEARTS;
  private stamina = 1;
  private comboCount = 0;
  private comboTimer = 0;
  private elapsedSec = 0;
  private speedBoostTimer = 0;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private wolfDanger = 0;
  private wolfChasing = false;
  private cameraMode: CameraMode = 'third';
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private victoryBreakdown: LevelClearBreakdown | null = null;
  private defeatSnapshot: DefeatSnapshot | null = null;

  // Player kinematics
  private playerX = 0;
  private playerZ = 0;
  private playerYaw = 0;
  private walkDistance = 0;
  private lastFootstepDist = 0;
  private titleOrbitAngle = 0.5;
  private totalTime = 0;

  // Input state
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    forward: false,
    backward: false,
    turnLeft: false,
    turnRight: false,
    sprint: false,
  };

  // Loop & lifecycle
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    options?: { autostart?: boolean },
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.audio = new RetroAudio8Bit();

    const persisted = loadPersistedProgress();
    this.bestScore = persisted.bestScore;
    this.highestLevel = persisted.highestLevel;
    this.playerName = loadSavedPlayerName();
    this.leaderboard = loadLeaderboard();
    this.currentRunId = this.createRunId();

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 160);

    // Studio IBL reflections via RoomEnvironment on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Warm key directional sun + cool sky/ground hemisphere fill
    this.sunLight = new THREE.DirectionalLight(0xffd79a, 1.85);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x89b4d9, 0x2d3f22, 0.85);
    this.scene.add(this.hemiLight);

    this.textures = createRetroTextures(this.renderer);
    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    // Pre-allocated pooled pixel particles (zero GC in loop)
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        colorHex: 0xffffff,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.config = getLevelConfig(1);
    this.maze = generateLevelMaze(this.config);
    this.buildLevelScene(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (options?.autostart) {
      this.startNewGame();
    } else {
      this.syncBodyState();
      this.emitHud();
    }

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.drawMinimap();
  }

  public setVirtualInput(partial: Partial<VirtualInputState>): void {
    Object.assign(this.virtualInput, partial);
  }

  private createRunId(): string {
    return `run_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  }

  public setPlayerName(name: string): string {
    const cleaned = savePlayerName(name);
    this.playerName = cleaned;
    this.emitHud();
    return cleaned;
  }

  public saveCurrentRunWithName(rawName: string): { valid: boolean; error?: string } {
    const check = validatePlayerName(rawName);
    if (!check.valid) {
      return { valid: false, error: check.error };
    }
    this.playerName = savePlayerName(check.cleaned);
    this.persistCurrentRunToLeaderboard();
    this.emitHud();
    return { valid: true };
  }

  private persistCurrentRunToLeaderboard(): void {
    if (!this.playerName) return;
    const currentLevelApples = this.maze.apples.filter((a) => a.collected).length;
    this.leaderboard = recordRunScore({
      id: this.currentRunId,
      name: this.playerName,
      score: this.score,
      level: this.level,
      apples: this.runApplesBeforeLevel + currentLevelApples,
    });
  }

  public startNewGame(overrideName?: string): void {
    if (overrideName !== undefined) {
      this.playerName = savePlayerName(overrideName);
    }
    this.audio.unlock();
    this.audio.playMenuClick();
    this.currentRunId = this.createRunId();
    this.runApplesBeforeLevel = 0;
    this.score = 0;
    this.level = 1;
    this.hearts = MAX_HEARTS;
    this.victoryBreakdown = null;
    this.defeatSnapshot = null;
    this.buildLevelScene(1);
    this.enterPlayingState(
      this.playerName
        ? `Courage ${this.playerName}, trouvez Grand-Mère !`
        : "Trouvez la maison de Grand-Mère !",
    );
  }

  public startNextLevel(): void {
    this.audio.unlock();
    this.audio.playMenuClick();
    this.runApplesBeforeLevel += this.maze.apples.filter((a) => a.collected).length;
    this.level += 1;
    this.hearts = MAX_HEARTS;
    this.victoryBreakdown = null;
    this.defeatSnapshot = null;
    if (this.level > this.highestLevel) {
      this.highestLevel = this.level;
      savePersistedProgress(this.bestScore, this.highestLevel);
    }
    this.buildLevelScene(this.level);
    this.enterPlayingState(`Niveau ${this.level} — ${this.config.name}`);
  }

  public restartCurrentLevel(): void {
    this.audio.unlock();
    this.audio.playMenuClick();
    if (this.phase === 'defeat') {
      this.currentRunId = this.createRunId();
      this.runApplesBeforeLevel = 0;
      this.score = 0;
      this.level = 1;
    }
    this.hearts = MAX_HEARTS;
    this.victoryBreakdown = null;
    this.defeatSnapshot = null;
    this.buildLevelScene(this.level);
    this.enterPlayingState(`Niveau ${this.level} — ${this.config.name}`);
  }

  public returnToTitle(): void {
    if (this.score > 0 && this.playerName) {
      this.persistCurrentRunToLeaderboard();
    }
    this.audio.stopMusic();
    this.keys.clear();
    this.phase = 'title';
    this.victoryBreakdown = null;
    this.defeatSnapshot = null;
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.audio.stopMusic();
      this.syncBodyState();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.keys.clear();
      this.audio.startMusic();
      this.syncBodyState();
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    if (this.playerRig) {
      this.playerRig.root.visible = this.cameraMode === 'third';
    }
    this.audio.playMenuClick();
    this.emitHud();
  }

  private enterPlayingState(banner: string): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.keys.clear();
    this.phase = 'playing';
    this.statusBanner = banner;
    this.statusBannerTimer = 2.6;
    this.snapCameraToGameplay();
    this.audio.startMusic();
    this.syncBodyState();
    this.emitHud();
  }

  private syncBodyState(): void {
    const bodyState =
      this.phase === 'victory' || this.phase === 'defeat' ? 'gameover' : this.phase;
    document.body.dataset.state = bodyState;
    document.body.dataset.level = String(this.level);
    document.body.dataset.score = String(this.score);
  }

  private clearLevelGroup(): void {
    this.levelGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (obj.material) {
          obj.material.dispose();
        }
      }
    });
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.appleRigs.clear();
    this.wolfRigs = [];
    this.playerRig = null;
    this.cottageRig = null;
  }

  private buildLevelScene(levelNum: number): void {
    this.clearLevelGroup();

    this.config = getLevelConfig(levelNum);
    this.maze = generateLevelMaze(this.config);
    const { grid, gridSize, cellSize } = this.maze;
    const atmo = this.config.atmosphere;

    // Sky & horizon fog continuity
    this.scene.background = new THREE.Color(atmo.skyHex);
    this.scene.fog = new THREE.FogExp2(atmo.fogHex, atmo.fogDensity);

    this.sunLight.color.setHex(atmo.sunHex);
    this.sunLight.intensity = atmo.sunIntensity;
    this.hemiLight.color.setHex(atmo.hemiSkyHex);
    this.hemiLight.groundColor.setHex(atmo.hemiGroundHex);
    this.hemiLight.intensity = atmo.hemiIntensity;

    const mazeWorldSpan = gridSize * cellSize;
    const shadowExtent = mazeWorldSpan * 0.65;
    this.sunLight.shadow.camera.left = -shadowExtent;
    this.sunLight.shadow.camera.right = shadowExtent;
    this.sunLight.shadow.camera.top = shadowExtent;
    this.sunLight.shadow.camera.bottom = -shadowExtent;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    // 1. Extended outer woodland meadow (prevents floating box in empty void!)
    const meadowMat = new THREE.MeshStandardMaterial({
      map: this.textures.meadowMap,
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
    });
    const meadow = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), meadowMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.y = -0.04;
    meadow.receiveShadow = true;
    this.levelGroup.add(meadow);

    // Count wall vs floor tiles for InstancedMesh batching
    const wallCells: Array<{ col: number; row: number }> = [];
    const pathCells: Array<{ col: number; row: number }> = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c] === 1) wallCells.push({ col: c, row: r });
        else pathCells.push({ col: c, row: r });
      }
    }

    // 2. Cobblestone woodland path tiles (InstancedMesh at y = 0)
    const pathGeo = new THREE.PlaneGeometry(cellSize, cellSize);
    pathGeo.rotateX(-Math.PI / 2);
    const pathMat = new THREE.MeshStandardMaterial({
      map: this.textures.pathMap,
      bumpMap: this.textures.pathBump,
      bumpScale: 0.08,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
    });
    const pathInst = new THREE.InstancedMesh(pathGeo, pathMat, pathCells.length);
    pathInst.receiveShadow = true;
    pathInst.frustumCulled = false;
    pathCells.forEach((cell, idx) => {
      const w = gridToWorld(cell.col, cell.row, gridSize, cellSize);
      _dummy.position.set(w.x, 0, w.z);
      _dummy.rotation.set(0, ((cell.col * 7 + cell.row * 13) % 4) * (Math.PI / 2), 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pathInst.setMatrixAt(idx, _dummy.matrix);
    });
    pathInst.instanceMatrix.needsUpdate = true;
    this.levelGroup.add(pathInst);

    // 3. Thick mossy retro forest hedge walls (InstancedMesh)
    const hedgeHeight = 3.15;
    const hedgeGeo = new THREE.BoxGeometry(cellSize, hedgeHeight, cellSize);
    const hedgeMat = new THREE.MeshStandardMaterial({
      map: this.textures.hedgeMap,
      bumpMap: this.textures.hedgeBump,
      bumpScale: 0.14,
      color: atmo.hedgeTintHex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, wallCells.length);
    hedgeInst.castShadow = !this.isSoftwareGl;
    hedgeInst.receiveShadow = true;
    hedgeInst.frustumCulled = false;

    const treePositions: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];

    wallCells.forEach((cell, idx) => {
      const w = gridToWorld(cell.col, cell.row, gridSize, cellSize);
      const jitter = ((cell.col * 31 + cell.row * 17) % 7) * 0.04;
      const hScale = 0.96 + jitter;
      _dummy.position.set(w.x, (hedgeHeight * hScale) / 2, w.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, hScale, 1);
      _dummy.updateMatrix();
      hedgeInst.setMatrixAt(idx, _dummy.matrix);

      // Crown ~42% of hedges with stylized retro pine trees for silhouette depth
      const hash = (cell.col * 53 + cell.row * 97 + levelNum * 19) % 10;
      if (hash < 4) {
        const sc = 0.86 + (hash * 0.09);
        treePositions.push({
          x: w.x + ((hash % 3) - 1) * 0.45,
          y: hedgeHeight * hScale - 0.15,
          z: w.z + (((hash + 1) % 3) - 1) * 0.45,
          scale: sc,
          tint: hash % 3,
        });
      }
    });
    hedgeInst.instanceMatrix.needsUpdate = true;
    this.levelGroup.add(hedgeInst);

    // 4. Outer natural forest grove ring beyond maze perimeter (so horizon looks rich and natural)
    const outerRadius = (mazeWorldSpan / 2) + 4.5;
    const ringTrees = 48;
    for (let i = 0; i < ringTrees; i++) {
      const angle = (i / ringTrees) * Math.PI * 2;
      const dist = outerRadius + (i % 3) * 4.5 + ((i * 13) % 5) * 0.8;
      treePositions.push({
        x: Math.cos(angle) * dist,
        y: 0,
        z: Math.sin(angle) * dist,
        scale: 1.35 + (i % 4) * 0.22,
        tint: i % 3,
      });
    }

    // Instanced 3-part pine trees (bark trunk + lower cone + upper crown cone)
    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.3, 6);
      const trunkMat = new THREE.MeshStandardMaterial({
        map: this.textures.barkMap,
        color: 0xffffff,
        roughness: 0.92,
      });
      const coneLowGeo = new THREE.ConeGeometry(1.38, 2.35, 7);
      const coneHighGeo = new THREE.ConeGeometry(0.98, 2.0, 7);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.84,
        flatShading: true,
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const lowCones = new THREE.InstancedMesh(coneLowGeo, foliageMat, treePositions.length);
      const highCones = new THREE.InstancedMesh(coneHighGeo, foliageMat, treePositions.length);
      trunks.frustumCulled = false;
      lowCones.frustumCulled = false;
      highCones.frustumCulled = false;

      const basePine = new THREE.Color(atmo.pineTintHex);
      const tintOffsets = [0.9, 1.0, 1.14];

      treePositions.forEach((tp, idx) => {
        _dummy.rotation.set(0, idx * 0.7, 0);

        _dummy.position.set(tp.x, tp.y + 0.65 * tp.scale, tp.z);
        _dummy.scale.setScalar(tp.scale);
        _dummy.updateMatrix();
        trunks.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(tp.x, tp.y + 2.05 * tp.scale, tp.z);
        _dummy.updateMatrix();
        lowCones.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(tp.x, tp.y + 3.4 * tp.scale, tp.z);
        _dummy.updateMatrix();
        highCones.setMatrixAt(idx, _dummy.matrix);

        _color.copy(basePine).multiplyScalar(tintOffsets[tp.tint]);
        lowCones.setColorAt(idx, _color);
        _color.multiplyScalar(1.1);
        highCones.setColorAt(idx, _color);
      });

      trunks.instanceMatrix.needsUpdate = true;
      lowCones.instanceMatrix.needsUpdate = true;
      highCones.instanceMatrix.needsUpdate = true;
      if (lowCones.instanceColor) lowCones.instanceColor.needsUpdate = true;
      if (highCones.instanceColor) highCones.instanceColor.needsUpdate = true;

      this.levelGroup.add(trunks, lowCones, highCones);
    }

    // 5. Cute fairy-tale woodland mushrooms scattered along path edges (InstancedMesh)
    const mushSpots: Array<{ x: number; z: number; scale: number }> = [];
    for (let i = 0; i < pathCells.length; i += 3) {
      const cell = pathCells[i];
      if (
        (cell.col === this.maze.spawn.col && cell.row === this.maze.spawn.row) ||
        (cell.col === this.maze.cottage.col && cell.row === this.maze.cottage.row)
      ) {
        continue;
      }
      const w = gridToWorld(cell.col, cell.row, gridSize, cellSize);
      const cornerX = ((cell.col + cell.row) % 2 === 0 ? 1 : -1) * (cellSize * 0.38);
      const cornerZ = ((cell.col * 3) % 2 === 0 ? 1 : -1) * (cellSize * 0.38);
      mushSpots.push({ x: w.x + cornerX, z: w.z + cornerZ, scale: 0.75 + (i % 3) * 0.18 });
    }
    if (mushSpots.length > 0) {
      const stemMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.22, 6),
        new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.85 }),
        mushSpots.length,
      );
      const capMesh = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.2, 0.18, 7),
        new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.55, flatShading: true }),
        mushSpots.length,
      );
      stemMesh.frustumCulled = false;
      capMesh.frustumCulled = false;
      mushSpots.forEach((m, idx) => {
        _dummy.rotation.set(0, idx, 0);
        _dummy.scale.setScalar(m.scale);
        _dummy.position.set(m.x, 0.11 * m.scale, m.z);
        _dummy.updateMatrix();
        stemMesh.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(m.x, 0.25 * m.scale, m.z);
        _dummy.updateMatrix();
        capMesh.setMatrixAt(idx, _dummy.matrix);
      });
      stemMesh.instanceMatrix.needsUpdate = true;
      capMesh.instanceMatrix.needsUpdate = true;
      this.levelGroup.add(stemMesh, capMesh);
    }

    // 6. Grandmother's Cottage (destination landmark!)
    const cottageWorld = gridToWorld(this.maze.cottage.col, this.maze.cottage.row, gridSize, cellSize);
    this.cottageRig = createGrandmaCottage(this.textures);
    this.cottageRig.root.position.set(cottageWorld.x, 0, cottageWorld.z);
    this.cottageRig.root.rotation.y = this.maze.cottageFacingYaw;
    this.levelGroup.add(this.cottageRig.root);

    // 7. Collectible Apples
    for (const apple of this.maze.apples) {
      const rig = createAppleModel(apple.isGolden, this.textures);
      rig.root.position.set(apple.x, 0, apple.z);
      this.levelGroup.add(rig.root);
      this.appleRigs.set(apple.id, rig);
    }

    // 8. Little Red Riding Hood (Player)
    const spawnWorld = gridToWorld(this.maze.spawn.col, this.maze.spawn.row, gridSize, cellSize);
    this.playerX = spawnWorld.x;
    this.playerZ = spawnWorld.z;
    this.playerYaw = this.maze.spawnYaw;
    this.walkDistance = 0;
    this.lastFootstepDist = 0;

    this.playerRig = createRedRidingHood(this.textures);
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = this.cameraMode === 'third';
    this.levelGroup.add(this.playerRig.root);

    // 9. Wolves (distinct archetypes)
    this.wolves = createWolfEntities(this.maze, this.config);
    this.wolfRigs = this.wolves.map((w) => {
      const rig = createWolfModel(w.archetype, this.textures);
      rig.root.position.set(w.x, 0, w.z);
      rig.root.rotation.y = w.yaw;
      this.levelGroup.add(rig.root);
      return rig;
    });

    // Reset level timers & fog-of-war explored grid
    this.explored = Array.from({ length: gridSize }, () => Array(gridSize).fill(false));
    this.revealAround(this.maze.spawn.col, this.maze.spawn.row, 2);
    this.stamina = 1;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.elapsedSec = 0;
    this.speedBoostTimer = 0;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.wolfDanger = 0;
    this.wolfChasing = false;

    this.drawMinimap();
  }

  private revealAround(col: number, row: number, radius: number): void {
    const size = this.maze.gridSize;
    for (let r = Math.max(0, row - radius); r <= Math.min(size - 1, row + radius); r++) {
      for (let c = Math.max(0, col - radius); c <= Math.min(size - 1, col + radius); c++) {
        this.explored[r][c] = true;
      }
    }
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * spd;
      p.vy = 1.6 + Math.random() * 2.5;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.scale = 0.75 + Math.random() * 0.65;
      p.colorHex = colorHex;
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 7.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.08, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 4, p.life * 6, 0);
      _dummy.scale.setScalar(Math.max(0.01, p.scale * t));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _color.setHex(p.colorHex));
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private snapCameraToGameplay(): void {
    const forwardX = -Math.sin(this.playerYaw);
    const forwardZ = -Math.cos(this.playerYaw);
    if (this.cameraMode === 'first') {
      this.camera.position.set(this.playerX, 1.56, this.playerZ);
      this.camera.lookAt(this.playerX + forwardX * 5, 1.48, this.playerZ + forwardZ * 5);
    } else {
      const desiredDist = this.computeSafeCameraDistance(forwardX, forwardZ, 3.6);
      this.camera.position.set(
        this.playerX - forwardX * desiredDist,
        2.55,
        this.playerZ - forwardZ * desiredDist,
      );
      this.camera.lookAt(this.playerX + forwardX * 3.2, 1.38, this.playerZ + forwardZ * 3.2);
    }
  }

  /** Pulls 3rd-person chase camera forward so it never clips inside a hedge wall */
  private computeSafeCameraDistance(forwardX: number, forwardZ: number, maxDist: number): number {
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const d = (maxDist * i) / steps;
      const cx = this.playerX - forwardX * d;
      const cz = this.playerZ - forwardZ * d;
      if (!hasLineOfSight(this.maze.grid, this.playerX, this.playerZ, cx, cz, this.maze.cellSize)) {
        return Math.max(1.15, (maxDist * (i - 1)) / steps);
      }
    }
    return maxDist;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      // Live World Camera Tour orbiting smoothly over the fairy-tale maze
      this.titleOrbitAngle += dt * 0.18;
      const radius = this.maze.gridSize * this.maze.cellSize * 0.44;
      const cx = Math.cos(this.titleOrbitAngle) * radius;
      const cz = Math.sin(this.titleOrbitAngle) * radius;
      this.camera.position.set(cx, 11.5 + Math.sin(this.titleOrbitAngle * 1.6) * 1.4, cz);
      const cottageW = gridToWorld(
        this.maze.cottage.col,
        this.maze.cottage.row,
        this.maze.gridSize,
        this.maze.cellSize,
      );
      // Look gently between center maze and Grandmother's cottage
      this.camera.lookAt(cottageW.x * 0.3, 1.8, cottageW.z * 0.3);
      return;
    }

    const forwardX = -Math.sin(this.playerYaw);
    const forwardZ = -Math.cos(this.playerYaw);
    const dampAlpha = 1 - Math.exp(-10.5 * dt);

    if (this.cameraMode === 'first') {
      const bob = Math.sin(this.walkDistance * 2.5) * 0.055;
      _camDesired.set(this.playerX, 1.56 + bob, this.playerZ);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-20 * dt));
      _camTarget.set(this.playerX + forwardX * 6, 1.48 + bob * 0.4, this.playerZ + forwardZ * 6);
    } else {
      const safeDist = this.computeSafeCameraDistance(forwardX, forwardZ, 3.6);
      const height = 2.45 + (3.6 - safeDist) * 0.15;
      _camDesired.set(
        this.playerX - forwardX * safeDist,
        height,
        this.playerZ - forwardZ * safeDist,
      );
      this.camera.position.lerp(_camDesired, dampAlpha);
      _camTarget.set(this.playerX + forwardX * 3.0, 1.35, this.playerZ + forwardZ * 3.0);
    }

    // Apply decaying trauma*trauma rotational shake on hits
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      _camTarget.x += (Math.random() * 2 - 1) * shake * 0.45;
      _camTarget.y += (Math.random() * 2 - 1) * shake * 0.35;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    this.camera.lookAt(_camTarget);
  }

  private updateWorldProps(dt: number): void {
    // Animate uncollected apples (bobbing + retro spin)
    for (const apple of this.maze.apples) {
      const rig = this.appleRigs.get(apple.id);
      if (!rig) continue;
      rig.root.visible = !apple.collected;
      if (!apple.collected) {
        const phase = this.totalTime * 2.4 + apple.id * 0.9;
        rig.fruitGroup.position.y = 0.85 + Math.sin(phase) * 0.16;
        rig.fruitGroup.rotation.y += dt * (apple.isGolden ? 2.6 : 1.7);
        if (rig.sparkleRing) {
          const s = 0.9 + Math.sin(phase * 1.5) * 0.14;
          rig.sparkleRing.scale.set(s, s, 1);
        }
      }
    }

    // Animate Grandmother's cottage chimney smoke & beacon pulse
    if (this.cottageRig) {
      this.cottageRig.smokePuffs.forEach((puff, idx) => {
        const cycle = (this.totalTime * 0.55 + idx * 0.25) % 1;
        puff.position.y = 6.35 + cycle * 3.1;
        puff.position.x = 0.95 + Math.sin(cycle * Math.PI * 2 + idx) * 0.32;
        const sc = 0.55 + cycle * 1.1;
        puff.scale.setScalar(sc);
        (puff.material as THREE.MeshStandardMaterial).opacity = (1 - cycle) * 0.65;
      });
      const ringScale = 0.96 + Math.sin(this.totalTime * 3.2) * 0.06;
      this.cottageRig.beaconRing.scale.set(ringScale, ringScale, 1);
      this.cottageRig.beaconBeam.rotation.y += dt * 0.6;
    }

    // Animate wolves visual rigs
    for (let i = 0; i < this.wolves.length; i++) {
      const w = this.wolves[i];
      const rig = this.wolfRigs[i];
      if (!rig) continue;
      rig.root.position.set(w.x, 0, w.z);
      rig.root.rotation.y = w.yaw;

      const legSwing = Math.sin(w.stridePhase) * 0.55;
      rig.legs[0].rotation.x = legSwing;
      rig.legs[1].rotation.x = -legSwing;
      rig.legs[2].rotation.x = -legSwing;
      rig.legs[3].rotation.x = legSwing;
      rig.tail.rotation.z = Math.sin(this.totalTime * 7 + i) * 0.22;

      // Alert/charge telegraph visuals (crouch + bright eye flare + ground ring)
      const isAlert = w.state === 'alert';
      const isCharge = w.state === 'charge';
      rig.body.position.y = isAlert ? -0.14 : Math.abs(Math.sin(w.stridePhase)) * 0.08;
      rig.eyeMaterial.emissiveIntensity = isAlert || isCharge ? 3.2 : w.state === 'chase' ? 2.4 : 1.5;
      const ringMat = rig.alertRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = isAlert ? 0.85 : isCharge ? 0.5 : 0;
      if (isAlert) {
        const pulse = 0.9 + Math.sin(this.totalTime * 22) * 0.14;
        rig.alertRing.scale.set(pulse, pulse, 1);
      }
    }
  }

  private stepGameplay(dt: number): void {
    // Hitstop freeze frame (keeps camera shake & particles ticking while simulation freezes briefly)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.elapsedSec += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.speedBoostTimer > 0) {
      this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) {
        this.statusBanner = null;
      }
    }

    // Read Arrow keys + WASD/ZQSD + virtual D-pad
    const turnLeft =
      this.keys.has('ArrowLeft') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyQ') ||
      this.virtualInput.turnLeft;
    const turnRight =
      this.keys.has('ArrowRight') ||
      this.keys.has('KeyD') ||
      this.virtualInput.turnRight;
    const moveFwd =
      this.keys.has('ArrowUp') ||
      this.keys.has('KeyW') ||
      this.keys.has('KeyZ') ||
      this.virtualInput.forward;
    const moveBack =
      this.keys.has('ArrowDown') ||
      this.keys.has('KeyS') ||
      this.virtualInput.backward;
    const wantsSprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('Space') ||
      this.virtualInput.sprint;

    if (turnLeft) this.playerYaw += PLAYER_TURN_SPEED * dt;
    if (turnRight) this.playerYaw -= PLAYER_TURN_SPEED * dt;

    const moveInput = (moveFwd ? 1 : 0) - (moveBack ? 1 : 0);
    const isSprinting = wantsSprint && moveInput > 0 && this.stamina > 0.06;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 0.36);
    } else {
      this.stamina = Math.min(1, this.stamina + dt * 0.24);
    }

    let speed = PLAYER_BASE_SPEED;
    if (isSprinting) speed *= PLAYER_SPRINT_MULTIPLIER;
    if (this.speedBoostTimer > 0) speed *= PLAYER_BOOST_MULTIPLIER;
    if (moveInput < 0) speed *= 0.68;

    if (moveInput !== 0) {
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const dx = fx * moveInput * speed * dt;
      const dz = fz * moveInput * speed * dt;
      const resolved = resolveGridMovement(
        this.maze.grid,
        this.playerX,
        this.playerZ,
        dx,
        dz,
        PLAYER_RADIUS,
        this.maze.cellSize,
      );
      const movedDist = Math.hypot(resolved.x - this.playerX, resolved.z - this.playerZ);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;
      this.walkDistance += movedDist;

      if (this.walkDistance - this.lastFootstepDist >= 1.55) {
        this.lastFootstepDist = this.walkDistance;
        this.audio.playFootstep(isSprinting);
      }
    }

    // Update Little Red Riding Hood model animation synced strictly to walkDistance
    if (this.playerRig) {
      this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      const stride = Math.sin(this.walkDistance * 2.5);
      const movingFactor = moveInput !== 0 ? 1 : 0;
      this.playerRig.leftLeg.rotation.x = stride * 0.6 * movingFactor;
      this.playerRig.rightLeg.rotation.x = -stride * 0.6 * movingFactor;
      this.playerRig.basketGroup.rotation.x = -stride * 0.3 * movingFactor;
      this.playerRig.body.position.y = Math.abs(stride) * 0.07 * movingFactor;
      this.playerRig.cape.rotation.x = 0.16 + (isSprinting ? 0.24 : 0.1) * movingFactor;

      // Invulnerability visual blink after wolf bite
      if (this.invulnTimer > 0) {
        const flash = Math.floor(this.invulnTimer * 14) % 2 === 0;
        this.playerRig.cloakMaterial.emissive.setHex(flash ? 0xffffff : 0x1f0303);
        this.playerRig.cloakMaterial.emissiveIntensity = flash ? 0.9 : 0.2;
      } else {
        this.playerRig.cloakMaterial.emissive.setHex(0x1f0303);
        this.playerRig.cloakMaterial.emissiveIntensity = 0.2;
      }
    }

    // Reveal fog of war around player cell
    const playerCell = worldToGrid(this.playerX, this.playerZ, this.maze.gridSize, this.maze.cellSize);
    this.revealAround(playerCell.col, playerCell.row, 2);

    // Check apple pickups
    for (const apple of this.maze.apples) {
      if (apple.collected) continue;
      const d = Math.hypot(apple.x - this.playerX, apple.z - this.playerZ);
      if (d < 1.15) {
        apple.collected = true;
        this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
        this.comboTimer = COMBO_WINDOW_SEC;
        const pts = calculateApplePoints(apple.isGolden, this.comboCount);
        this.score += pts;
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          savePersistedProgress(this.bestScore, this.highestLevel);
        }
        if (apple.isGolden) {
          this.speedBoostTimer = 5.0;
          this.statusBanner = `Pomme d'Or ! +${pts} pts · Vitesse boostée`;
          this.statusBannerTimer = 2.4;
          this.spawnParticles(apple.x, 0.9, apple.z, 18, 0xffd23f, 4.4);
        } else {
          if (this.comboCount >= 2) {
            this.statusBanner = `Combo x${Math.min(3, this.comboCount)} ! +${pts} pts`;
            this.statusBannerTimer = 1.6;
          }
          this.spawnParticles(apple.x, 0.9, apple.z, 10, 0xf03e3e, 3.2);
        }
        this.audio.playApplePickup(this.comboCount, apple.isGolden);
        this.syncBodyState();
        this.emitHud();
      }
    }

    // Update wolves & check wolf contact
    const wolfResult = updateWolves(
      this.wolves,
      this.maze,
      this.config,
      { x: this.playerX, z: this.playerZ },
      this.playerYaw,
      dt,
    );
    if (wolfResult.newlyAlerted) {
      this.audio.playWolfHowl();
      this.statusBanner = 'Le loup vous a repérée !';
      this.statusBannerTimer = 1.9;
    }
    this.wolfChasing = wolfResult.anyChasing;
    this.audio.setChaseIntensity(this.wolfChasing);
    this.wolfDanger = Math.max(0, Math.min(1, 1 - (wolfResult.minDistanceToPlayer - 1.5) / 10));

    // Check wolf collision with player
    if (this.invulnTimer <= 0) {
      for (const wolf of this.wolves) {
        const dist = Math.hypot(wolf.x - this.playerX, wolf.z - this.playerZ);
        if (dist < 1.12) {
          this.handlePlayerHurt(wolf);
          break;
        }
      }
    }

    // Check arrival at Grandmother's Cottage!
    const cottageW = gridToWorld(
      this.maze.cottage.col,
      this.maze.cottage.row,
      this.maze.gridSize,
      this.maze.cellSize,
    );
    const distToCottage = Math.hypot(cottageW.x - this.playerX, cottageW.z - this.playerZ);
    if (distToCottage < 2.25) {
      this.handleLevelVictory();
    }
  }

  private handlePlayerHurt(wolf: WolfEntity): void {
    this.hearts = Math.max(0, this.hearts - 1);
    this.hitstopTimer = 0.065;
    this.trauma = 0.88;
    this.invulnTimer = 2.1;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.audio.playHurt();
    this.spawnParticles(this.playerX, 1.0, this.playerZ, 20, 0xff4d4d, 4.8);

    // Directional knockback impulse away from wolf
    const dx = this.playerX - wolf.x;
    const dz = this.playerZ - wolf.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const pushed = resolveGridMovement(
      this.maze.grid,
      this.playerX,
      this.playerZ,
      (dx / len) * 1.4,
      (dz / len) * 1.4,
      PLAYER_RADIUS,
      this.maze.cellSize,
    );
    this.playerX = pushed.x;
    this.playerZ = pushed.z;

    // Brief wolf recovery so it doesn't double-bite immediately
    wolf.state = 'recover';
    wolf.stateTimer = 1.25;

    if (this.hearts <= 0) {
      this.handleDefeat();
    } else {
      this.statusBanner = `Aïe ! Plus que ${this.hearts} ${this.hearts > 1 ? 'vies' : 'vie'} !`;
      this.statusBannerTimer = 2.0;
      this.emitHud();
    }
  }

  private handleLevelVictory(): void {
    this.phase = 'victory';
    this.keys.clear();
    this.audio.stopMusic();
    this.audio.playVictoryFanfare();

    const applesCollected = this.maze.apples.filter((a) => a.collected).length;
    const breakdown = calculateLevelClearBreakdown({
      config: this.config,
      clearTimeSec: this.elapsedSec,
      applesCollected,
      totalApples: this.maze.apples.length,
      heartsRemaining: this.hearts,
      scoreBeforeClear: this.score,
      previousBestScore: this.bestScore,
    });

    this.score = breakdown.cumulativeScore;
    this.bestScore = breakdown.bestScore;
    if (this.level + 1 > this.highestLevel) {
      this.highestLevel = this.level + 1;
    }
    savePersistedProgress(this.bestScore, this.highestLevel);

    this.victoryBreakdown = breakdown;
    this.persistCurrentRunToLeaderboard();
    this.spawnParticles(this.playerX, 1.5, this.playerZ, 28, 0xffd23f, 5.2);
    this.syncBodyState();
    this.emitHud();
  }

  private handleDefeat(): void {
    this.phase = 'defeat';
    this.keys.clear();
    this.audio.stopMusic();
    this.audio.playGameOverJingle();

    const isNewBest = this.score > this.bestScore;
    if (isNewBest) {
      this.bestScore = this.score;
      savePersistedProgress(this.bestScore, this.highestLevel);
    }

    const cottageW = gridToWorld(
      this.maze.cottage.col,
      this.maze.cottage.row,
      this.maze.gridSize,
      this.maze.cellSize,
    );
    this.defeatSnapshot = {
      levelReached: this.level,
      levelName: this.config.name,
      score: this.score,
      bestScore: this.bestScore,
      isNewBest,
      applesCollected: this.maze.apples.filter((a) => a.collected).length,
      totalApples: this.maze.apples.length,
      distanceToCottage: Math.round(Math.hypot(cottageW.x - this.playerX, cottageW.z - this.playerZ)),
    };
    this.persistCurrentRunToLeaderboard();
    this.syncBodyState();
    this.emitHud();
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const size = this.maze.gridSize;
    const cellPx = w / size;

    ctx.fillStyle = '#121814';
    ctx.fillRect(0, 0, w, h);

    // Draw maze cells (fog-of-war explored vs dimmed unexplored)
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const isWall = this.maze.grid[r][c] === 1;
        const seen = this.explored[r]?.[c];
        if (!seen) {
          ctx.fillStyle = '#161f1a';
        } else {
          ctx.fillStyle = isWall ? '#244528' : '#735b43';
        }
        ctx.fillRect(c * cellPx, r * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }

    // Always show Grandmother's Cottage golden beacon on minimap so player can orient
    const cotX = (this.maze.cottage.col + 0.5) * cellPx;
    const cotY = (this.maze.cottage.row + 0.5) * cellPx;
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(cotX - cellPx * 0.38, cotY - cellPx * 0.38, cellPx * 0.76, cellPx * 0.76);
    ctx.fillStyle = '#c4452b';
    ctx.beginPath();
    ctx.moveTo(cotX, cotY - cellPx * 0.52);
    ctx.lineTo(cotX + cellPx * 0.45, cotY - cellPx * 0.1);
    ctx.lineTo(cotX - cellPx * 0.45, cotY - cellPx * 0.1);
    ctx.closePath();
    ctx.fill();

    // Draw apples on explored tiles
    for (const apple of this.maze.apples) {
      if (apple.collected) continue;
      if (!this.explored[apple.row]?.[apple.col]) continue;
      const ax = (apple.col + 0.5) * cellPx;
      const ay = (apple.row + 0.5) * cellPx;
      ctx.fillStyle = apple.isGolden ? '#ffe066' : '#ff4d4d';
      ctx.fillRect(ax - 2, ay - 2, 4, 4);
    }

    // Draw wolves when nearby or in explored sight
    for (const wolf of this.wolves) {
      const dist = Math.hypot(wolf.x - this.playerX, wolf.z - this.playerZ);
      const wc = worldToGrid(wolf.x, wolf.z, size, this.maze.cellSize);
      if (dist < 14 || this.explored[wc.row]?.[wc.col]) {
        const half = (size - 1) / 2;
        const wx = (wolf.x / this.maze.cellSize + half + 0.5) * cellPx;
        const wy = (wolf.z / this.maze.cellSize + half + 0.5) * cellPx;
        ctx.fillStyle = wolf.state === 'chase' || wolf.state === 'charge' ? '#ff2a55' : '#f59f00';
        ctx.beginPath();
        ctx.arc(wx, wy, Math.max(2.8, cellPx * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Little Red Riding Hood directional arrow
    const half = (size - 1) / 2;
    const px = (this.playerX / this.maze.cellSize + half + 0.5) * cellPx;
    const py = (this.playerZ / this.maze.cellSize + half + 0.5) * cellPx;
    const fx = -Math.sin(this.playerYaw);
    const fz = -Math.cos(this.playerYaw);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(fx, -fz));
    ctx.fillStyle = '#ff3b3b';
    ctx.strokeStyle = '#fff8eb';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -cellPx * 0.48);
    ctx.lineTo(cellPx * 0.34, cellPx * 0.34);
    ctx.lineTo(0, cellPx * 0.16);
    ctx.lineTo(-cellPx * 0.34, cellPx * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private emitHud(): void {
    const cottageW = gridToWorld(
      this.maze.cottage.col,
      this.maze.cottage.row,
      this.maze.gridSize,
      this.maze.cellSize,
    );
    const distanceToCottage = Math.round(
      Math.hypot(cottageW.x - this.playerX, cottageW.z - this.playerZ),
    );
    const applesCollected = this.maze.apples.filter((a) => a.collected).length;

    this.onHudUpdate({
      phase: this.phase,
      playerName: this.playerName,
      currentRunId: this.currentRunId,
      leaderboard: this.leaderboard,
      level: this.level,
      levelName: this.config.name,
      score: this.score,
      bestScore: this.bestScore,
      highestLevel: this.highestLevel,
      hearts: this.hearts,
      maxHearts: MAX_HEARTS,
      stamina: this.stamina,
      applesCollected,
      totalApples: this.maze.apples.length,
      comboCount: this.comboCount,
      wolfDanger: this.wolfDanger,
      wolfChasing: this.wolfChasing,
      elapsedSec: Math.floor(this.elapsedSec),
      speedBoostActive: this.speedBoostTimer > 0,
      muted: this.audio.isMuted(),
      cameraMode: this.cameraMode,
      distanceToCottage,
      statusBanner: this.statusBanner,
      victory: this.victoryBreakdown,
      defeat: this.defeatSnapshot,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    // Clamp dt to <= 0.05s to prevent tunneling on tab switches
    const dt = Math.min(rawDt, 0.05);

    this.totalTime += dt;

    if (this.phase === 'playing') {
      this.stepGameplay(dt);
    }

    this.updateWorldProps(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Keep sun shadow camera centered near maze center
    _vecA.set(22, 34, 18);
    this.sunLight.position.copy(_vecA);
    _vecB.set(0, 0, 0);
    this.sunLight.target.position.copy(_vecB);

    this.renderer.render(this.scene, this.camera);

    // Throttle HUD & minimap updates to ~8Hz during active play
    this.hudEmitAccum += dt;
    if (this.phase === 'playing' && this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.drawMinimap();
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  /**
   * Uses requestAnimationFrame on hardware GPUs, and fenceSync afterDraw() pacing
   * on software WebGL (SwiftShader / llvmpipe) so CPU rendering never starves UI/input.
   */
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    ) {
      return;
    }

    const code = e.code;

    // Prevent browser scrolling on arrow keys / space
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    // Start from Title Screen on Enter or Space (only when no modal dialog is open)
    if (
      this.phase === 'title' &&
      (code === 'Enter' || code === 'Space') &&
      !document.querySelector('[role="dialog"]')
    ) {
      this.startNewGame();
      return;
    }

    // One-shot shortcuts (ignore key repeat)
    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') {
        if (this.phase === 'playing' || this.phase === 'paused') {
          this.togglePause();
        }
        return;
      }
      if (code === 'KeyM') {
        this.toggleMute();
        return;
      }
      if (code === 'KeyV' && this.phase === 'playing') {
        this.toggleCameraMode();
        return;
      }
      if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
        this.restartCurrentLevel();
        return;
      }
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.virtualInput.forward = false;
    this.virtualInput.backward = false;
    this.virtualInput.turnLeft = false;
    this.virtualInput.turnRight = false;
    this.virtualInput.sprint = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.handleWindowBlur();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.resizeObserver.disconnect();

    this.audio.dispose();
    this.clearLevelGroup();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.textures.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
