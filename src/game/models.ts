import * as THREE from 'three';
import type { RetroTextureSet } from './textures';
import type { WolfArchetype } from './types';

export interface RedRidingHoodRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  basketGroup: THREE.Group;
  cape: THREE.Mesh;
  cloakMaterial: THREE.MeshStandardMaterial;
}

export interface WolfRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Mesh[];
  tail: THREE.Mesh;
  eyeMaterial: THREE.MeshStandardMaterial;
  furMaterial: THREE.MeshStandardMaterial;
  alertRing: THREE.Mesh;
}

export interface CottageRig {
  root: THREE.Group;
  smokePuffs: THREE.Mesh[];
  beaconRing: THREE.Mesh;
  beaconBeam: THREE.Mesh;
}

export interface AppleRig {
  root: THREE.Group;
  fruitGroup: THREE.Group;
  sparkleRing: THREE.Mesh | null;
}

function createContactShadow(shadowMap: THREE.Texture, radius: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.025;
  return disc;
}

/**
 * Composite 10-part Little Red Riding Hood pivoted at bottom-center (y = 0).
 * Faces -Z in local space so yaw = 0 looks North (-Z).
 */
export function createRedRidingHood(textures: RetroTextureSet): RedRidingHoodRig {
  const root = new THREE.Group();
  root.add(createContactShadow(textures.contactShadowMap, 0.72));

  const body = new THREE.Group();
  root.add(body);

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x261812, roughness: 0.78, metalness: 0.05 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x352336, roughness: 0.85, metalness: 0.0 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd8, roughness: 0.8, metalness: 0.0 });
  const cloakMaterial = new THREE.MeshStandardMaterial({
    color: 0xb81616,
    roughness: 0.7,
    metalness: 0.02,
    emissive: new THREE.Color(0x1f0303),
    emissiveIntensity: 0.2,
  });
  const cloakTrimMat = new THREE.MeshStandardMaterial({
    color: 0x850e0e,
    roughness: 0.78,
    metalness: 0.0,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c19b, roughness: 0.72, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x452410, roughness: 0.84, metalness: 0.0 });
  const wickerMat = new THREE.MeshStandardMaterial({ color: 0xb87f3a, roughness: 0.9, metalness: 0.0 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xd93838, roughness: 0.7, metalness: 0.0 });

  // Articulated boots / legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.42, 0.22);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.15, 0.21, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.15, 0.21, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  // Skirt (flared retro low-poly skirt)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 0.62, 8), skirtMat);
  skirt.position.y = 0.62;
  skirt.castShadow = true;
  body.add(skirt);

  // White front apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.08), apronMat);
  apron.position.set(0, 0.6, -0.28);
  body.add(apron);

  // Torso + shoulder mantle
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.34), cloakMaterial);
  torso.position.y = 1.1;
  torso.castShadow = true;
  body.add(torso);

  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.44, 0.24, 8), cloakMaterial);
  shoulders.position.set(0, 1.24, 0.02);
  shoulders.castShadow = true;
  body.add(shoulders);

  // Solid flowing crimson cape panel draping down the back (+Z)
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.84, 0.14), cloakMaterial);
  cape.position.set(0, 0.9, 0.21);
  cape.rotation.x = 0.16;
  cape.castShadow = true;
  body.add(cape);

  // Subtle darker cloak hem accent
  const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.15), cloakTrimMat);
  capeTrim.position.set(0, -0.38, 0);
  cape.add(capeTrim);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.32), skinMat);
  head.position.set(0, 1.52, -0.04);
  head.castShadow = true;
  body.add(head);

  // Hair bangs
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 0.12), hairMat);
  hair.position.set(0, 1.64, -0.15);
  body.add(hair);

  // Iconic pointed red hood (solid layered cowl + peaked tail)
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.4), cloakMaterial);
  hoodMain.position.set(0, 1.56, 0.04);
  hoodMain.castShadow = true;
  body.add(hoodMain);

  const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 5), cloakMaterial);
  hoodPeak.position.set(0, 1.62, 0.3);
  hoodPeak.rotation.x = 1.05;
  hoodPeak.castShadow = true;
  body.add(hoodPeak);

  // Woven wicker basket held on right side
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0.38, 0.9, -0.1);
  body.add(basketGroup);

  const basketBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.24, 7), wickerMat);
  basketBase.castShadow = true;
  basketGroup.add(basketBase);

  const basketCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 7), clothMat);
  basketCloth.position.y = 0.1;
  basketGroup.add(basketCloth);

  const basketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 5, 10, Math.PI), wickerMat);
  basketHandle.position.y = 0.12;
  basketGroup.add(basketHandle);

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    basketGroup,
    cape,
    cloakMaterial,
  };
}

/**
 * Composite 11-part retro low-poly Big Bad Wolf pivoted at bottom-center (y = 0).
 * Faces +Z in local space (matching Math.atan2(dx, dz)).
 */
export function createWolfModel(archetype: WolfArchetype, textures: RetroTextureSet): WolfRig {
  const root = new THREE.Group();
  root.add(createContactShadow(textures.contactShadowMap, 0.95));

  const body = new THREE.Group();
  root.add(body);

  const palette =
    archetype === 'ambusher'
      ? { fur: 0x30364a, belly: 0x565e75, eye: 0xff2e44, scale: 1.06 }
      : archetype === 'sprinter'
        ? { fur: 0x7b8694, belly: 0xc2cbd6, eye: 0xffe44d, scale: 0.96 }
        : { fur: 0x45434a, belly: 0x7a767d, eye: 0xff9b1a, scale: 1.0 };

  body.scale.setScalar(palette.scale);

  const furMaterial = new THREE.MeshStandardMaterial({
    color: palette.fur,
    roughness: 0.85,
    metalness: 0.05,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: palette.belly,
    roughness: 0.9,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18151a,
    roughness: 0.45,
    metalness: 0.1,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ee,
    roughness: 0.25,
    metalness: 0.0,
  });
  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: palette.eye,
    emissive: new THREE.Color(palette.eye),
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  // Main torso + muscular front chest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.24), furMaterial);
  torso.position.set(0, 0.88, -0.05);
  torso.castShadow = true;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.56), bellyMat);
  chest.position.set(0, 0.92, 0.38);
  chest.castShadow = true;
  body.add(chest);

  // Head + tapered snout + nose + fangs
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.52), furMaterial);
  head.position.set(0, 1.24, 0.78);
  head.castShadow = true;
  body.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.44), bellyMat);
  snout.position.set(0, 1.15, 1.15);
  body.add(snout);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.1), darkMat);
  nose.position.set(0, 1.22, 1.38);
  body.add(nose);

  const leftFang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), fangMat);
  leftFang.rotation.x = Math.PI;
  leftFang.position.set(-0.09, 1.0, 1.24);
  body.add(leftFang);

  const rightFang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), fangMat);
  rightFang.rotation.x = Math.PI;
  rightFang.position.set(0.09, 1.0, 1.24);
  body.add(rightFang);

  // Pointed ears
  const earGeo = new THREE.ConeGeometry(0.11, 0.28, 4);
  const leftEar = new THREE.Mesh(earGeo, furMaterial);
  leftEar.position.set(-0.18, 1.58, 0.72);
  leftEar.rotation.z = 0.18;
  body.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, furMaterial);
  rightEar.position.set(0.18, 1.58, 0.72);
  rightEar.rotation.z = -0.18;
  body.add(rightEar);

  // Glowing retro eyes
  const eyeGeo = new THREE.BoxGeometry(0.1, 0.08, 0.06);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMaterial);
  leftEye.position.set(-0.14, 1.3, 1.03);
  body.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMaterial);
  rightEye.position.set(0.14, 1.3, 1.03);
  body.add(rightEye);

  // Bushy tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 5), furMaterial);
  tail.position.set(0, 0.96, -0.88);
  tail.rotation.x = -0.95;
  body.add(tail);

  // 4 articulated legs
  const legGeo = new THREE.BoxGeometry(0.18, 0.62, 0.2);
  const legOffsets: Array<[number, number]> = [
    [-0.22, 0.44],
    [0.22, 0.44],
    [-0.22, -0.45],
    [0.22, -0.45],
  ];
  const legs = legOffsets.map(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, darkMat);
    leg.position.set(lx, 0.31, lz);
    leg.castShadow = true;
    body.add(leg);
    return leg;
  });

  // Telegraph ring on ground (visible during alert/charge windup!)
  const alertRingMat = new THREE.MeshBasicMaterial({
    color: palette.eye,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const alertRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 20), alertRingMat);
  alertRing.rotation.x = -Math.PI / 2;
  alertRing.position.y = 0.04;
  root.add(alertRing);

  return {
    root,
    body,
    legs,
    tail,
    eyeMaterial,
    furMaterial,
    alertRing,
  };
}

/**
 * Grandmother's Cozy Fairy-Tale Cottage (tall landmark visible over forest hedges!).
 * Pivoted at bottom-center (y = 0). Front door faces +Z.
 */
export function createGrandmaCottage(textures: RetroTextureSet): CottageRig {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6f6c68, roughness: 0.92, metalness: 0.0 });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.cottageWallMap,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.cottageRoofMap,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.78, metalness: 0.04 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x2d613c, roughness: 0.72, metalness: 0.04 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8f3e2e, roughness: 0.88 });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e1d8,
    roughness: 1.0,
    transparent: true,
    opacity: 0.65,
  });

  // Stone foundation
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.45, 3.1), stoneMat);
  foundation.position.y = 0.225;
  foundation.receiveShadow = true;
  root.add(foundation);

  // Main half-timbered cabin body
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.55, 2.85), wallMat);
  cabin.position.y = 1.72;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  root.add(cabin);

  // Pitched fairy-tale gable roof (4-sided pyramid stretched/rotated cleanly)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 2.45, 4), roofMat);
  roof.position.y = 4.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  root.add(roof);

  // Cozy tall brick chimney (rises above hedges as an iconic beacon!)
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.35, 0.68), brickMat);
  chimney.position.set(0.95, 4.95, -0.55);
  chimney.castShadow = true;
  root.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.84), stoneMat);
  chimneyCap.position.set(0.95, 6.18, -0.55);
  root.add(chimneyCap);

  // Arched wooden front door + porch canopy + stone step
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.85, 0.18), woodMat);
  doorFrame.position.set(0, 1.32, 1.44);
  root.add(doorFrame);

  const brassKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf7c948, metalness: 0.85, roughness: 0.2 }),
  );
  brassKnob.position.set(0.34, 1.25, 1.56);
  root.add(brassKnob);

  const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.62), stoneMat);
  stoop.position.set(0, 0.1, 1.72);
  root.add(stoop);

  // Glowing front & side windows with wooden shutters
  const winGeo = new THREE.BoxGeometry(0.62, 0.68, 0.1);
  const leftWin = new THREE.Mesh(winGeo, windowGlowMat);
  leftWin.position.set(-0.98, 1.78, 1.43);
  root.add(leftWin);

  const rightWin = new THREE.Mesh(winGeo, windowGlowMat);
  rightWin.position.set(0.98, 1.78, 1.43);
  root.add(rightWin);

  const shutterGeo = new THREE.BoxGeometry(0.18, 0.72, 0.12);
  for (const wx of [-0.98, 0.98]) {
    const shL = new THREE.Mesh(shutterGeo, shutterMat);
    shL.position.set(wx - 0.38, 1.78, 1.43);
    root.add(shL);
    const shR = new THREE.Mesh(shutterGeo, shutterMat);
    shR.position.set(wx + 0.38, 1.78, 1.43);
    root.add(shR);
  }

  // Porch lantern above door
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), windowGlowMat);
  lantern.position.set(0, 2.48, 1.66);
  root.add(lantern);

  // Rising pixel-cube smoke puffs from chimney
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), smokeMat);
    puff.position.set(0.95, 6.45 + i * 0.75, -0.55);
    root.add(puff);
    smokePuffs.push(puff);
  }

  // Warm welcoming golden beacon ring on ground + soft vertical sky shimmer
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.1, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.set(0, 0.04, 0.45);
  root.add(beaconRing);

  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.95, 7.5, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffcf59,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.position.set(0, 5.4, 0);
  root.add(beaconBeam);

  // Warm hearth PointLight (1 light total for cottage)
  const hearthLight = new THREE.PointLight(0xffbe66, 4.2, 16, 1.6);
  hearthLight.position.set(0, 2.6, 2.1);
  root.add(hearthLight);

  return {
    root,
    smokePuffs,
    beaconRing,
    beaconBeam,
  };
}

/**
 * Collectible Retro Apple (Red or Golden) pivoted at bottom-center (y = 0).
 */
export function createAppleModel(isGolden: boolean, textures: RetroTextureSet): AppleRig {
  const root = new THREE.Group();
  root.add(createContactShadow(textures.contactShadowMap, 0.52));

  const fruitGroup = new THREE.Group();
  fruitGroup.position.y = 0.85;
  root.add(fruitGroup);

  const appleMat = new THREE.MeshStandardMaterial({
    color: isGolden ? 0xffd23f : 0xe3242b,
    emissive: new THREE.Color(isGolden ? 0x996500 : 0x5c0606),
    emissiveIntensity: isGolden ? 0.65 : 0.35,
    roughness: isGolden ? 0.22 : 0.32,
    metalness: isGolden ? 0.55 : 0.06,
    flatShading: true,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f3016, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isGolden ? 0x9ef01a : 0x38b000,
    roughness: 0.6,
  });

  // Faceted low-poly apple body (two stacked slightly squashed shapes for retro charm)
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), appleMat);
  body.scale.set(1.06, 0.94, 1.06);
  body.castShadow = true;
  fruitGroup.add(body);

  // Stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.22, 5), stemMat);
  stem.position.set(0, 0.36, 0);
  stem.rotation.z = -0.15;
  fruitGroup.add(stem);

  // Leaf
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.12), leafMat);
  leaf.position.set(0.12, 0.38, 0.02);
  leaf.rotation.set(0.25, 0.2, 0.42);
  fruitGroup.add(leaf);

  let sparkleRing: THREE.Mesh | null = null;
  if (isGolden) {
    sparkleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffe97d,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    sparkleRing.rotation.x = -Math.PI / 2;
    sparkleRing.position.y = 0.06;
    root.add(sparkleRing);
  }

  return {
    root,
    fruitGroup,
    sparkleRing,
  };
}
