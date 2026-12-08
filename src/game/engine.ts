import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  clampToArena,
  computeDamage,
  computeDeflectDirection,
  evaluateParryWindow,
  isPointInMeleeArc,
} from './combatMath';
import {
  createEnemyModel,
  createHeroModel,
  createStageEnvironment,
  type EnemyRig,
  type HeroRig,
  type StageEnvironment,
} from './models';
import { buildWavePlan, computePlayerStats, STAGES } from './progression';
import type {
  EnemyArchetype,
  GamePhase,
  HudSnapshot,
  PlayerStats,
  RunResult,
  SaveData,
  StageId,
} from './types';

// Pre-allocated scratch math objects (zero GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  colorHex: number;
}

interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  deflected: boolean;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  sourceEnemyId: number;
}

interface SlashArcEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  isZone: boolean;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  rig: EnemyRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  state: 'idle' | 'windup' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  koTimer: number;
  chargeDirX: number;
  chargeDirZ: number;
  orbitSign: number;
  hasToken: boolean;
  attackFired: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (result: RunResult) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

export class BlackGrimoireEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound: SoundEngine;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private stageEnv: StageEnvironment | null = null;
  private hero: HeroRig;

  // Pooled particles (InstancedMesh)
  private readonly MAX_PARTICLES = 180;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Pooled projectiles & slash arcs
  private projectiles: ProjectileEntity[] = [];
  private slashEffects: SlashArcEffect[] = [];
  private sharedCrescentGeo: THREE.BufferGeometry;
  private sharedOrbGeo: THREE.BufferGeometry;
  private sharedZoneGeo: THREE.BufferGeometry;

  // Game & Stage state
  private phase: GamePhase = 'title';
  private stageId: StageId = 0;
  private saveData: SaveData;
  private stats: PlayerStats;

  // Player physics & combat state
  private px = 0;
  private py = 0;
  private pz = 10;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = Math.PI; // Facing toward -Z landmark on spawn
  private grounded = true;
  private coyoteTimer = 0;
  private distWalked = 0;
  private squashY = 1;
  private squashXZ = 1;

  private hp = 120;
  private rage = 0;
  private blackFormTimer = 0;
  private invulnTimer = 0;
  private grimoireOpenTimer = 0;

  // Attack / Combo / Parry / Dash / Zone
  private attackState: 'none' | 'windup' | 'active' | 'recover' = 'none';
  private attackTimer = 0;
  private attackIsHeavy = false;
  private attackDidHit = false;
  private comboStep = 0;
  private comboResetTimer = 0;

  private parryWindowTimer = 0;
  private parryCooldown = 0;
  private parryFlashTimer = 0;

  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 0;
  private dashDirZ = -1;

  private zoneCooldown = 0;

  // Input tracking (held vs justPressed + buffers)
  private keysHeld = new Set<string>();
  private jumpBufferTimer = 0;
  private attackBufferTimer = 0;
  private heavyBufferTimer = 0;
  private dashBufferTimer = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Camera rig
  private camYaw = 0;
  private camPitch = 0.36;
  private camDist = 9.2;
  private camPos = new THREE.Vector3(0, 4.5, 19);
  private camLook = new THREE.Vector3(0, 1.5, 10);
  private trauma = 0;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Wave & Enemies
  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private currentWave = 1;
  private pendingSpawns: Array<{ archetype: EnemyArchetype; timer: number }> = [];
  private waveClearDelay = 0;
  private waveSpeedMult = 1;
  private waveHpMult = 1;
  private score = 0;
  private runGold = 0;
  private runStartElapsed = 0;
  private runTime = 0;
  private parriesLanded = 0;
  private enemiesDefeated = 0;
  private reviveUsed = false;
  private bannerText = '';
  private bannerTimer = 0;

  // Timing & loop
  private hitstopTimer = 0;
  private elapsed = 0;
  private lastFrameMs = 0;
  private frameHandle = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private deathDelayTimer = 0;

  constructor(
    container: HTMLElement,
    initialSave: SaveData,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.saveData = initialSave;
    this.stats = computePlayerStats(initialSave);
    this.sound = sound;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio PBR environment reflection for metallic sword & armor trim
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 260);

    // 3-point lighting with warm key vs cool hemisphere contrast
    this.hemiLight = new THREE.HemisphereLight(0x9bc5f0, 0x3b2f28, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    this.keyLight.shadow.camera.left = -32;
    this.keyLight.shadow.camera.right = 32;
    this.keyLight.shadow.camera.top = 32;
    this.keyLight.shadow.camera.bottom = -32;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x8ea8ff, 0.65);
    rimLight.position.set(-20, 14, -22);
    this.scene.add(rimLight);

    // Hero
    this.hero = createHeroModel(initialSave.equippedSword, initialSave.equippedOutfit);
    this.hero.root.position.set(this.px, 0, this.pz);
    this.pYaw = 0.45;
    this.hero.root.rotation.y = this.pYaw;
    this.scene.add(this.hero.root);

    // Pooled Particles
    const pGeo = new THREE.OctahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.MAX_PARTICLES * 3), 3);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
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
        size: 0,
        colorHex: 0xffffff,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.sharedCrescentGeo = new THREE.RingGeometry(0.75, 1.55, 16, 1, -Math.PI * 0.42, Math.PI * 0.84);
    this.sharedCrescentGeo.rotateX(-Math.PI / 2);
    this.sharedOrbGeo = new THREE.IcosahedronGeometry(0.42, 1);
    this.sharedZoneGeo = new THREE.RingGeometry(0.5, 1.0, 32);
    this.sharedZoneGeo.rotateX(-Math.PI / 2);

    this.loadStageEnvironment(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private loadStageEnvironment(stageId: StageId): void {
    if (this.stageEnv) {
      this.scene.remove(this.stageEnv.group);
      this.stageEnv.dispose();
    }
    this.stageId = stageId;
    const cfg = STAGES[stageId];
    this.scene.background = new THREE.Color(cfg.skyColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, stageId === 2 ? 0.015 : 0.011);
    this.keyLight.color.setHex(stageId === 2 ? 0xffc2d1 : stageId === 1 ? 0xffe4b8 : 0xfff3d9);
    this.hemiLight.color.setHex(stageId === 2 ? 0x7b5299 : 0x9bc5f0);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stageEnv = createStageEnvironment(stageId, maxAniso);
    this.scene.add(this.stageEnv.group);
  }

  public previewStage(stageId: StageId): void {
    if (this.stageId !== stageId) {
      this.loadStageEnvironment(stageId);
    }
  }

  public updateSaveData(save: SaveData): void {
    this.saveData = save;
    this.stats = computePlayerStats(save);
    this.hero.applyEquipment(save.equippedSword, save.equippedOutfit);
  }

  public startStage(stageId: StageId, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.sound.unlock();
    }
    this.loadStageEnvironment(stageId);
    this.clearEntities();

    this.stats = computePlayerStats(this.saveData);
    this.hp = this.stats.maxHp;
    this.rage = 25;
    this.blackFormTimer = 0;
    this.hero.setBlackForm(false);
    this.invulnTimer = 0.6;
    this.grimoireOpenTimer = 0.8;

    this.px = 0;
    this.py = 0;
    this.pz = 10;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pYaw = Math.PI; // Facing -Z landmark
    this.grounded = true;
    this.camYaw = 0;
    this.camPitch = 0.34;
    this.camPos.set(0, 5.2, 19);
    this.camLook.set(0, 1.6, 8);

    this.attackState = 'none';
    this.attackTimer = 0;
    this.comboStep = 0;
    this.parryWindowTimer = 0;
    this.parryCooldown = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.zoneCooldown = 0;
    this.deathDelayTimer = 0;

    this.score = 0;
    this.runGold = 0;
    this.runTime = 0;
    this.runStartElapsed = this.elapsed;
    this.parriesLanded = 0;
    this.enemiesDefeated = 0;
    this.reviveUsed = false;

    this.keysHeld.clear();
    this.beginWave(1);
    this.setPhase('playing', fromUserGesture);
    this.emitHud();
  }

  public setPhase(next: GamePhase, allowAudioStart = true): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      this.keysHeld.clear();
      this.sound.stopBgm();
    } else if (allowAudioStart) {
      this.sound.startBgm();
    }
    this.callbacks.onPhaseChange(next);
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.lastFrameMs = performance.now();
      this.setPhase('playing');
    }
  }

  public returnToTitle(): void {
    this.clearEntities();
    this.px = 0;
    this.py = 0;
    this.pz = 10;
    this.pYaw = 0.45;
    this.hero.root.position.set(0, 0, 10);
    this.hero.root.rotation.y = this.pYaw;
    this.hero.setBlackForm(false);
    this.setPhase('title');
  }

  public revivePlayer(): void {
    if (this.reviveUsed) return;
    this.reviveUsed = true;
    this.deathDelayTimer = 0;
    this.hp = Math.round(this.stats.maxHp * 0.65);
    this.invulnTimer = 2.0;
    this.rage = Math.min(100, this.rage + 50);
    this.triggerZoneBurst(true);
    this.setPhase('playing');
    this.emitHud();
  }

  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = nx;
    this.touchMoveY = ny;
  }

  public triggerTouchAction(action: 'attack' | 'parry' | 'dash' | 'zone' | 'transform' | 'jump'): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (action === 'attack') this.attackBufferTimer = 0.14;
    else if (action === 'parry') this.heavyBufferTimer = 0.14;
    else if (action === 'dash') this.dashBufferTimer = 0.14;
    else if (action === 'jump') this.jumpBufferTimer = 0.14;
    else if (action === 'zone') this.tryZoneSkill();
    else if (action === 'transform') this.tryBlackForm();
  }

  private beginWave(waveNum: number): void {
    const plan = buildWavePlan(this.stageId, waveNum);
    this.currentWave = waveNum;
    this.waveSpeedMult = plan.speedMultiplier;
    this.waveHpMult = plan.hpMultiplier;
    this.pendingSpawns = plan.enemies.map((e) => ({ archetype: e.archetype, timer: e.delay }));
    this.waveClearDelay = 0;

    this.bannerText = plan.isBossWave
      ? `تحذير الزعيم: ${STAGES[this.stageId].bossNameAr}`
      : `الموجة ${waveNum} من ${STAGES[this.stageId].wavesCount}`;
    this.bannerTimer = 2.6;
  }

  private clearEntities(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
    for (const s of this.slashEffects) {
      this.scene.remove(s.mesh);
    }
    this.slashEffects = [];
    this.pendingSpawns = [];
  }

  private spawnEnemy(archetype: EnemyArchetype): void {
    const rig = createEnemyModel(archetype);
    const angle = Math.random() * Math.PI * 2;
    const dist = archetype === 'boss' ? 18 : 14 + Math.random() * 10;
    const clamped = clampToArena(
      { x: Math.cos(angle) * dist, z: Math.sin(angle) * dist },
      STAGES[this.stageId].arenaRadius,
      2.0,
    );

    const baseHp =
      archetype === 'boss' ? 420 : archetype === 'charger' ? 105 : archetype === 'mage' ? 68 : 78;
    const baseSpeed =
      archetype === 'boss' ? 4.4 : archetype === 'charger' ? 4.2 : archetype === 'mage' ? 4.8 : 6.4;
    const baseDmg =
      archetype === 'boss' ? 24 : archetype === 'charger' ? 18 : archetype === 'mage' ? 15 : 13;
    const radius = archetype === 'boss' ? 1.55 : archetype === 'charger' ? 1.05 : 0.85;

    rig.root.position.set(clamped.x, 0, clamped.z);
    this.scene.add(rig.root);

    this.enemies.push({
      id: this.nextEnemyId++,
      archetype,
      rig,
      x: clamped.x,
      z: clamped.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      hp: Math.round(baseHp * this.waveHpMult),
      maxHp: Math.round(baseHp * this.waveHpMult),
      speed: baseSpeed * this.waveSpeedMult,
      damage: Math.round(baseDmg * (1 + this.stageId * 0.2)),
      radius,
      state: 'idle',
      stateTimer: 0,
      attackCooldown: 0.7 + Math.random() * 0.9,
      hitFlashTimer: 0,
      koTimer: 0,
      chargeDirX: 0,
      chargeDirZ: 1,
      orbitSign: Math.random() > 0.5 ? 1 : -1,
      hasToken: false,
      attackFired: false,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 6,
    size = 1.0,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const up = (Math.random() * 0.75 + 0.25) * speed;
      const horiz = (0.3 + Math.random() * 0.9) * speed;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(a) * horiz;
      slot.vy = up;
      slot.vz = Math.sin(a) * horiz;
      slot.maxLife = 0.28 + Math.random() * 0.34;
      slot.life = slot.maxLife;
      slot.size = size * (0.7 + Math.random() * 0.7);
      slot.colorHex = colorHex;
    }
  }

  private spawnSlashArc(x: number, y: number, z: number, yaw: number, scale: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedCrescentGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw - Math.PI / 2;
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.slashEffects.push({ mesh, life: 0.22, maxLife: 0.22, isZone: false });
  }

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    speed: number,
    damage: number,
    colorHex: number,
    sourceEnemyId = 0,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(fromPlayer ? this.sharedCrescentGeo : this.sharedOrbGeo, mat);
    mesh.position.set(x, y, z);
    if (fromPlayer) {
      mesh.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
      mesh.scale.setScalar(1.25);
    }
    this.scene.add(mesh);

    this.projectiles.push({
      active: true,
      fromPlayer,
      deflected: false,
      mesh,
      x,
      y,
      z,
      vx: dx * speed,
      vz: dz * speed,
      damage,
      radius: fromPlayer ? 1.35 : 0.65,
      life: 2.3,
      sourceEnemyId,
    });
  }

  private tryZoneSkill(): void {
    if (this.zoneCooldown > 0 || this.deathDelayTimer > 0) return;
    this.zoneCooldown = 7.0;
    this.triggerZoneBurst(false);
  }

  private triggerZoneBurst(freeReviveBurst: boolean): void {
    this.sound.playZoneExplosion();
    this.grimoireOpenTimer = 1.2;
    this.trauma = Math.min(1, this.trauma + 0.75);
    this.hitstopTimer = 0.055;

    const mat = new THREE.MeshBasicMaterial({
      color: this.blackFormTimer > 0 ? 0xff1f4b : 0xd92638,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.sharedZoneGeo, mat);
    ring.position.set(this.px, 0.25, this.pz);
    this.scene.add(ring);
    this.slashEffects.push({ mesh: ring, life: 0.42, maxLife: 0.42, isZone: true });

    this.spawnParticles(this.px, 1.1, this.pz, 28, 0xff2247, 13, 1.45);

    const zoneRadius = 9.5;
    const zoneDmg = freeReviveBurst ? 45 : Math.round(this.stats.heavyDamage * (this.blackFormTimer > 0 ? 1.85 : 1.35));

    // Destroy enemy projectiles inside zone
    for (const proj of this.projectiles) {
      if (!proj.fromPlayer && Math.hypot(proj.x - this.px, proj.z - this.pz) <= zoneRadius) {
        proj.active = false;
        this.spawnParticles(proj.x, proj.y, proj.z, 6, 0xff3b5c, 5, 0.9);
      }
    }

    // Damage & knock back enemies
    for (const enemy of this.enemies) {
      if (enemy.state === 'ko') continue;
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= zoneRadius) {
        const nx = dist > 0.01 ? dx / dist : 0;
        const nz = dist > 0.01 ? dz / dist : 1;
        this.damageEnemy(enemy, zoneDmg, nx * 16, nz * 16, true);
      }
    }
  }

  private tryBlackForm(): void {
    if (this.blackFormTimer > 0 || this.rage < 100 || this.deathDelayTimer > 0) return;
    this.rage = 0;
    this.blackFormTimer = 15.0;
    this.hero.setBlackForm(true);
    this.sound.playTransform();
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstopTimer = 0.06;
    this.grimoireOpenTimer = 1.5;
    this.bannerText = 'تحول العدم الأسود!';
    this.bannerTimer = 2.0;
    this.spawnParticles(this.px, 1.2, this.pz, 26, 0x1a0b14, 11, 1.5);
    this.spawnParticles(this.px, 1.2, this.pz, 18, 0xff2247, 9, 1.2);
    this.emitHud();
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    kbX: number,
    kbZ: number,
    heavy: boolean,
  ): void {
    if (enemy.state === 'ko') return;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlashTimer = 0.075;
    enemy.vx += kbX;
    enemy.vz += kbZ;

    this.rage = Math.min(100, this.rage + (heavy ? 12 : 7));
    this.sound.playHit(heavy);
    this.spawnParticles(enemy.x, 1.1, enemy.z, heavy ? 16 : 8, heavy ? 0xff2247 : 0xfacc15, 7, heavy ? 1.2 : 0.9);

    if (heavy) {
      this.trauma = Math.min(1, this.trauma + 0.35);
      this.hitstopTimer = 0.042;
    }

    if (enemy.hp <= 0) {
      enemy.state = 'ko';
      enemy.koTimer = 0.36;
      enemy.hasToken = false;
      enemy.rig.telegraphRing.visible = false;
      this.enemiesDefeated++;
      const pts = enemy.archetype === 'boss' ? 500 : enemy.archetype === 'charger' ? 140 : 100;
      const goldGain = enemy.archetype === 'boss' ? 45 : enemy.archetype === 'charger' ? 14 : 9;
      this.score += pts * (this.blackFormTimer > 0 ? 2 : 1);
      this.runGold += goldGain;
      this.hitstopTimer = 0.055;
      this.trauma = Math.min(1, this.trauma + 0.4);
      this.spawnParticles(enemy.x, 1.1, enemy.z, 20, 0x9f1239, 9, 1.3);
    }
  }

  private damagePlayer(dmg: number, kbX: number, kbZ: number): void {
    if (this.invulnTimer > 0 || this.dashTimer > 0 || this.deathDelayTimer > 0) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnTimer = 0.55;
    this.pvx += kbX;
    this.pvz += kbZ;
    this.rage = Math.min(100, this.rage + 10);
    this.trauma = Math.min(1, this.trauma + 0.52);
    this.sound.playHit(true);
    this.spawnParticles(this.px, 1.1, this.pz, 14, 0xef4444, 7, 1.1);

    if (this.hp <= 0) {
      this.deathDelayTimer = 0.55;
      this.sound.playDefeat();
    }
  }

  private finishRun(victory: boolean): void {
    const cfg = STAGES[this.stageId];
    const clearTimeSeconds = Math.max(1, Math.round(this.runTime));
    const goldEarned = this.runGold + (victory ? cfg.rewardGold : Math.round(cfg.rewardGold * 0.2));
    const xpEarned = victory ? cfg.rewardXp : Math.round(cfg.rewardXp * 0.25);

    const boss = this.enemies.find((e) => e.archetype === 'boss');
    const bossHpRemainingPct = boss ? Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100) : 0;

    if (victory) {
      this.sound.playVictory();
    }

    this.setPhase('gameover');
    this.callbacks.onRunEnd({
      victory,
      stageId: this.stageId,
      stageNameAr: cfg.nameAr,
      score: this.score,
      bestScore: Math.max(this.saveData.bestScore, this.score),
      waveReached: this.currentWave,
      totalWaves: cfg.wavesCount,
      goldEarned,
      xpEarned,
      clearTimeSeconds,
      parriesLanded: this.parriesLanded,
      enemiesDefeated: this.enemiesDefeated,
      bossHpRemainingPct,
      reviveAvailable: !victory && !this.reviveUsed,
      goldDoubled: false,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameHandle = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameHandle = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameHandle = window.setTimeout(cb, 80);
      }
    };
    this.frameHandle = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.stageEnv) {
      for (const fn of this.stageEnv.animatedProps) {
        fn(this.elapsed);
      }
    }

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    }

    this.updateEffectsAndParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateTitleCamera(dt: number): void {
    const orbitAngle = -0.32 + Math.sin(this.elapsed * 0.25) * 0.28;
    const targetCamX = Math.sin(orbitAngle) * 9.5;
    const targetCamZ = 14.5 + Math.cos(orbitAngle) * 4.5;
    _v1.set(targetCamX, 3.6 + Math.sin(this.elapsed * 0.5) * 0.35, targetCamZ);
    this.camPos.lerp(_v1, 1 - Math.exp(-3.5 * dt));
    _v2.set(-2.5, 2.5, -2);
    this.camLook.lerp(_v2, 1 - Math.exp(-3.5 * dt));

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Subtle idle breathing & floating grimoire
    this.hero.grimoireRoot.position.y = 1.45 + Math.sin(this.elapsed * 2.4) * 0.1;
    this.hero.grimoireRoot.rotation.y = Math.sin(this.elapsed * 1.2) * 0.22;
  }

  private updatePlaying(dt: number): void {
    if (this.deathDelayTimer > 0) {
      this.deathDelayTimer -= dt;
      this.hero.bodyPivot.rotation.x = THREE.MathUtils.damp(this.hero.bodyPivot.rotation.x, -1.35, 10, dt);
      this.updateCamera(dt);
      if (this.deathDelayTimer <= 0) {
        this.hero.bodyPivot.rotation.x = 0;
        this.finishRun(false);
      }
      return;
    }

    this.runTime += dt;

    // Hitstop pauses gameplay simulation while camera shake/particles continue
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    // Cooldowns & timers
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
    this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.zoneCooldown = Math.max(0, this.zoneCooldown - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    this.grimoireOpenTimer = Math.max(0, this.grimoireOpenTimer - dt);
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt);
    this.heavyBufferTimer = Math.max(0, this.heavyBufferTimer - dt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);

    if (this.comboResetTimer <= 0) this.comboStep = 0;

    if (this.blackFormTimer > 0) {
      this.blackFormTimer = Math.max(0, this.blackFormTimer - dt);
      this.hero.wingGroup.rotation.y = Math.sin(this.elapsed * 14) * 0.25;
      this.hero.auraRing.rotation.z = this.elapsed * 3.5;
      if (this.blackFormTimer <= 0) {
        this.hero.setBlackForm(false);
      }
    }

    this.updatePlayerMovement(dt);
    this.updatePlayerCombat(dt);
    this.updateWaveSpawner(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(dt: number): void {
    // Camera-relative movement direction
    let inX = (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0);
    let inZ = (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0) -
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0);

    inX += this.touchMoveX;
    inZ += this.touchMoveY;

    const len = Math.hypot(inX, inZ);
    if (len > 1) {
      inX /= len;
      inZ /= len;
    }

    const sinCam = Math.sin(this.camYaw);
    const cosCam = Math.cos(this.camYaw);
    const worldDirX = inX * cosCam + inZ * sinCam;
    const worldDirZ = -inX * sinCam + inZ * cosCam;

    const blackSpeedMult = this.blackFormTimer > 0 ? 1.32 : 1.0;

    // Dash trigger
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = 0.22;
      this.dashCooldown = 1.05;
      if (len > 0.1) {
        this.dashDirX = worldDirX;
        this.dashDirZ = worldDirZ;
        const dLen = Math.hypot(this.dashDirX, this.dashDirZ) || 1;
        this.dashDirX /= dLen;
        this.dashDirZ /= dLen;
      } else {
        this.dashDirX = Math.sin(this.pYaw);
        this.dashDirZ = Math.cos(this.pYaw);
      }
      this.pYaw = Math.atan2(this.dashDirX, this.dashDirZ);
      this.sound.playDash();
      this.spawnParticles(this.px, 0.7, this.pz, 10, this.blackFormTimer > 0 ? 0xff2247 : 0xe2e8f0, 6, 1.0);
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashDirX * this.stats.dashSpeed * blackSpeedMult * dt;
      this.pz += this.dashDirZ * this.stats.dashSpeed * blackSpeedMult * dt;
    } else {
      const moveScale = this.attackState === 'active' ? 0.45 : 1.0;
      const spd = this.stats.moveSpeed * blackSpeedMult * moveScale;
      this.px += (worldDirX * spd + this.pvx) * dt;
      this.pz += (worldDirZ * spd + this.pvz) * dt;

      if (len > 0.08) {
        const targetYaw = Math.atan2(worldDirX, worldDirZ);
        let diff = targetYaw - this.pYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.pYaw += diff * (1 - Math.exp(-14 * dt));
        this.distWalked += spd * dt;
      }
    }

    this.pvx *= Math.exp(-9 * dt);
    this.pvz *= Math.exp(-9 * dt);

    // Coyote time & jump
    if (this.grounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.pvy = 11.8;
      this.squashY = 1.2;
      this.squashXZ = 0.85;
      this.sound.playDash();
    }

    if (!this.grounded) {
      this.pvy -= 28 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pvy = 0;
        this.grounded = true;
        this.squashY = 0.78;
        this.squashXZ = 1.2;
        this.spawnParticles(this.px, 0.1, this.pz, 5, 0xa8a29e, 3, 0.7);
      }
    }

    // Clamp to arena & collide with props
    const cfg = STAGES[this.stageId];
    const clamped = clampToArena({ x: this.px, z: this.pz }, cfg.arenaRadius, 1.3);
    this.px = clamped.x;
    this.pz = clamped.z;

    if (this.stageEnv) {
      for (const col of this.stageEnv.colliders) {
        const dx = this.px - col.x;
        const dz = this.pz - col.z;
        const d = Math.hypot(dx, dz);
        const minD = col.radius + 0.65;
        if (d < minD && d > 0.001) {
          this.px = col.x + (dx / d) * minD;
          this.pz = col.z + (dz / d) * minD;
        }
      }
    }

    // Visual transforms & gait sync
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.squashXZ = THREE.MathUtils.damp(this.squashXZ, 1, 14, dt);

    this.hero.root.position.set(this.px, 0, this.pz);
    this.hero.bodyPivot.position.y = this.py;
    this.hero.bodyPivot.scale.set(this.squashXZ, this.squashY, this.squashXZ);
    this.hero.root.rotation.y = this.pYaw;

    // Contact shadow stays grounded
    this.hero.contactShadow.scale.setScalar(Math.max(0.5, 1 - this.py * 0.15));

    // Distance-synced leg stride
    const stride = len > 0.08 && this.grounded ? Math.sin(this.distWalked * 2.6) * 0.65 : 0;
    this.hero.leftLeg.rotation.x = THREE.MathUtils.damp(this.hero.leftLeg.rotation.x, stride, 16, dt);
    this.hero.rightLeg.rotation.x = THREE.MathUtils.damp(this.hero.rightLeg.rotation.x, -stride, 16, dt);

    // Floating Grimoire animation
    const openTarget = this.grimoireOpenTimer > 0 ? 0.65 : 0.12;
    this.hero.grimoireLeftCover.rotation.y = THREE.MathUtils.damp(this.hero.grimoireLeftCover.rotation.y, openTarget, 12, dt);
    this.hero.grimoireRightCover.rotation.y = THREE.MathUtils.damp(this.hero.grimoireRightCover.rotation.y, -openTarget, 12, dt);
    this.hero.grimoireRoot.position.y = 1.48 + Math.sin(this.elapsed * 3.2) * 0.09;
    this.hero.grimoireRoot.rotation.y = Math.sin(this.elapsed * 1.4) * 0.18;
  }

  private updatePlayerCombat(dt: number): void {
    // Start new attack if idle or near end of recovery
    if (this.attackState === 'none' || (this.attackState === 'recover' && this.attackTimer <= 0.06)) {
      if (this.heavyBufferTimer > 0 && this.parryCooldown <= 0) {
        this.heavyBufferTimer = 0;
        this.attackIsHeavy = true;
        this.attackState = 'windup';
        this.attackTimer = 0.07;
        this.attackDidHit = false;
        this.parryWindowTimer = 0.3;
        this.parryCooldown = 0.75;
        this.grimoireOpenTimer = 0.9;
        this.sound.playHeavyCleave();
      } else if (this.attackBufferTimer > 0) {
        this.attackBufferTimer = 0;
        this.attackIsHeavy = false;
        this.attackState = 'windup';
        this.attackTimer = 0.05;
        this.attackDidHit = false;
        this.comboStep = (this.comboStep + 1) % 3;
        this.comboResetTimer = 0.9;
        this.grimoireOpenTimer = 0.7;
        this.sound.playSlash(this.comboStep, this.blackFormTimer > 0);
      }
    }

    // Active Parry Check during parry window against incoming enemy projectiles
    if (this.parryWindowTimer > 0) {
      for (const proj of this.projectiles) {
        if (!proj.active || proj.fromPlayer) continue;
        const dist = Math.hypot(proj.x - this.px, proj.z - this.pz);
        if (evaluateParryWindow(this.parryWindowTimer, dist, 3.6)) {
          proj.fromPlayer = true;
          proj.deflected = true;
          proj.damage = Math.round(proj.damage * 2.6 + this.stats.attackDamage * 0.8);
          proj.life = 2.0;

          const srcEnemy = this.enemies.find((e) => e.id === proj.sourceEnemyId && e.state !== 'ko');
          const dir = computeDeflectDirection(
            { x: this.px, z: this.pz },
            srcEnemy ? { x: srcEnemy.x, z: srcEnemy.z } : null,
            { x: Math.sin(this.pYaw), z: Math.cos(this.pYaw) },
          );
          const spd = 28;
          proj.vx = dir.x * spd;
          proj.vz = dir.z * spd;
          (proj.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xff2247);

          this.parriesLanded++;
          this.parryFlashTimer = 0.45;
          this.rage = Math.min(100, this.rage + 24);
          if (this.stats.parryHeal > 0) {
            this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.parryHeal);
          }
          this.score += 180;
          this.hitstopTimer = 0.065;
          this.trauma = Math.min(1, this.trauma + 0.5);
          this.sound.playParry();
          this.spawnParticles(proj.x, proj.y, proj.z, 22, 0xfbbf24, 10, 1.3);
        }
      }
    }

    if (this.attackState === 'windup') {
      this.attackTimer -= dt;
      this.hero.rightArm.rotation.x = THREE.MathUtils.damp(this.hero.rightArm.rotation.x, -1.65, 22, dt);
      if (this.attackTimer <= 0) {
        this.attackState = 'active';
        this.attackTimer = this.attackIsHeavy ? 0.16 : 0.12;
      }
    } else if (this.attackState === 'active') {
      this.attackTimer -= dt;
      this.hero.rightArm.rotation.x = THREE.MathUtils.damp(this.hero.rightArm.rotation.x, 0.95, 28, dt);
      this.hero.torso.rotation.y = this.comboStep === 1 ? -0.45 : 0.45;

      if (!this.attackDidHit) {
        this.attackDidHit = true;
        const fx = Math.sin(this.pYaw);
        const fz = Math.cos(this.pYaw);

        // Lunge slightly forward
        this.pvx += fx * (this.attackIsHeavy ? 7.5 : 4.5);
        this.pvz += fz * (this.attackIsHeavy ? 7.5 : 4.5);

        const arcHex = this.blackFormTimer > 0 ? 0xff1f4b : this.attackIsHeavy ? 0xf43f5e : 0xd92638;
        this.spawnSlashArc(
          this.px + fx * 1.4,
          1.15,
          this.pz + fz * 1.4,
          this.pYaw,
          this.attackIsHeavy ? 2.1 : 1.5,
          arcHex,
        );

        // Launch Anti-Magic Slash Projectile wave!
        const projDmg = computeDamage(this.stats.attackDamage * 0.72, this.blackFormTimer > 0, this.comboStep, false);
        this.spawnProjectile(
          true,
          this.px + fx * 1.2,
          1.15,
          this.pz + fz * 1.2,
          fx,
          fz,
          24,
          projDmg,
          arcHex,
        );

        // Melee arc hit detection
        const meleeDmg = computeDamage(this.stats.attackDamage, this.blackFormTimer > 0, this.comboStep, this.attackIsHeavy);
        const range = this.stats.arcRange + (this.attackIsHeavy ? 1.1 : 0) + (this.blackFormTimer > 0 ? 0.7 : 0);

        for (const enemy of this.enemies) {
          if (enemy.state === 'ko') continue;
          if (isPointInMeleeArc({ x: this.px, z: this.pz }, { x: fx, z: fz }, { x: enemy.x, z: enemy.z }, range + enemy.radius, -0.1)) {
            const kb = this.attackIsHeavy ? 12 : 6.5;
            this.damageEnemy(enemy, meleeDmg, fx * kb, fz * kb, this.attackIsHeavy);
          }
        }

        // Heavy cleave also shatters enemy magic orbs in front
        if (this.attackIsHeavy) {
          for (const proj of this.projectiles) {
            if (!proj.fromPlayer && Math.hypot(proj.x - (this.px + fx * 1.6), proj.z - (this.pz + fz * 1.6)) <= 2.6) {
              proj.active = false;
              this.spawnParticles(proj.x, proj.y, proj.z, 8, 0xff2247, 5, 0.9);
            }
          }
        }
      }

      if (this.attackTimer <= 0) {
        this.attackState = 'recover';
        this.attackTimer = this.attackIsHeavy ? 0.22 : 0.14;
      }
    } else if (this.attackState === 'recover') {
      this.attackTimer -= dt;
      this.hero.rightArm.rotation.x = THREE.MathUtils.damp(this.hero.rightArm.rotation.x, -0.15, 14, dt);
      this.hero.torso.rotation.y = THREE.MathUtils.damp(this.hero.torso.rotation.y, 0, 14, dt);
      if (this.attackTimer <= 0) {
        this.attackState = 'none';
      }
    } else {
      this.hero.rightArm.rotation.x = THREE.MathUtils.damp(this.hero.rightArm.rotation.x, -0.25, 10, dt);
      this.hero.torso.rotation.y = THREE.MathUtils.damp(this.hero.torso.rotation.y, 0, 10, dt);
    }
  }

  private updateWaveSpawner(dt: number): void {
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      this.pendingSpawns[i].timer -= dt;
      if (this.pendingSpawns[i].timer <= 0) {
        const item = this.pendingSpawns.splice(i, 1)[0];
        this.spawnEnemy(item.archetype);
      }
    }

    const aliveCount = this.enemies.filter((e) => e.state !== 'ko').length;
    if (this.pendingSpawns.length === 0 && aliveCount === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.1) {
        const totalWaves = STAGES[this.stageId].wavesCount;
        if (this.currentWave >= totalWaves) {
          this.finishRun(true);
        } else {
          this.hp = Math.min(this.stats.maxHp, this.hp + 18);
          this.beginWave(this.currentWave + 1);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const cfg = STAGES[this.stageId];
    let activeAttackers = this.enemies.filter((e) => e.hasToken && e.state !== 'ko').length;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const flashOn = e.hitFlashTimer > 0;
        for (const fm of e.rig.flashMaterials) {
          fm.mat.emissive.setHex(flashOn ? 0xffffff : fm.baseEmissive);
          fm.mat.emissiveIntensity = flashOn ? 0.9 : 0.45;
        }
      }

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.vx *= Math.exp(-7 * dt);
        e.vz *= Math.exp(-7 * dt);
        const p = Math.max(0, e.koTimer / 0.36);
        e.rig.bodyPivot.scale.setScalar(p);
        e.rig.bodyPivot.rotation.x = (1 - p) * -1.4;
        e.rig.root.position.set(e.x, 0, e.z);
        if (e.koTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.state === 'idle') {
        e.yaw = Math.atan2(dirX, dirZ);

        // Distinct Movement Policies per Archetype!
        if (e.archetype === 'beast') {
          // Swarmer / Stalker: closes distance directly with slight flank weave
          const weave = Math.sin(this.elapsed * 3 + e.id) * 0.25;
          e.x += (dirX - dirZ * weave) * e.speed * dt;
          e.z += (dirZ + dirX * weave) * e.speed * dt;
          if (dist < 4.2 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.state = 'windup';
            e.stateTimer = 0.42;
            e.hasToken = true;
            e.attackFired = false;
            activeAttackers++;
            e.chargeDirX = dirX;
            e.chargeDirZ = dirZ;
          }
        } else if (e.archetype === 'mage') {
          // Ranged Kiter: maintains 11-16m ring, strafes sideways
          if (dist < 10) {
            e.x -= dirX * e.speed * 0.85 * dt;
            e.z -= dirZ * e.speed * 0.85 * dt;
          } else if (dist > 16) {
            e.x += dirX * e.speed * dt;
            e.z += dirZ * e.speed * dt;
          } else {
            e.x += -dirZ * e.orbitSign * e.speed * 0.7 * dt;
            e.z += dirX * e.orbitSign * e.speed * 0.7 * dt;
          }
          if (dist < 22 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.state = 'windup';
            e.stateTimer = 0.62;
            e.hasToken = true;
            e.attackFired = false;
            activeAttackers++;
            this.sound.playEnemyCast();
          }
        } else if (e.archetype === 'charger') {
          // Heavy Line-of-Sight Charger: advances steadily, then winds up a fast straight rush
          e.x += dirX * e.speed * 0.75 * dt;
          e.z += dirZ * e.speed * 0.75 * dt;
          if (dist < 12 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.state = 'windup';
            e.stateTimer = 0.65;
            e.hasToken = true;
            e.attackFired = false;
            activeAttackers++;
            e.chargeDirX = dirX;
            e.chargeDirZ = dirZ;
          }
        } else {
          // Stage Boss: closes to mid-range, alternates barrage & heavy lunge
          if (dist > 7.5) {
            e.x += dirX * e.speed * dt;
            e.z += dirZ * e.speed * dt;
          } else {
            e.x += -dirZ * e.orbitSign * e.speed * 0.55 * dt;
            e.z += dirX * e.orbitSign * e.speed * 0.55 * dt;
          }
          if (e.attackCooldown <= 0) {
            e.state = 'windup';
            e.stateTimer = 0.58;
            e.hasToken = true;
            e.attackFired = false;
            e.chargeDirX = dirX;
            e.chargeDirZ = dirZ;
            this.sound.playEnemyCast();
          }
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.rig.telegraphRing.visible = true;
        const pulse = 1 + Math.sin(this.elapsed * 24) * 0.12;
        e.rig.telegraphRing.scale.setScalar(pulse);
        e.rig.bodyPivot.scale.set(1.12, 0.88, 1.12);

        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = e.archetype === 'charger' ? 0.42 : e.archetype === 'beast' ? 0.24 : 0.2;
          e.rig.telegraphRing.visible = false;
          e.rig.bodyPivot.scale.set(1, 1, 1);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.archetype === 'beast') {
          e.x += e.chargeDirX * e.speed * 2.3 * dt;
          e.z += e.chargeDirZ * e.speed * 2.3 * dt;
          if (!e.attackFired && dist < e.radius + 1.15) {
            e.attackFired = true;
            this.damagePlayer(e.damage, e.chargeDirX * 8, e.chargeDirZ * 8);
          }
        } else if (e.archetype === 'charger') {
          e.x += e.chargeDirX * e.speed * 3.4 * dt;
          e.z += e.chargeDirZ * e.speed * 3.4 * dt;
          if (!e.attackFired && dist < e.radius + 1.25) {
            e.attackFired = true;
            this.damagePlayer(e.damage, e.chargeDirX * 14, e.chargeDirZ * 14);
          }
        } else if (e.archetype === 'mage') {
          if (!e.attackFired) {
            e.attackFired = true;
            this.spawnProjectile(false, e.x + dirX * 0.8, 1.25, e.z + dirZ * 0.8, dirX, dirZ, 15.5, e.damage, 0xc026d3, e.id);
          }
        } else {
          // Boss attack: if close, melee cleave + shock; else 3-orb radial magic volley
          if (!e.attackFired) {
            e.attackFired = true;
            if (dist < 5.5) {
              this.spawnParticles(e.x, 1.0, e.z, 18, 0xe11d48, 9, 1.3);
              if (dist < 4.5) {
                this.damagePlayer(e.damage, dirX * 13, dirZ * 13);
              }
            } else {
              const baseAngle = Math.atan2(dirX, dirZ);
              for (const offset of [-0.26, 0, 0.26]) {
                const a = baseAngle + offset;
                this.spawnProjectile(
                  false,
                  e.x + Math.sin(a) * 1.1,
                  1.4,
                  e.z + Math.cos(a) * 1.1,
                  Math.sin(a),
                  Math.cos(a),
                  16.5,
                  e.damage,
                  0xf43f5e,
                  e.id,
                );
              }
            }
          }
        }

        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.45;
          e.hasToken = false;
          e.attackCooldown = e.archetype === 'boss' ? 1.35 : 1.75;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'idle';
        }
      }

      // Apply knockback & arena bounds
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= Math.exp(-8 * dt);
      e.vz *= Math.exp(-8 * dt);

      const cl = clampToArena({ x: e.x, z: e.z }, cfg.arenaRadius, 1.4);
      e.x = cl.x;
      e.z = cl.z;

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;

      // Subtle limb animations
      if (e.archetype === 'mage') {
        e.rig.bodyPivot.position.y = Math.sin(this.elapsed * 3.5 + e.id) * 0.16;
        if (e.rig.limbs[0]) e.rig.limbs[0].rotation.z = this.elapsed * 2.2;
      } else {
        const bob = Math.abs(Math.sin(this.elapsed * 7 + e.id)) * 0.08;
        e.rig.bodyPivot.position.y = bob;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const arenaR = STAGES[this.stageId].arenaRadius;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (!p.fromPlayer) {
        p.mesh.rotation.y += dt * 7;
        p.mesh.rotation.x += dt * 5;
      }

      if (p.life <= 0 || Math.hypot(p.x, p.z) > arenaR + 4) {
        p.active = false;
      }

      if (p.active) {
        if (p.fromPlayer) {
          for (const enemy of this.enemies) {
            if (enemy.state === 'ko') continue;
            if (Math.hypot(enemy.x - p.x, enemy.z - p.z) <= enemy.radius + p.radius) {
              const spd = Math.hypot(p.vx, p.vz) || 1;
              this.damageEnemy(enemy, p.damage, (p.vx / spd) * 7, (p.vz / spd) * 7, p.deflected);
              p.active = false;
              break;
            }
          }
        } else {
          if (Math.hypot(this.px - p.x, this.pz - p.z) <= 0.75 + p.radius) {
            const spd = Math.hypot(p.vx, p.vz) || 1;
            this.damagePlayer(p.damage, (p.vx / spd) * 8, (p.vz / spd) * 8);
            p.active = false;
          }
        }
      }

      if (!p.active) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const desiredDist = this.dashTimer > 0 ? this.camDist + 1.4 : this.camDist;
    const horizDist = Math.cos(this.camPitch) * desiredDist;
    const desiredX = this.px + Math.sin(this.camYaw) * horizDist;
    const desiredY = this.py + 1.65 + Math.sin(this.camPitch) * desiredDist;
    const desiredZ = this.pz + Math.cos(this.camYaw) * horizDist;

    _v1.set(desiredX, Math.max(1.4, desiredY), desiredZ);
    this.camPos.lerp(_v1, 1 - Math.exp(-10 * dt));

    _v2.set(this.px, this.py + 1.55, this.pz);
    this.camLook.lerp(_v2, 1 - Math.exp(-12 * dt));

    // Decaying trauma * trauma shake
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const shake = this.trauma * this.trauma * 0.45;
    _v3.set(
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake,
    );

    this.camera.position.copy(this.camPos).add(_v3);
    this.camera.lookAt(this.camLook);

    const targetFov = this.dashTimer > 0 ? 63 : this.blackFormTimer > 0 ? 58 : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateEffectsAndParticles(dt: number): void {
    // Slash / Zone effects
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const s = this.slashEffects[i];
      s.life -= dt;
      const t = 1 - Math.max(0, s.life) / s.maxLife;
      const mat = s.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * 0.9;
      if (s.isZone) {
        s.mesh.scale.setScalar(1 + t * 9.5);
      } else {
        s.mesh.scale.multiplyScalar(1 + dt * 2.5);
      }
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        mat.dispose();
        this.slashEffects.splice(i, 1);
      }
    }

    // Pooled InstancedMesh particles
    let anyDirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.35;
      }
      const sc = p.size * (p.life / p.maxLife);
      _v1.set(p.x, p.y, p.z);
      _scale.setScalar(sc);
      _mat4.compose(_v1, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(p.colorHex));
    }

    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.archetype === 'boss' && e.state !== 'ko');
    const aliveEnemies = this.enemies.filter((e) => e.state !== 'ko').length + this.pendingSpawns.length;
    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: Math.round(this.stats.maxHp),
      rage: Math.round(this.rage),
      blackFormActive: this.blackFormTimer > 0,
      blackFormRemaining: this.blackFormTimer,
      wave: this.currentWave,
      totalWaves: STAGES[this.stageId].wavesCount,
      enemiesRemaining: aliveEnemies,
      score: Math.round(this.score),
      runGold: Math.round(this.runGold),
      comboCount: this.comboStep + 1,
      parryCooldown: this.parryCooldown,
      dashCooldown: this.dashCooldown,
      zoneCooldown: this.zoneCooldown,
      parryFlashTimer: this.parryFlashTimer,
      bossActive: Boolean(boss),
      bossNameAr: STAGES[this.stageId].bossNameAr,
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 1,
      reviveUsed: this.reviveUsed,
      bannerText: this.bannerText,
      bannerTimer: this.bannerTimer,
    });
  }

  // Event listeners
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
      return;
    }

    if (this.phase !== 'playing') return;

    this.sound.unlock();
    const isRepeat = this.keysHeld.has(e.code);
    this.keysHeld.add(e.code);

    if (!isRepeat) {
      if (e.code === 'Space') this.jumpBufferTimer = 0.14;
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dashBufferTimer = 0.14;
      else if (e.code === 'KeyJ' || e.code === 'KeyF') this.attackBufferTimer = 0.14;
      else if (e.code === 'KeyK') this.heavyBufferTimer = 0.14;
      else if (e.code === 'KeyQ') this.tryZoneSkill();
      else if (e.code === 'KeyE') this.tryBlackForm();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.pvy > 2) {
      this.pvy *= 0.45;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();
    if (e.button === 0) {
      this.attackBufferTimer = 0.14;
      this.isDraggingCamera = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.heavyBufferTimer = 0.14;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.isDraggingCamera || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.15, 1.05);
  };

  private onMouseUp = (): void => {
    this.isDraggingCamera = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.isDraggingCamera = false;
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameHandle);
    clearTimeout(this.frameHandle);
    this.sound.stopBgm();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);

    this.clearEntities();
    this.stageEnv?.dispose();
    this.sharedCrescentGeo.dispose();
    this.sharedOrbGeo.dispose();
    this.sharedZoneGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
