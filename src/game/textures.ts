import * as THREE from 'three';

export interface RetroTextureSet {
  hedgeMap: THREE.CanvasTexture;
  hedgeBump: THREE.CanvasTexture;
  pathMap: THREE.CanvasTexture;
  pathBump: THREE.CanvasTexture;
  meadowMap: THREE.CanvasTexture;
  cottageWallMap: THREE.CanvasTexture;
  cottageRoofMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function configureRetroTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapNearestFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pixel noise for repeatable crisp pixel-art textures */
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function createRetroTextures(renderer: THREE.WebGLRenderer): RetroTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Lush mossy pixel-art forest hedge (32x32)
  const [hedgeC, hedgeCtx] = makeCanvas(32);
  const [hedgeBumpC, hedgeBumpCtx] = makeCanvas(32);
  const leafPalette = ['#1d4224', '#26572b', '#316e32', '#3f853b', '#17331d'];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const h = hash2(x, y, 11);
      // Darker mossy root band at bottom (y >= 26)
      if (y >= 26) {
        const moss = h > 0.55 ? '#2d3b22' : h > 0.25 ? '#222d1b' : '#3a2d1f';
        hedgeCtx.fillStyle = moss;
        hedgeCtx.fillRect(x, y, 1, 1);
        hedgeBumpCtx.fillStyle = h > 0.5 ? '#707070' : '#404040';
        hedgeBumpCtx.fillRect(x, y, 1, 1);
        continue;
      }

      // Leaf cluster dither pattern
      const cluster = hash2(Math.floor(x / 2), Math.floor(y / 2), 23);
      const shadeIdx = Math.min(leafPalette.length - 1, Math.floor((cluster * 0.65 + h * 0.35) * leafPalette.length));
      let color = leafPalette[shadeIdx];

      // Occasional wooden twig accents & bright woodland berries
      if (h > 0.965 && y > 4 && y < 24) {
        color = '#d93636'; // tiny pixel berry
      } else if (h < 0.06 && y > 8) {
        color = '#4a3520'; // dark twig
      }

      hedgeCtx.fillStyle = color;
      hedgeCtx.fillRect(x, y, 1, 1);

      const bumpVal = Math.floor(85 + shadeIdx * 35);
      hedgeBumpCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      hedgeBumpCtx.fillRect(x, y, 1, 1);
    }
  }

  // 2. Retro woodland cobblestone & dirt path (32x32)
  const [pathC, pathCtx] = makeCanvas(32);
  const [pathBumpC, pathBumpCtx] = makeCanvas(32);
  pathCtx.fillStyle = '#5c4732';
  pathCtx.fillRect(0, 0, 32, 32);
  pathBumpCtx.fillStyle = '#555555';
  pathBumpCtx.fillRect(0, 0, 32, 32);

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const h = hash2(x, y, 47);
      // Warm dirt noise
      if (h < 0.28) pathCtx.fillStyle = '#4e3b29';
      else if (h < 0.55) pathCtx.fillStyle = '#685038';
      else if (h < 0.78) pathCtx.fillStyle = '#755c42';
      else pathCtx.fillStyle = '#485d33'; // tiny moss tufts
      pathCtx.fillRect(x, y, 1, 1);

      // Cobble stones grid
      const stoneX = (x + (Math.floor(y / 8) % 2) * 4) % 8;
      const stoneY = y % 8;
      if (stoneX >= 1 && stoneX <= 6 && stoneY >= 1 && stoneY <= 5) {
        const stonePick = hash2(Math.floor(x / 8), Math.floor(y / 8), 89);
        if (stonePick > 0.32) {
          const isHighlight = stoneY === 1 || stoneX === 1;
          pathCtx.fillStyle = isHighlight ? '#857460' : stonePick > 0.65 ? '#706252' : '#635648';
          pathCtx.fillRect(x, y, 1, 1);
          pathBumpCtx.fillStyle = isHighlight ? '#c8c8c8' : '#a4a4a4';
          pathBumpCtx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // 3. Outer forest meadow grass (32x32)
  const [meadowC, meadowCtx] = makeCanvas(32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const h = hash2(x, y, 131);
      meadowCtx.fillStyle =
        h < 0.3 ? '#1f361d' : h < 0.65 ? '#264223' : h < 0.9 ? '#2f502a' : '#3a5f32';
      meadowCtx.fillRect(x, y, 1, 1);
    }
  }

  // 4. Half-timbered cottage plaster wall (32x32)
  const [wallC, wallCtx] = makeCanvas(32);
  wallCtx.fillStyle = '#efe2c6';
  wallCtx.fillRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const h = hash2(x, y, 211);
      if (h > 0.72) {
        wallCtx.fillStyle = '#e2d1b1';
        wallCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  // Dark oak beams (horizontal + vertical + diagonal brace)
  wallCtx.fillStyle = '#4c301c';
  wallCtx.fillRect(0, 0, 32, 3);
  wallCtx.fillRect(0, 15, 32, 3);
  wallCtx.fillRect(0, 29, 32, 3);
  wallCtx.fillRect(0, 0, 3, 32);
  wallCtx.fillRect(15, 0, 3, 32);
  wallCtx.fillRect(29, 0, 3, 32);
  for (let i = 3; i < 15; i++) {
    wallCtx.fillRect(i, i, 2, 2);
    wallCtx.fillRect(31 - i, i, 2, 2);
  }

  // 5. Terracotta pixel roof shingles (32x32)
  const [roofC, roofCtx] = makeCanvas(32);
  for (let y = 0; y < 32; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < 32; x++) {
      const shiftedX = (x + (row % 2) * 4) % 8;
      const localY = y % 4;
      const h = hash2(Math.floor(x / 8), row, 307);
      if (localY === 3 || shiftedX === 0) {
        roofCtx.fillStyle = '#5e2318';
      } else if (localY === 0) {
        roofCtx.fillStyle = '#c45435';
      } else {
        roofCtx.fillStyle = h > 0.5 ? '#a83e26' : '#96341f';
      }
      roofCtx.fillRect(x, y, 1, 1);
    }
  }

  // 6. Pine bark (16x16)
  const [barkC, barkCtx] = makeCanvas(16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = hash2(x, Math.floor(y / 2), 401);
      barkCtx.fillStyle = x % 4 === 0 ? '#2b1b10' : h > 0.55 ? '#543822' : '#402918';
      barkCtx.fillRect(x, y, 1, 1);
    }
  }

  // 7. Soft radial contact shadow (64x64)
  const [shadowC, shadowCtx] = makeCanvas(64);
  const grad = shadowCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(8, 12, 10, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 12, 10, 0.32)');
  grad.addColorStop(1, 'rgba(8, 12, 10, 0.0)');
  shadowCtx.fillStyle = grad;
  shadowCtx.fillRect(0, 0, 64, 64);

  const hedgeMap = configureRetroTexture(hedgeC, true, maxAniso, 1, 1);
  const hedgeBump = configureRetroTexture(hedgeBumpC, false, maxAniso, 1, 1);
  const pathMap = configureRetroTexture(pathC, true, maxAniso, 1, 1);
  const pathBump = configureRetroTexture(pathBumpC, false, maxAniso, 1, 1);
  const meadowMap = configureRetroTexture(meadowC, true, maxAniso, 32, 32);
  const cottageWallMap = configureRetroTexture(wallC, true, maxAniso, 2, 1);
  const cottageRoofMap = configureRetroTexture(roofC, true, maxAniso, 3, 2);
  const barkMap = configureRetroTexture(barkC, true, maxAniso, 1, 2);

  const contactShadowMap = new THREE.CanvasTexture(shadowC);
  contactShadowMap.needsUpdate = true;

  return {
    hedgeMap,
    hedgeBump,
    pathMap,
    pathBump,
    meadowMap,
    cottageWallMap,
    cottageRoofMap,
    barkMap,
    contactShadowMap,
    dispose: () => {
      hedgeMap.dispose();
      hedgeBump.dispose();
      pathMap.dispose();
      pathBump.dispose();
      meadowMap.dispose();
      cottageWallMap.dispose();
      cottageRoofMap.dispose();
      barkMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
