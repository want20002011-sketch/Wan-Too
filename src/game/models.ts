import * as THREE from 'three';
import { OUTFITS, STAGES, SWORDS } from './progression';
import {
  createArenaRingDecalTexture,
  createContactShadowTexture,
  createGrimoireCoverTexture,
  createGroundTextures,
  createToonGradientMap,
} from './textures';
import type { EnemyArchetype, OutfitId, StageId, SwordId } from './types';

export interface HeroRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  swordPivot: THREE.Group;
  grimoireRoot: THREE.Group;
  grimoireLeftCover: THREE.Mesh;
  grimoireRightCover: THREE.Mesh;
  grimoireGlowPages: THREE.Mesh;
  blackFormGroup: THREE.Group;
  wingGroup: THREE.Group;
  auraRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  tunicMeshes: THREE.Mesh[];
  cloakMeshes: THREE.Mesh[];
  trimMeshes: THREE.Mesh[];
  applyEquipment: (swordId: SwordId, outfitId: OutfitId) => void;
  setBlackForm: (active: boolean) => void;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  limbs: THREE.Object3D[];
  telegraphRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  flashMaterials: Array<{ mat: THREE.MeshToonMaterial | THREE.MeshStandardMaterial; baseEmissive: number }>;
}

export interface StageEnvironment {
  group: THREE.Group;
  colliders: Array<{ x: number; z: number; radius: number }>;
  animatedProps: Array<(elapsed: number) => void>;
  dispose: () => void;
}

let sharedToonGradient: THREE.DataTexture | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedGrimoireTex: THREE.CanvasTexture | null = null;

function getToonGradient(): THREE.DataTexture {
  if (!sharedToonGradient) {
    sharedToonGradient = createToonGradientMap(4);
  }
  return sharedToonGradient;
}

function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

function getGrimoireTex(): THREE.CanvasTexture {
  if (!sharedGrimoireTex) {
    sharedGrimoireTex = createGrimoireCoverTexture();
  }
  return sharedGrimoireTex;
}

function makeContactShadow(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTex(),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  return mesh;
}

function buildSwordMeshGroup(swordId: SwordId): THREE.Group {
  const def = SWORDS[swordId] ?? SWORDS.obs_cleaver;
  const g = new THREE.Group();

  const hiltMat = new THREE.MeshStandardMaterial({
    color: 0x2c2930,
    roughness: 0.72,
    metalness: 0.25,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x524b5c,
    roughness: 0.28,
    metalness: 0.85,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: def.bladeColor,
    roughness: 0.34,
    metalness: 0.82,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: def.edgeColor,
    emissive: def.edgeColor,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.65,
  });

  // Pommel & Grip
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), guardMat);
  pommel.position.y = -0.32;
  g.add(pommel);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 8), hiltMat);
  grip.position.y = -0.1;
  g.add(grip);

  // Crossguard (beveled extrude shape)
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.34, -0.05);
  guardShape.lineTo(0.34, -0.05);
  guardShape.lineTo(0.42, 0.06);
  guardShape.lineTo(-0.42, 0.06);
  guardShape.closePath();
  const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  guardGeo.center();
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.y = 0.14;
  g.add(guard);

  if (swordId === 'obs_cleaver') {
    // Broad iconic Anti-Magic Greatsword
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.18, 0);
    bladeShape.lineTo(0.18, 0);
    bladeShape.lineTo(0.22, 1.45);
    bladeShape.lineTo(0, 1.82);
    bladeShape.lineTo(-0.22, 1.45);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.015,
      bevelSegments: 1,
    });
    bladeGeo.translate(0, 0.18, -0.02);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.castShadow = true;
    g.add(blade);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.08), edgeMat);
    core.position.y = 0.9;
    g.add(core);
  } else if (swordId === 'mana_drain') {
    // Sleek rune-etched twin-edge greatsword
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.12, 0);
    bladeShape.lineTo(0.12, 0);
    bladeShape.lineTo(0.14, 1.55);
    bladeShape.lineTo(0, 1.98);
    bladeShape.lineTo(-0.14, 1.55);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.015,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0.18, -0.017);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.castShadow = true;
    g.add(blade);

    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.42, 0.085), edgeMat);
    runeStrip.position.y = 0.96;
    g.add(runeStrip);
  } else {
    // Null-Breaker colossal ceremonial blade with floating crescent prong
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.22, 0);
    bladeShape.lineTo(0.22, 0);
    bladeShape.lineTo(0.27, 1.58);
    bladeShape.lineTo(0.0, 2.15);
    bladeShape.lineTo(-0.27, 1.58);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.02,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0.18, -0.025);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.castShadow = true;
    g.add(blade);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.1), edgeMat);
    core.position.y = 1.05;
    g.add(core);

    const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 18), edgeMat);
    crestRing.position.y = 0.38;
    g.add(crestRing);
  }

  return g;
}

export function createHeroModel(initialSword: SwordId, initialOutfit: OutfitId): HeroRig {
  const grad = getToonGradient();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const contactShadow = makeContactShadow(0.85);
  root.add(contactShadow);

  const outfit = OUTFITS[initialOutfit] ?? OUTFITS.village_tunic;

  const skinMat = new THREE.MeshToonMaterial({ color: 0xf1c7a5, gradientMap: grad });
  const hairMat = new THREE.MeshToonMaterial({ color: 0xc2c6d4, gradientMap: grad });
  const tunicMat = new THREE.MeshToonMaterial({ color: outfit.tunicColor, gradientMap: grad });
  const cloakMat = new THREE.MeshToonMaterial({ color: outfit.cloakColor, gradientMap: grad, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({
    color: outfit.trimColor,
    roughness: 0.3,
    metalness: 0.72,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1920, roughness: 0.85, metalness: 0.1 });

  const tunicMeshes: THREE.Mesh[] = [];
  const cloakMeshes: THREE.Mesh[] = [];
  const trimMeshes: THREE.Mesh[] = [];

  // Legs (pivoted at hip height 0.72)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.72, 0);
  const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.44, 10);
  const bootGeo = new THREE.BoxGeometry(0.2, 0.32, 0.28);

  const lThigh = new THREE.Mesh(legGeo, tunicMat);
  lThigh.position.y = -0.22;
  lThigh.castShadow = true;
  tunicMeshes.push(lThigh);
  const lBoot = new THREE.Mesh(bootGeo, bootMat);
  lBoot.position.set(0, -0.56, 0.03);
  lBoot.castShadow = true;
  leftLeg.add(lThigh, lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.72, 0);
  const rThigh = new THREE.Mesh(legGeo, tunicMat);
  rThigh.position.y = -0.22;
  rThigh.castShadow = true;
  tunicMeshes.push(rThigh);
  const rBoot = new THREE.Mesh(bootGeo, bootMat);
  rBoot.position.set(0, -0.56, 0.03);
  rBoot.castShadow = true;
  rightLeg.add(rThigh, rBoot);

  bodyPivot.add(leftLeg, rightLeg);

  // Torso (waist at 0.72)
  const torso = new THREE.Group();
  torso.position.y = 0.74;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.64, 10), tunicMat);
  chest.position.y = 0.32;
  chest.castShadow = true;
  tunicMeshes.push(chest);
  torso.add(chest);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.1, 10), trimMat);
  belt.position.y = 0.06;
  trimMeshes.push(belt);
  torso.add(belt);

  // Shoulder pauldrons & flowing half-cloak
  const pauldronGeo = new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const lPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  lPauldron.position.set(-0.34, 0.56, 0);
  lPauldron.rotation.z = 0.35;
  trimMeshes.push(lPauldron);

  const rPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rPauldron.position.set(0.34, 0.56, 0);
  rPauldron.rotation.z = -0.35;
  trimMeshes.push(rPauldron);
  torso.add(lPauldron, rPauldron);

  const cloakGeo = new THREE.PlaneGeometry(0.66, 0.88, 2, 3);
  cloakGeo.translate(0, -0.44, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 0.58, -0.22);
  cloak.rotation.x = 0.16;
  cloak.castShadow = true;
  cloakMeshes.push(cloak);
  torso.add(cloak);

  // Head + Anime Spiky Hair + Headband
  const head = new THREE.Group();
  head.position.y = 0.72;
  torso.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  cranium.position.y = 0.2;
  cranium.castShadow = true;
  head.add(cranium);

  // Headband
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.252, 0.085, 14), cloakMat);
  band.position.y = 0.28;
  cloakMeshes.push(band);
  head.add(band);

  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), trimMat);
  emblem.position.set(0, 0.28, 0.255);
  trimMeshes.push(emblem);
  head.add(emblem);

  // Spiky anime hair crown (6 angled cones)
  const spikeGeo = new THREE.ConeGeometry(0.11, 0.28, 5);
  const spikeConfigs: Array<[number, number, number, number, number, number]> = [
    [0, 0.44, -0.02, -0.2, 0, 0],
    [-0.14, 0.4, -0.05, -0.3, 0, 0.45],
    [0.14, 0.4, -0.05, -0.3, 0, -0.45],
    [0, 0.34, -0.2, -1.05, 0, 0],
    [-0.18, 0.3, -0.15, -0.75, 0, 0.65],
    [0.18, 0.3, -0.15, -0.75, 0, -0.65],
  ];
  for (const [x, y, z, rx, ry, rz] of spikeConfigs) {
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, ry, rz);
    head.add(sp);
  }

  // Expressive anime eyes (emerald green!)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), eyeMat);
  lEye.position.set(-0.085, 0.19, 0.22);
  const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), eyeMat);
  rEye.position.set(0.085, 0.19, 0.22);
  head.add(lEye, rEye);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.5, 8);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.52, 0);
  const lArmMesh = new THREE.Mesh(armGeo, skinMat);
  lArmMesh.position.y = -0.24;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.52, 0);
  const rArmMesh = new THREE.Mesh(armGeo, skinMat);
  rArmMesh.position.y = -0.24;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0, -0.46, 0.08);
  swordPivot.rotation.x = Math.PI * 0.45;
  swordPivot.add(buildSwordMeshGroup(initialSword));
  rightArm.add(swordPivot);

  torso.add(leftArm, rightArm);

  // Floating 3D Black Grimoire beside left shoulder
  const grimoireRoot = new THREE.Group();
  grimoireRoot.position.set(-0.78, 1.45, -0.15);
  bodyPivot.add(grimoireRoot);

  const coverMat = new THREE.MeshStandardMaterial({
    map: getGrimoireTex(),
    roughness: 0.55,
    metalness: 0.35,
  });
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.08), coverMat);
  grimoireRoot.add(spine);

  const leftCoverGeo = new THREE.BoxGeometry(0.28, 0.42, 0.03);
  leftCoverGeo.translate(-0.14, 0, 0);
  const grimoireLeftCover = new THREE.Mesh(leftCoverGeo, coverMat);
  grimoireLeftCover.position.x = -0.02;
  grimoireRoot.add(grimoireLeftCover);

  const rightCoverGeo = new THREE.BoxGeometry(0.28, 0.42, 0.03);
  rightCoverGeo.translate(0.14, 0, 0);
  const grimoireRightCover = new THREE.Mesh(rightCoverGeo, coverMat);
  grimoireRightCover.position.x = 0.02;
  grimoireRoot.add(grimoireRightCover);

  const pagesMat = new THREE.MeshStandardMaterial({
    color: 0xf4e8d1,
    emissive: 0xe02849,
    emissiveIntensity: 0.35,
    roughness: 0.7,
  });
  const grimoireGlowPages = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.04), pagesMat);
  grimoireGlowPages.position.z = 0.02;
  grimoireRoot.add(grimoireGlowPages);

  // Black Form (Shadow Demon Wing + Horn + Crimson Aura Ring)
  const blackFormGroup = new THREE.Group();
  blackFormGroup.visible = false;
  torso.add(blackFormGroup);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0b090f,
    emissive: 0x6b0b22,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.85,
  });
  const crimsonEnergyMat = new THREE.MeshBasicMaterial({
    color: 0xff2247,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  // Curved obsidian horn on right temple
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), obsidianMat);
  horn.position.set(0.14, 1.05, 0.08);
  horn.rotation.set(0.35, 0, -0.45);
  blackFormGroup.add(horn);

  // Jagged right demon wing
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0.22, 0.45, -0.22);
  blackFormGroup.add(wingGroup);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(1.15, 0.85);
  wingShape.lineTo(0.95, 0.22);
  wingShape.lineTo(1.32, -0.05);
  wingShape.lineTo(0.75, -0.48);
  wingShape.lineTo(0.28, -0.22);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 1,
  });
  const wingMesh = new THREE.Mesh(wingGeo, obsidianMat);
  wingGroup.add(wingMesh);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.28, 32),
    crimsonEnergyMat,
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = -0.68;
  blackFormGroup.add(auraRing);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    swordPivot,
    grimoireRoot,
    grimoireLeftCover,
    grimoireRightCover,
    grimoireGlowPages,
    blackFormGroup,
    wingGroup,
    auraRing,
    contactShadow,
    tunicMeshes,
    cloakMeshes,
    trimMeshes,
    applyEquipment(swordId: SwordId, outfitId: OutfitId) {
      while (swordPivot.children.length > 0) {
        swordPivot.remove(swordPivot.children[0]);
      }
      swordPivot.add(buildSwordMeshGroup(swordId));

      const nextOutfit = OUTFITS[outfitId] ?? OUTFITS.village_tunic;
      tunicMat.color.setHex(nextOutfit.tunicColor);
      cloakMat.color.setHex(nextOutfit.cloakColor);
      trimMat.color.setHex(nextOutfit.trimColor);
    },
    setBlackForm(active: boolean) {
      blackFormGroup.visible = active;
      eyeMat.color.setHex(active ? 0xff2247 : 0x34d399);
    },
  };
}

export function createEnemyModel(archetype: EnemyArchetype): EnemyRig {
  const grad = getToonGradient();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flashMaterials: EnemyRig['flashMaterials'] = [];
  const limbs: THREE.Object3D[] = [];

  const regMat = <T extends THREE.MeshToonMaterial | THREE.MeshStandardMaterial>(m: T): T => {
    flashMaterials.push({ mat: m, baseEmissive: m.emissive.getHex() });
    return m;
  };

  let shadowRadius = 0.8;

  if (archetype === 'beast') {
    // Mana Beast: quadruped obsidian-violet crystal hound
    shadowRadius = 0.9;
    const hideMat = regMat(new THREE.MeshToonMaterial({ color: 0x3d2a5c, gradientMap: grad }));
    const crystalMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x6b21a8,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.55,
    }));

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.52, 1.15), hideMat);
    torso.position.y = 0.65;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 6), hideMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.82, 0.72);
    head.castShadow = true;
    bodyPivot.add(head);

    // Glowing dorsal crystal spines
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), crystalMat);
      sp.position.set(0, 1.02, 0.25 - i * 0.34);
      sp.rotation.x = -0.35;
      bodyPivot.add(sp);
    }

    const legGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.5, 6);
    const offsets: Array<[number, number]> = [
      [-0.28, 0.4],
      [0.28, 0.4],
      [-0.28, -0.4],
      [0.28, -0.4],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, hideMat);
      leg.position.set(lx, 0.25, lz);
      leg.castShadow = true;
      limbs.push(leg);
      bodyPivot.add(leg);
    }
  } else if (archetype === 'mage') {
    // Dark Arcanist: hovering robed mage with orbiting ring & crystal staff
    shadowRadius = 0.75;
    const robeMat = regMat(new THREE.MeshToonMaterial({ color: 0x26213d, gradientMap: grad }));
    const trimMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.6,
    }));

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.35, 8), robeMat);
    robe.position.y = 0.85;
    robe.castShadow = true;
    bodyPivot.add(robe);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 7), robeMat);
    hood.position.set(0, 1.68, 0);
    hood.castShadow = true;
    bodyPivot.add(hood);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.16), trimMat);
    visor.position.set(0, 1.58, 0.15);
    bodyPivot.add(visor);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 20), trimMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.15;
    limbs.push(halo);
    bodyPivot.add(halo);

    // Staff
    const staffGroup = new THREE.Group();
    staffGroup.position.set(0.55, 1.05, 0.15);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), robeMat);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), trimMat);
    orb.position.y = 0.82;
    staffGroup.add(pole, orb);
    limbs.push(staffGroup);
    bodyPivot.add(staffGroup);
  } else if (archetype === 'charger') {
    // Obsidian Vanguard: heavy horned charger with tower shield & lance
    shadowRadius = 1.05;
    const armorMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x2e313d,
      roughness: 0.35,
      metalness: 0.78,
    }));
    const accentMat = regMat(new THREE.MeshToonMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.3,
      gradientMap: grad,
    }));

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.56), armorMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.42, 8), armorMat);
    helm.position.y = 1.78;
    bodyPivot.add(helm);

    // Horns
    const hornGeo = new THREE.ConeGeometry(0.07, 0.35, 5);
    const lHorn = new THREE.Mesh(hornGeo, accentMat);
    lHorn.position.set(-0.22, 1.98, 0.04);
    lHorn.rotation.z = 0.6;
    const rHorn = new THREE.Mesh(hornGeo, accentMat);
    rHorn.position.set(0.22, 1.98, 0.04);
    rHorn.rotation.z = -0.6;
    bodyPivot.add(lHorn, rHorn);

    // Towering Front Shield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.2, 0.14), armorMat);
    shield.position.set(-0.22, 1.05, 0.48);
    shield.castShadow = true;
    const shieldCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentMat);
    shieldCore.position.set(-0.22, 1.05, 0.56);
    bodyPivot.add(shield, shieldCore);

    // Heavy Lance
    const lance = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.5, 6), accentMat);
    lance.rotation.x = Math.PI / 2;
    lance.position.set(0.54, 1.05, 0.65);
    bodyPivot.add(lance);

    const legGeo = new THREE.BoxGeometry(0.24, 0.62, 0.28);
    const lLeg = new THREE.Mesh(legGeo, armorMat);
    lLeg.position.set(-0.22, 0.31, 0);
    const rLeg = new THREE.Mesh(legGeo, armorMat);
    rLeg.position.set(0.22, 0.31, 0);
    limbs.push(lLeg, rLeg);
    bodyPivot.add(lLeg, rLeg);
  } else {
    // Stage Boss: Towering Dark Warlord
    shadowRadius = 1.65;
    const obsidianMat = regMat(new THREE.MeshStandardMaterial({
      color: 0x18131f,
      roughness: 0.28,
      metalness: 0.85,
    }));
    const crimsonMat = regMat(new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x9f1239,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.55,
    }));
    const capeMat = regMat(new THREE.MeshToonMaterial({
      color: 0x4c0519,
      gradientMap: grad,
      side: THREE.DoubleSide,
    }));

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.46, 1.35, 8), obsidianMat);
    torso.position.y = 1.65;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const crownHelm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.58, 8), obsidianMat);
    crownHelm.position.y = 2.65;
    bodyPivot.add(crownHelm);

    // Crown horns + floating halo
    const hornGeo = new THREE.ConeGeometry(0.1, 0.6, 5);
    const lh = new THREE.Mesh(hornGeo, crimsonMat);
    lh.position.set(-0.32, 2.95, 0);
    lh.rotation.z = 0.55;
    const rh = new THREE.Mesh(hornGeo, crimsonMat);
    rh.position.set(0.32, 2.95, 0);
    rh.rotation.z = -0.55;
    bodyPivot.add(lh, rh);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 28), crimsonMat);
    halo.position.set(0, 2.45, -0.35);
    limbs.push(halo);
    bodyPivot.add(halo);

    // Shoulder spikes
    const paulGeo = new THREE.ConeGeometry(0.35, 0.72, 5);
    const lp = new THREE.Mesh(paulGeo, obsidianMat);
    lp.position.set(-0.78, 2.25, 0);
    lp.rotation.z = 0.9;
    const rp = new THREE.Mesh(paulGeo, obsidianMat);
    rp.position.set(0.78, 2.25, 0);
    rp.rotation.z = -0.9;
    bodyPivot.add(lp, rp);

    // Cape
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.85), capeMat);
    cape.position.set(0, 1.45, -0.52);
    cape.rotation.x = 0.14;
    bodyPivot.add(cape);

    // Boss Runeblade
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.45, 0.08), crimsonMat);
    blade.position.set(0.95, 1.65, 0.55);
    blade.rotation.x = 0.7;
    limbs.push(blade);
    bodyPivot.add(blade);

    const legGeo = new THREE.BoxGeometry(0.32, 0.95, 0.36);
    const lLeg = new THREE.Mesh(legGeo, obsidianMat);
    lLeg.position.set(-0.3, 0.48, 0);
    const rLeg = new THREE.Mesh(legGeo, obsidianMat);
    rLeg.position.set(0.3, 0.48, 0);
    limbs.push(lLeg, rLeg);
    bodyPivot.add(lLeg, rLeg);
  }

  const contactShadow = makeContactShadow(shadowRadius);
  root.add(contactShadow);

  // Telegraph ring on ground (hidden until enemy winds up an attack)
  const ringGeo = new THREE.RingGeometry(shadowRadius * 0.9, shadowRadius * 1.35, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff2e54,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
  telegraphRing.position.y = 0.04;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  return {
    root,
    bodyPivot,
    limbs,
    telegraphRing,
    contactShadow,
    flashMaterials,
  };
}

export function createStageEnvironment(
  stageId: StageId,
  maxAnisotropy: number,
): StageEnvironment {
  const cfg = STAGES[stageId];
  const group = new THREE.Group();
  const colliders: Array<{ x: number; z: number; radius: number }> = [];
  const animatedProps: Array<(elapsed: number) => void> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const grad = getToonGradient();

  // Extended terrain plane (far beyond playable arena so there is zero void edge)
  const { map: groundMap, bumpMap: groundBump } = createGroundTextures(stageId, maxAnisotropy);
  disposables.push(groundMap, groundBump);

  const groundGeo = new THREE.CircleGeometry(130, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundMap,
    bumpMap: groundBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(groundGeo, groundMat);

  // Arena Runic Ring Decal (offset +0.02 on Y to prevent Z-fighting)
  const decalTex = createArenaRingDecalTexture(
    stageId === 0 ? '#d94848' : stageId === 1 ? '#f59e0b' : '#f43f5e',
  );
  disposables.push(decalTex);
  const decalGeo = new THREE.PlaneGeometry(cfg.arenaRadius * 1.9, cfg.arenaRadius * 1.9);
  decalGeo.rotateX(-Math.PI / 2);
  const decalMat = new THREE.MeshBasicMaterial({
    map: decalTex,
    transparent: true,
    opacity: stageId === 0 ? 0.36 : 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const decal = new THREE.Mesh(decalGeo, decalMat);
  decal.position.y = 0.025;
  group.add(decal);
  disposables.push(decalGeo, decalMat);

  // Outer Perimeter Cliff Rocks (InstancedMesh ring outside arenaRadius)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshToonMaterial({
    color: stageId === 2 ? 0x2c2238 : 0x747c88,
    gradientMap: grad,
  });
  const rockCount = 44;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const rockCol = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 2) * 0.04;
    const dist = cfg.arenaRadius + 2.5 + (i % 3) * 3.8;
    const s = 2.0 + (i % 4) * 1.1;
    dummy.position.set(Math.cos(angle) * dist, s * 0.45, Math.sin(angle) * dist);
    dummy.rotation.set((i * 0.4) % 1, angle, (i * 0.2) % 0.6);
    dummy.scale.set(s * 1.25, s * (0.9 + (i % 3) * 0.35), s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    rockCol.setHex(stageId === 2 ? 0x2c2238 : 0x707884).offsetHSL(0, 0, ((i % 5) - 2) * 0.03);
    rockInst.setColorAt(i, rockCol);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);
  disposables.push(rockGeo, rockMat);

  if (stageId === 0) {
    // Stage 0: Village Forest + Ancient Church Spire Landmark (in spawn vista -Z)
    const church = new THREE.Group();
    church.position.set(0, 0, -cfg.arenaRadius - 10);
    const stoneMat = new THREE.MeshToonMaterial({ color: 0xc8c0b4, gradientMap: grad });
    const roofMat = new THREE.MeshToonMaterial({ color: 0x7c3430, gradientMap: grad });
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xe6a12e, roughness: 0.28, metalness: 0.8 });

    const nave = new THREE.Mesh(new THREE.BoxGeometry(10, 7.5, 12), stoneMat);
    nave.position.y = 3.75;
    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 4.2, 4), roofMat);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.position.y = 9.5;

    const bellTower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 16, 4.2), stoneMat);
    bellTower.position.set(0, 8, 4.5);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7.5, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 19.6, 4.5);

    const spireFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crossMat);
    spireFinial.position.set(0, 23.6, 4.5);

    const doorMat = new THREE.MeshToonMaterial({ color: 0x4b2e1e, gradientMap: grad });
    const doorway = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.4), doorMat);
    doorway.position.set(0, 1.7, 6.6);
    const roseWindow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), crossMat);
    roseWindow.position.set(0, 11.2, 6.65);

    church.add(nave, naveRoof, bellTower, spire, spireFinial, doorway, roseWindow);
    group.add(church);
    disposables.push(stoneMat, roofMat, crossMat, doorMat);

    // Dense InstancedMesh Pine Forest ring
    const treeCount = 56;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
    const trunkMat = new THREE.MeshToonMaterial({ color: 0x5c3c24, gradientMap: grad });
    const crownGeo = new THREE.ConeGeometry(2.1, 5.4, 7);
    const crownMat = new THREE.MeshToonMaterial({ color: 0x2d6a3e, gradientMap: grad });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const treeCol = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      // Leave a gap right in front of the church landmark
      const angle = (i / treeCount) * Math.PI * 2;
      if (Math.abs(Math.sin(angle) + 1) < 0.08 && Math.cos(angle) < 0.2 && Math.cos(angle) > -0.2) {
        dummy.scale.setScalar(0.01);
        dummy.position.set(0, -10, 0);
      } else {
        const r = cfg.arenaRadius + 3.5 + (i % 5) * 4.5;
        const sc = 0.85 + (i % 4) * 0.18;
        dummy.position.set(Math.cos(angle) * r, 1.6 * sc, Math.sin(angle) * r);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(sc, sc, sc);
      }
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.y += 3.2 * dummy.scale.y;
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      treeCol.setHex(0x2d6a3e).offsetHSL(((i % 3) - 1) * 0.02, 0, ((i % 4) - 1) * 0.03);
      crowns.setColorAt(i, treeCol);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
    disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);

    // 4 Wooden Training Posts inside arena edges
    const woodMat = new THREE.MeshToonMaterial({ color: 0x7c5032, gradientMap: grad });
    const strawMat = new THREE.MeshToonMaterial({ color: 0xd4b468, gradientMap: grad });
    const postPositions: Array<[number, number]> = [
      [-14, -12],
      [14, -12],
      [-15, 11],
      [15, 11],
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Group();
      post.position.set(px, 0, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.2, 7), woodMat);
      pole.position.y = 1.1;
      pole.castShadow = true;
      const crossArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 6), woodMat);
      crossArm.rotation.z = Math.PI / 2;
      crossArm.position.y = 1.65;
      const targetBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.9, 8), strawMat);
      targetBody.position.y = 1.45;
      post.add(pole, crossArm, targetBody);
      group.add(post);
      colliders.push({ x: px, z: pz, radius: 0.7 });
    }
    disposables.push(woodMat, strawMat);
  } else if (stageId === 1) {
    // Stage 1: Royal Knight Trial Arena — Colosseum Pillars, Banners & Citadel Towers
    const marbleMat = new THREE.MeshToonMaterial({ color: 0xd8d0c4, gradientMap: grad });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6a12e, roughness: 0.26, metalness: 0.85 });
    const bannerMat = new THREE.MeshToonMaterial({ color: 0x991b1b, gradientMap: grad, side: THREE.DoubleSide });

    const pillarCount = 12;
    for (let i = 0; i < pillarCount; i++) {
      const a = (i / pillarCount) * Math.PI * 2;
      const r = cfg.arenaRadius + 1.5;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;

      const pillar = new THREE.Group();
      pillar.position.set(px, 0, pz);
      pillar.lookAt(0, 0, 0);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), marbleMat);
      base.position.y = 0.45;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 7.2, 10), marbleMat);
      shaft.position.y = 4.5;
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 2.0), goldMat);
      cap.position.y = 8.4;

      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.2), bannerMat);
      banner.position.set(0, 5.2, 0.82);

      pillar.add(base, shaft, cap, banner);
      group.add(pillar);
    }

    // Grand Royal Citadel Keep in distant -Z vista
    const keep = new THREE.Group();
    keep.position.set(0, 0, -cfg.arenaRadius - 24);
    const keepBody = new THREE.Mesh(new THREE.BoxGeometry(18, 22, 12), marbleMat);
    keepBody.position.y = 11;
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(8, 11, 6), bannerMat);
    keepRoof.position.y = 27.5;
    const lTower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 26, 8), marbleMat);
    lTower.position.set(-10, 13, 3);
    const rTower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 26, 8), marbleMat);
    rTower.position.set(10, 13, 3);
    keep.add(keepBody, keepRoof, lTower, rTower);
    group.add(keep);

    // 4 Inner Arena Obelisks for tactical cover
    const innerCoords: Array<[number, number]> = [
      [-13, -13],
      [13, -13],
      [-13, 13],
      [13, 13],
    ];
    for (const [ix, iz] of innerCoords) {
      const obelisk = new THREE.Group();
      obelisk.position.set(ix, 0, iz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.6), marbleMat);
      b.position.y = 0.3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 3.2, 8), marbleMat);
      col.position.y = 2.1;
      col.castShadow = true;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), goldMat);
      tip.position.y = 4.15;
      obelisk.add(b, col, tip);
      group.add(obelisk);
      colliders.push({ x: ix, z: iz, radius: 0.95 });
    }
    disposables.push(marbleMat, goldMat, bannerMat);
  } else {
    // Stage 2: Shadow Citadel — Obsidian Crystal Spires & Eclipse Monolith
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x1a1424, roughness: 0.35, metalness: 0.78 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.45,
    });

    const spireCount = 14;
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2;
      const r = cfg.arenaRadius + 2.2;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      const h = 7 + (i % 3) * 3.5;

      const spire = new THREE.Group();
      spire.position.set(sx, 0, sz);
      const rock = new THREE.Mesh(new THREE.ConeGeometry(1.4, h, 5), obsMat);
      rock.position.y = h / 2;
      rock.rotation.z = ((i % 2 === 0 ? 1 : -1) * 0.08);
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), crystalMat);
      shard.position.y = h + 1.1;
      spire.add(rock, shard);
      group.add(spire);

      animatedProps.push((t) => {
        shard.position.y = h + 1.1 + Math.sin(t * 2 + i) * 0.35;
        shard.rotation.y = t * 0.8 + i;
      });
    }

    // Towering Shadow Gate Monolith in -Z vista
    const gate = new THREE.Group();
    gate.position.set(0, 0, -cfg.arenaRadius - 14);
    const lPier = new THREE.Mesh(new THREE.BoxGeometry(4, 20, 4), obsMat);
    lPier.position.set(-7, 10, 0);
    const rPier = new THREE.Mesh(new THREE.BoxGeometry(4, 20, 4), obsMat);
    rPier.position.set(7, 10, 0);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(19, 3.5, 4.5), obsMat);
    arch.position.set(0, 20.5, 0);
    const eclipseRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.32, 8, 32), crystalMat);
    eclipseRing.position.set(0, 13, 0);
    gate.add(lPier, rPier, arch, eclipseRing);
    group.add(gate);
    animatedProps.push((t) => {
      eclipseRing.rotation.z = t * 0.35;
    });

    // 4 Inner Crystal Pylons
    const pylonCoords: Array<[number, number]> = [
      [-14, -14],
      [14, -14],
      [-14, 14],
      [14, 14],
    ];
    for (const [px, pz] of pylonCoords) {
      const pylon = new THREE.Group();
      pylon.position.set(px, 0, pz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 1.0, 6), obsMat);
      base.position.y = 0.5;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.4, 5), crystalMat);
      crystal.position.y = 2.7;
      pylon.add(base, crystal);
      group.add(pylon);
      colliders.push({ x: px, z: pz, radius: 1.05 });
    }

    disposables.push(obsMat, crystalMat);
  }

  return {
    group,
    colliders,
    animatedProps,
    dispose() {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
