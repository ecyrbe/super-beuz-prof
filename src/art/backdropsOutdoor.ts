import { mulberry32, pixelCircle, pixelText, rect, type Ctx } from './canvasPrimitives';
import { steppedRoof, tree, windows } from './backdropDrawHelpers';

export function drawCampus(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, 12, '#9bdc86');
  rect(ctx, 0, floor + 12, w, 10, '#7cc96d');
  rect(ctx, 0, floor + 22, w, 8, '#5fae5a');

  const baseY = floor;
  // Left building
  rect(ctx, 20, baseY - 70, 152, 70, '#f4e6c6');
  rect(ctx, 20, baseY - 70, 152, 6, '#e0704a');
  rect(ctx, 26, baseY - 78, 140, 8, '#e0704a');
  rect(ctx, 20, baseY - 8, 152, 8, '#dcc9a2');
  rect(ctx, 88, baseY - 22, 16, 22, '#8a5a34');
  const rng1 = mulberry32(11);
  windows(ctx, 34, baseY - 58, 8, 2, 10, 12, 8, 8, '#a5d3f0', '#7fb5dd', rng1);

  // Clock tower + right library building
  rect(ctx, 204, baseY - 112, 46, 112, '#f4e6c6');
  rect(ctx, 204, baseY - 112, 46, 6, '#e0704a');
  steppedRoof(ctx, 227, baseY - 148, baseY - 112, 30, '#d9633f', 4);
  rect(ctx, 226, baseY - 162, 2, 16, '#8a5a34');
  rect(ctx, 228, baseY - 162, 12, 7, '#ffc84a');
  pixelCircle(ctx, 227, baseY - 88, 14, '#7a5230', 2);
  pixelCircle(ctx, 227, baseY - 88, 11, '#fffaf0', 2);
  rect(ctx, 226, baseY - 97, 2, 10, '#39324f');
  rect(ctx, 227, baseY - 89, 8, 2, '#39324f');
  rect(ctx, 204, baseY - 8, 46, 8, '#dcc9a2');

  rect(ctx, 336, baseY - 64, 178, 64, '#f0dcae');
  rect(ctx, 336, baseY - 64, 178, 6, '#d0603f');
  rect(ctx, 344, baseY - 71, 162, 7, '#d0603f');
  rect(ctx, 336, baseY - 8, 178, 8, '#d9c79e');
  const rng2 = mulberry32(23);
  windows(ctx, 350, baseY - 52, 10, 2, 10, 11, 7, 7, '#a5d3f0', '#7fb5dd', rng2);
  rect(ctx, 412, baseY - 20, 14, 20, '#8a5a34');

  rect(ctx, 580, baseY - 50, 132, 50, '#f6ead0');
  rect(ctx, 580, baseY - 50, 132, 6, '#c96f4a');
  rect(ctx, 588, baseY - 56, 116, 6, '#c96f4a');
  const rng3 = mulberry32(37);
  windows(ctx, 594, baseY - 40, 6, 1, 12, 12, 4, 0, '#a5d3f0', '#7fb5dd', rng3);

  // Trees in front
  tree(ctx, 8, baseY + 4, 26, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 190, baseY + 4, 30, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 306, baseY + 4, 28, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 546, baseY + 4, 30, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 740, baseY + 4, 28, '#58b86a', '#7ad183', '#3f9457');
}

export function drawCity(ctx: Ctx, w: number, h: number): void {
  const floor = h - 26;
  rect(ctx, 0, floor, w, 10, '#cdc7db');
  rect(ctx, 0, floor + 10, w, 8, '#b0aac8');
  rect(ctx, 0, floor + 18, w, 8, '#938daf');

  const rng = mulberry32(101);
  const palettes: ReadonlyArray<[string, string]> = [
    ['#8f9bd8', '#7a86c6'],
    ['#b79ad9', '#9d82c4'],
    ['#e2a48f', '#c98b78'],
    ['#7fb3cf', '#699cba'],
    ['#e8b97a', '#cfa062'],
  ];
  let x = 14;
  let index = 0;
  while (x < w - 20) {
    const bw = 34 + Math.floor(rng() * 24);
    const bh = 52 + Math.floor(rng() * 76);
    const [body, shade] = palettes[index % palettes.length];
    rect(ctx, x, floor - bh, bw, bh, body);
    rect(ctx, x + bw - 8, floor - bh, 8, bh, shade);
    rect(ctx, x, floor - bh, bw, 3, shade);
    const cols = Math.floor((bw - 10) / 9);
    windows(ctx, x + 5, floor - bh + 10, cols, Math.floor((bh - 16) / 12), 5, 7, 4, 5, '#ffe38a', '#f2bd4f', rng);
    if (index % 3 === 0) {
      rect(ctx, x + Math.floor(bw / 2), floor - bh - 14, 2, 14, shade);
      rect(ctx, x + Math.floor(bw / 2) - 2, floor - bh - 16, 6, 3, '#ff5f7a');
    }
    x += bw + 6 + Math.floor(rng() * 10);
    index++;
  }
}

export function drawHospital(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, 12, '#e4edf1');
  rect(ctx, 0, floor + 12, w, 10, '#c6d5dc');
  rect(ctx, 0, floor + 22, w, 8, '#a7bac4');
  const baseY = floor;

  // Main block
  rect(ctx, 44, baseY - 88, 196, 88, '#ffffff');
  rect(ctx, 44, baseY - 88, 196, 8, '#4bb8b0');
  rect(ctx, 44, baseY - 8, 196, 8, '#dfeaee');
  rect(ctx, 236, baseY - 88, 8, 88, '#e2eff3');
  const rng = mulberry32(55);
  windows(ctx, 60, baseY - 68, 8, 3, 14, 11, 8, 8, '#bfe6f2', '#9fd2e4', rng);
  // Red cross sign
  rect(ctx, 124, baseY - 86, 36, 30, '#ffffff');
  rect(ctx, 136, baseY - 82, 12, 22, '#e45b55');
  rect(ctx, 130, baseY - 74, 24, 6, '#e45b55');
  // Entrance
  rect(ctx, 104, baseY - 22, 38, 22, '#6f9fb2');
  rect(ctx, 118, baseY - 16, 10, 16, '#d6f1f7');
  rect(ctx, 96, baseY - 26, 54, 5, '#4bb8b0');

  // Right wing
  rect(ctx, 300, baseY - 58, 128, 58, '#f7fbfc');
  rect(ctx, 300, baseY - 58, 128, 6, '#62c3bc');
  rect(ctx, 300, baseY - 8, 128, 8, '#dfeaee');
  const rng2 = mulberry32(67);
  windows(ctx, 312, baseY - 46, 6, 2, 12, 10, 7, 7, '#bfe6f2', '#9fd2e4', rng2);

  // Far wing
  rect(ctx, 500, baseY - 78, 180, 78, '#ffffff');
  rect(ctx, 500, baseY - 78, 180, 8, '#4bb8b0');
  rect(ctx, 500, baseY - 8, 180, 8, '#dfeaee');
  rect(ctx, 660, baseY - 78, 8, 78, '#e2eff3');
  const rng3 = mulberry32(79);
  windows(ctx, 516, baseY - 62, 8, 3, 12, 10, 7, 8, '#bfe6f2', '#9fd2e4', rng3);

  tree(ctx, 280, baseY + 4, 22, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 474, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 724, baseY + 4, 26, '#62c98c', '#84dba4', '#44a271');
}

export function drawBank(ctx: Ctx, w: number, h: number): void {
  const floor = h - 28;
  rect(ctx, 0, floor, w, 11, '#d9dfec');
  rect(ctx, 0, floor + 11, w, 9, '#bcc5da');
  rect(ctx, 0, floor + 20, w, 8, '#9ea9c3');
  const baseY = floor;

  const glassTower = (x: number, bw: number, bh: number, body: string, shade: string, seed: number): void => {
    rect(ctx, x, baseY - bh, bw, bh, body);
    rect(ctx, x + bw - 8, baseY - bh, 8, bh, shade);
    rect(ctx, x, baseY - bh, bw, 4, '#f0c04a');
    const rng = mulberry32(seed);
    for (let gy = baseY - bh + 12; gy < baseY - 12; gy += 14) {
      for (let gx = x + 5; gx < x + bw - 10; gx += 12) {
        rect(ctx, gx, gy, 8, 8, rng() < 0.65 ? '#dff1ff' : '#a9cdee');
      }
    }
    rect(ctx, x + Math.floor(bw / 3), baseY - bh - 10, 3, 10, '#f0c04a');
    rect(ctx, x + Math.floor((bw * 2) / 3), baseY - bh - 14, 3, 14, '#f0c04a');
  };

  glassTower(22, 70, 122, '#7fa6da', '#5f86bb', 3);
  glassTower(110, 52, 88, '#93b6e6', '#6f93c6', 5);

  // Classical bank facade
  const bx = 214;
  const bw = 210;
  rect(ctx, bx, baseY - 74, bw, 74, '#ece7db');
  rect(ctx, bx, baseY - 74, bw, 6, '#cfc8b8');
  for (let i = 0; i < 6; i++) {
    const cx = bx + 22 + i * 33;
    rect(ctx, cx, baseY - 60, 12, 54, '#f8f4ea');
    rect(ctx, cx + 10, baseY - 60, 2, 54, '#cfc8b8');
    rect(ctx, cx - 2, baseY - 64, 16, 5, '#e0dacb');
    rect(ctx, cx - 2, baseY - 8, 16, 5, '#e0dacb');
  }
  // Pediment
  steppedRoof(ctx, bx + bw / 2, baseY - 104, baseY - 74, bw / 2, '#e9d9b2', 3);
  pixelCircle(ctx, bx + bw / 2, baseY - 88, 8, '#f0c04a', 2);
  rect(ctx, bx + bw / 2 - 1, baseY - 93, 2, 10, '#a87c20');
  rect(ctx, bx + bw / 2 - 4, baseY - 90, 3, 2, '#a87c20');
  rect(ctx, bx + bw / 2 + 1, baseY - 90, 3, 2, '#a87c20');
  // Basement band
  rect(ctx, bx, baseY - 14, bw, 14, '#d5cfc2');

  glassTower(510, 86, 138, '#6b93c9', '#4f77ad', 9);
  glassTower(626, 100, 96, '#86ace0', '#6588bd', 13);

  tree(ctx, 198, baseY + 4, 22, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 474, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
  tree(ctx, 746, baseY + 4, 24, '#62c98c', '#84dba4', '#44a271');
}

export function drawTower(ctx: Ctx, w: number, h: number): void {
  const floor = h - 28;
  rect(ctx, 0, floor, w, 11, '#cdb0c8');
  rect(ctx, 0, floor + 11, w, 9, '#b091b0');
  rect(ctx, 0, floor + 20, w, 8, '#927594');
  const baseY = floor;

  // Rolling hills in the back
  pixelCircle(ctx, 90, baseY + 14, 52, '#c9a4bd', 4);
  pixelCircle(ctx, 250, baseY + 22, 44, '#d5b3c8', 4);
  pixelCircle(ctx, 720, baseY + 16, 56, '#c9a4bd', 4);

  // Side turrets
  rect(ctx, 296, baseY - 108, 32, 108, '#5b4a8a');
  rect(ctx, 318, baseY - 108, 10, 108, '#463873');
  steppedRoof(ctx, 312, baseY - 148, baseY - 108, 22, '#3b2d63', 4);
  rect(ctx, 311, baseY - 158, 2, 12, '#ffc84a');
  rect(ctx, 440, baseY - 108, 32, 108, '#5b4a8a');
  rect(ctx, 462, baseY - 108, 10, 108, '#463873');
  steppedRoof(ctx, 456, baseY - 148, baseY - 108, 22, '#3b2d63', 4);
  rect(ctx, 455, baseY - 158, 2, 12, '#ffc84a');

  // Main keep
  rect(ctx, 332, baseY - 152, 104, 152, '#5b4a8a');
  rect(ctx, 418, baseY - 152, 18, 152, '#463873');
  rect(ctx, 332, baseY - 152, 104, 6, '#7a68ad');
  // Battlements
  for (let i = 0; i < 7; i++) {
    rect(ctx, 332 + i * 16, baseY - 164, 9, 12, '#5b4a8a');
  }
  // Central spire
  steppedRoof(ctx, 384, baseY - 214, baseY - 164, 40, '#3b2d63', 4);
  rect(ctx, 383, baseY - 228, 2, 18, '#ffc84a');
  rect(ctx, 385, baseY - 228, 14, 8, '#e02358');
  // Gold windows
  const rng = mulberry32(207);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 348 + col * 30;
      const wy = baseY - 140 + row * 30;
      rect(ctx, wx, wy, 12, 18, rng() < 0.75 ? '#ffd75e' : '#e8b23c');
      rect(ctx, wx + 4, wy + 4, 4, 14, '#c28f22');
    }
  }
  // Door
  rect(ctx, 372, baseY - 34, 24, 34, '#2e2450');
  rect(ctx, 375, baseY - 30, 18, 30, '#ffc84a');
  rect(ctx, 383, baseY - 30, 2, 30, '#a87c20');
  // Banners
  rect(ctx, 344, baseY - 96, 10, 26, '#e02358');
  rect(ctx, 414, baseY - 96, 10, 26, '#e02358');
  rect(ctx, 347, baseY - 70, 4, 6, '#e02358');
  rect(ctx, 417, baseY - 70, 4, 6, '#e02358');

  // Golden path
  rect(ctx, 360, floor, 48, 10, '#ffd75e');
  rect(ctx, 364, floor + 10, 40, 18, '#e8b23c');
}

// ---------------------------------------------------------------------------
// World journey backdrops: highway, airport, train station, castle, WC
// ---------------------------------------------------------------------------

export function drawHighway(ctx: Ctx, w: number, _h: number): void {
  pixelCircle(ctx, 80, 170, 78, '#8fce7c', 4);
  pixelCircle(ctx, 236, 186, 96, '#7cc96d', 4);
  pixelCircle(ctx, 430, 174, 82, '#8fce7c', 4);
  pixelCircle(ctx, 636, 188, 102, '#7cc96d', 4);
  pixelCircle(ctx, 560, 162, 54, '#9bdc86', 4);
  rect(ctx, 0, 132, w, 34, '#7cc96d');
  rect(ctx, 0, 132, w, 8, '#9bdc86');
  rect(ctx, 0, 158, w, 8, '#5fae5a');

  // Small farmhouse in the fields.
  rect(ctx, 322, 116, 46, 24, '#f4e6c6');
  steppedRoof(ctx, 345, 100, 116, 24, '#d9633f', 4);
  rect(ctx, 340, 124, 10, 16, '#8a5a34');
  rect(ctx, 330, 122, 8, 8, '#a5d3f0');

  for (const [tx, size] of [
    [56, 30],
    [150, 24],
    [286, 24],
    [500, 28],
    [586, 22],
    [718, 30],
  ] as const) {
    tree(ctx, tx, 160, size, '#58b86a', '#7ad183', '#3f9457');
  }

  // Guardrail, road surface and markings.
  for (let x = 10; x < w; x += 28) rect(ctx, x, 158, 4, 12, '#8f96a8');
  rect(ctx, 0, 162, w, 3, '#d6d1c3');
  rect(ctx, 0, 165, w, 2, '#9aa3b8');
  rect(ctx, 0, 167, w, 36, '#6f7890');
  rect(ctx, 0, 173, w, 28, '#8f96a8');
  rect(ctx, 0, 201, w, 15, '#5c647a');
  rect(ctx, 0, 174, w, 2, '#fbf8f0');
  rect(ctx, 0, 199, w, 2, '#d6d1c3');
  for (let x = 8; x < w; x += 60) rect(ctx, x, 185, 28, 4, '#fbf8f0');

  // Overhead gantry sign: AÉROPORT LYON.
  rect(ctx, 358, 100, 8, 72, '#8f96a8');
  rect(ctx, 514, 100, 8, 72, '#8f96a8');
  rect(ctx, 352, 98, 176, 6, '#c2c8d6');
  rect(ctx, 352, 104, 176, 2, '#8f96a8');
  rect(ctx, 388, 76, 116, 40, '#fbf8f0');
  rect(ctx, 391, 79, 110, 34, '#2f8f5b');
  pixelText(ctx, 'AÉROPORT', 446, 91, 10, '#fbf8f0');
  pixelText(ctx, 'LYON ↑', 446, 103, 7, '#fff0c8');

  // Blue motorway sign.
  rect(ctx, 92, 120, 5, 42, '#8f96a8');
  rect(ctx, 58, 84, 104, 42, '#fbf8f0');
  rect(ctx, 61, 87, 98, 36, '#3f7cc9');
  pixelText(ctx, 'A6', 82, 100, 11, '#fbf8f0');
  pixelText(ctx, 'LYON', 124, 100, 9, '#ffd95e');
  pixelText(ctx, 'PÉAGE 2 km', 110, 113, 6, '#fbf8f0');

  // Péage toll plaza on the right.
  rect(ctx, 608, 106, 152, 12, '#34426b');
  rect(ctx, 608, 106, 152, 3, '#5b6a8c');
  rect(ctx, 600, 116, 168, 4, '#8f96a8');
  rect(ctx, 658, 84, 68, 16, '#34426b');
  pixelText(ctx, 'PÉAGE', 692, 92, 8, '#ffd95e');
  for (const bx of [618, 650, 682, 714]) {
    rect(ctx, bx, 120, 12, 62, '#d6d1c3');
    rect(ctx, bx + 2, 124, 8, 14, '#a9d6f0');
    rect(ctx, bx, 164, 12, 18, '#8f96a8');
  }
  for (const by of [146, 160]) {
    for (let i = 0; i < 9; i++) {
      rect(ctx, 630 + i * 11, by, 11, 4, i % 2 === 0 ? '#e02358' : '#fbf8f0');
    }
  }

  const car = (x: number, y: number, body: string): void => {
    rect(ctx, x, y, 30, 10, body);
    rect(ctx, x + 6, y - 5, 16, 6, body);
    rect(ctx, x + 8, y - 4, 12, 4, '#cdeeff');
    rect(ctx, x + 3, y + 9, 5, 3, '#1f1830');
    rect(ctx, x + 21, y + 9, 5, 3, '#1f1830');
  };
  car(196, 188, '#ffd95e');
  car(470, 178, '#e02358');
  car(636, 190, '#fbf8f0');
}

export function drawAirport(ctx: Ctx, w: number, _h: number): void {
  rect(ctx, 0, 168, w, 48, '#c2c8d6');
  rect(ctx, 0, 168, w, 4, '#d6d1c3');
  for (let x = 0; x < w; x += 64) rect(ctx, x, 172, 2, 44, '#aeb5c6');
  for (let x = 20; x < w; x += 70) rect(ctx, x, 188, 36, 3, '#ffd95e');
  for (let x = 50; x < w; x += 110) rect(ctx, x, 204, 24, 3, '#ffd95e');
  rect(ctx, 0, 210, w, 6, '#7cc96d');

  // Terminal glass facade.
  rect(ctx, 140, 112, 340, 60, '#bfe0f5');
  for (let x = 150; x < 470; x += 26) {
    rect(ctx, x, 118, 18, 48, '#eaf8ff');
    rect(ctx, x + 3, 122, 3, 40, '#ffffff');
  }
  for (let x = 140; x <= 480; x += 34) rect(ctx, x, 112, 5, 60, '#8f96a8');
  rect(ctx, 140, 168, 340, 6, '#6f7890');

  // Sweeping bird-wing roof.
  for (let x = 104; x <= 516; x += 4) {
    const t = (x - 104) / 412;
    const arch = Math.sin(t * Math.PI);
    const y = Math.round(110 - arch * 40 - Math.sin(t * Math.PI * 2) * 5);
    rect(ctx, x, y, 4, 9, '#fbf8f0');
    rect(ctx, x, y + 6, 4, 4, '#c2c8d6');
    if (Math.round(x / 4) % 8 === 0) rect(ctx, x + 1, y + 10, 2, Math.max(2, 112 - (y + 10)), '#8f96a8');
  }
  rect(ctx, 164, 100, 292, 16, '#34426b');
  pixelText(ctx, 'AÉROPORT LYON', 310, 108, 10, '#fbf8f0');
  rect(ctx, 282, 136, 56, 36, '#34426b');
  rect(ctx, 286, 140, 22, 32, '#a9d6f0');
  rect(ctx, 312, 140, 22, 32, '#a9d6f0');

  // Control tower.
  rect(ctx, 628, 52, 20, 118, '#e4e0d4');
  rect(ctx, 640, 52, 8, 118, '#c2c8d6');
  rect(ctx, 614, 30, 48, 24, '#a9d6f0');
  rect(ctx, 610, 26, 56, 6, '#fbf8f0');
  rect(ctx, 610, 52, 56, 5, '#6f7890');
  for (let x = 622; x < 660; x += 10) rect(ctx, x, 32, 6, 18, '#eaf8ff');
  rect(ctx, 635, 12, 4, 16, '#8f96a8');
  rect(ctx, 632, 9, 10, 4, '#e02358');
  rect(ctx, 636, 168, 12, 22, '#8f96a8');

  // Parked airliner on the left.
  rect(ctx, 24, 140, 190, 16, '#fbf8f0');
  rect(ctx, 24, 152, 190, 5, '#d6d1c3');
  ctx.fillStyle = '#fbf8f0';
  ctx.beginPath();
  ctx.moveTo(214, 140);
  ctx.quadraticCurveTo(236, 144, 238, 150);
  ctx.quadraticCurveTo(236, 156, 214, 156);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 212, 141, 14, 5, '#34426b');
  rect(ctx, 220, 142, 5, 4, '#cdeeff');
  for (let x = 52; x < 204; x += 14) rect(ctx, x, 146, 8, 4, '#3f7cc9');
  ctx.fillStyle = '#3f7cc9';
  ctx.beginPath();
  ctx.moveTo(26, 116);
  ctx.lineTo(60, 138);
  ctx.lineTo(26, 140);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 34, 122, 8, 8, '#ffd95e');
  ctx.fillStyle = '#e4e0d4';
  ctx.beginPath();
  ctx.moveTo(104, 148);
  ctx.lineTo(168, 132);
  ctx.lineTo(178, 134);
  ctx.lineTo(130, 156);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 128, 152, 28, 10, '#8f96a8');
  rect(ctx, 130, 154, 22, 4, '#5c647a');
  rect(ctx, 92, 156, 6, 12, '#39324f');
  rect(ctx, 84, 164, 20, 4, '#1f1830');
  rect(ctx, 196, 156, 6, 12, '#39324f');
  rect(ctx, 190, 164, 20, 4, '#1f1830');

  // Distant plane taking off.
  rect(ctx, 664, 66, 34, 6, '#fbf8f0');
  rect(ctx, 662, 63, 6, 6, '#3f7cc9');
  rect(ctx, 680, 61, 8, 3, '#d6d1c3');
  rect(ctx, 676, 70, 12, 3, '#d6d1c3');
  for (let x = 700; x < 752; x += 8) {
    rect(ctx, x, 68 - Math.round((x - 700) * 0.05), 6, 2, '#e4f4fc');
  }

  // Windsock, sign totem and ground equipment.
  rect(ctx, 572, 118, 4, 52, '#8f96a8');
  rect(ctx, 576, 120, 24, 8, '#ff8a3d');
  rect(ctx, 576, 128, 16, 6, '#fbf8f0');
  rect(ctx, 84, 118, 6, 50, '#8f96a8');
  rect(ctx, 42, 88, 90, 36, '#fbf8f0');
  rect(ctx, 45, 91, 84, 30, '#3f7cc9');
  pixelText(ctx, 'AÉROPORT', 87, 102, 9, '#fbf8f0');
  pixelText(ctx, 'LYON', 87, 113, 8, '#ffd95e');
  const cart = (x: number): void => {
    rect(ctx, x, 162, 26, 8, '#8f96a8');
    rect(ctx, x + 2, 156, 12, 7, '#733c1e');
    rect(ctx, x + 15, 158, 9, 5, '#a13a62');
    rect(ctx, x + 4, 170, 4, 4, '#1f1830');
    rect(ctx, x + 18, 170, 4, 4, '#1f1830');
  };
  cart(508);
  cart(542);
  for (const bx of [262, 292, 322, 352, 382]) rect(ctx, bx, 164, 4, 8, '#ffd95e');
}

export function drawLaunchpad(ctx: Ctx, w: number, _h: number): void {
  // Distant hills and apron.
  pixelCircle(ctx, 84, 172, 62, '#7cc96d', 4);
  pixelCircle(ctx, 668, 176, 74, '#8fce7c', 4);
  pixelCircle(ctx, 552, 178, 48, '#7cc96d', 4);
  rect(ctx, 0, 150, w, 28, '#7cc96d');
  rect(ctx, 0, 150, w, 5, '#9bdc86');

  // Concrete launch apron with hazard border and flame trench.
  rect(ctx, 0, 174, w, 42, '#b9c0c9');
  rect(ctx, 0, 174, w, 5, '#d6dce3');
  rect(ctx, 0, 207, w, 9, '#8f96a8');
  for (let x = 20; x < w; x += 72) rect(ctx, x, 182, 2, 24, '#a7aeb8');
  for (let x = 12; x < w; x += 28) {
    rect(ctx, x, 167, 14, 6, x % 56 === 12 ? '#ffd95e' : '#1f1830');
  }
  rect(ctx, 286, 176, 132, 20, '#39324f');
  rect(ctx, 286, 176, 132, 4, '#5c647a');
  rect(ctx, 294, 188, 116, 8, '#1f1830');

  // Control bunker on the left.
  rect(ctx, 36, 134, 94, 42, '#e4e0d4');
  rect(ctx, 36, 134, 94, 5, '#fbf8f0');
  rect(ctx, 36, 169, 94, 7, '#b9b6ab');
  rect(ctx, 46, 145, 32, 18, '#34426b');
  rect(ctx, 49, 148, 26, 12, '#4ff0e0');
  for (const [i, color] of ['#ff8a3d', '#ffd95e', '#3ddc84', '#e02358'].entries()) {
    rect(ctx, 85 + i * 10, 147, 6, 5, color);
  }
  rect(ctx, 72, 122, 4, 12, '#8f96a8');
  rect(ctx, 68, 118, 12, 4, '#e02358');
  rect(ctx, 58, 178, 52, 8, '#34426b');
  pixelText(ctx, 'CONTROL', 84, 182, 6, '#fbf8f0');

  // Gantry tower and service arms.
  const gx = 234;
  const gy = 26;
  rect(ctx, gx, gy, 12, 148, '#8f96a8');
  rect(ctx, gx + 34, gy, 12, 148, '#8f96a8');
  for (let y = gy + 6; y < 168; y += 18) {
    rect(ctx, gx + 2, y, 8, 4, '#c2c8d6');
    rect(ctx, gx + 36, y + 8, 8, 4, '#c2c8d6');
    rect(ctx, gx + 12, y + 4, 22, 2, '#6f7890');
    rect(ctx, gx + 12, y + 10, 22, 2, '#6f7890');
  }
  rect(ctx, gx - 4, gy - 4, 54, 8, '#34426b');
  rect(ctx, gx + 8, gy - 14, 4, 12, '#e02358');
  rect(ctx, gx + 44, 82, 36, 6, '#c2c8d6');
  rect(ctx, gx + 44, 86, 6, 8, '#8f96a8');
  rect(ctx, gx + 44, 116, 36, 6, '#c2c8d6');

  // Pas de tir sign.
  rect(ctx, 168, 20, 132, 22, '#2b2140');
  rect(ctx, 170, 22, 128, 18, '#ffd95e');
  rect(ctx, 172, 24, 124, 14, '#2f6b9b');
  pixelText(ctx, 'PAS DE TIR', 234, 31, 9, '#fff6d8');

  // Rocket on the pad, centred near the middle of the view.
  const rx = 330;
  pixelCircle(ctx, rx - 28, 172, 14, '#eef4fb', 4);
  pixelCircle(ctx, rx + 30, 174, 16, '#eef4fb', 4);
  pixelCircle(ctx, rx, 176, 18, '#ffffff', 4);
  pixelCircle(ctx, rx - 8, 168, 10, '#d6e6f2', 4);
  pixelCircle(ctx, rx + 12, 168, 12, '#e4f4fc', 4);
  for (const bx of [rx - 44, rx + 28]) {
    rect(ctx, bx, 92, 16, 70, '#fbf8f0');
    rect(ctx, bx + 10, 92, 6, 70, '#c2c8d6');
    steppedRoof(ctx, bx + 8, 74, 92, 10, '#e02358', 3);
    rect(ctx, bx, 150, 16, 6, '#e02358');
    rect(ctx, bx + 3, 156, 10, 8, '#ff8a3d');
  }
  ctx.fillStyle = '#e02358';
  ctx.beginPath();
  ctx.moveTo(rx - 26, 126);
  ctx.lineTo(rx - 50, 162);
  ctx.lineTo(rx - 26, 154);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(rx + 26, 126);
  ctx.lineTo(rx + 50, 162);
  ctx.lineTo(rx + 26, 154);
  ctx.closePath();
  ctx.fill();
  rect(ctx, rx - 28, 46, 56, 116, '#fbf8f0');
  rect(ctx, rx + 10, 46, 18, 116, '#d6e1ec');
  rect(ctx, rx - 28, 46, 4, 116, '#ffffff');
  steppedRoof(ctx, rx, 6, 46, 28, '#e02358', 3);
  rect(ctx, rx - 28, 46, 56, 5, '#c2c8d6');
  rect(ctx, rx - 28, 60, 56, 8, '#e02358');
  rect(ctx, rx - 28, 142, 56, 10, '#e02358');
  rect(ctx, rx - 28, 142, 56, 3, '#ff8a3d');
  pixelCircle(ctx, rx, 84, 10, '#34426b', 2);
  pixelCircle(ctx, rx, 84, 7, '#7fb7ee', 2);
  rect(ctx, rx - 4, 78, 3, 4, '#eaf8ff');
  pixelCircle(ctx, rx, 106, 6, '#34426b', 2);
  pixelCircle(ctx, rx, 106, 4, '#7fb7ee', 2);
  rect(ctx, rx - 18, 162, 36, 6, '#39324f');
  rect(ctx, rx - 12, 168, 24, 4, '#1f1830');

  // Fuel tanks, pipes and radar dish on the right.
  const tank = (x: number): void => {
    rect(ctx, x, 142, 30, 32, '#fbf8f0');
    rect(ctx, x + 20, 142, 10, 32, '#c2c8d6');
    pixelCircle(ctx, x + 15, 140, 15, '#e4e0d4', 2);
    pixelCircle(ctx, x + 18, 136, 11, '#ffffff', 2);
    rect(ctx, x, 160, 30, 4, '#8f96a8');
    pixelCircle(ctx, x + 15, 154, 4, '#e02358', 2);
  };
  tank(474);
  tank(514);
  rect(ctx, 462, 172, 4, 14, '#8f96a8');
  rect(ctx, 550, 168, 4, 18, '#8f96a8');
  rect(ctx, 462, 166, 62, 3, '#c2c8d6');
  rect(ctx, 620, 144, 6, 36, '#8f96a8');
  rect(ctx, 604, 126, 38, 6, '#c2c8d6');
  pixelCircle(ctx, 622, 134, 12, '#e4e0d4', 2);
  pixelCircle(ctx, 622, 134, 8, '#fbf8f0', 2);
  rect(ctx, 624, 136, 14, 4, '#8f96a8');

  // Small service cart and guidance lights.
  rect(ctx, 156, 168, 28, 8, '#ffd95e');
  rect(ctx, 160, 163, 12, 6, '#34426b');
  rect(ctx, 175, 165, 8, 5, '#e4e0d4');
  rect(ctx, 160, 176, 5, 4, '#1f1830');
  rect(ctx, 174, 176, 5, 4, '#1f1830');
  for (const lx of [286, 420]) {
    rect(ctx, lx, 174, 4, 18, '#8f96a8');
    pixelCircle(ctx, lx + 2, 172, 4, '#ffd95e', 2);
  }
}

export function drawGare(ctx: Ctx, w: number, _h: number): void {
  // Tracks and platform.
  rect(ctx, 0, 186, w, 30, '#736b64');
  for (let x = 0; x < w; x += 18) rect(ctx, x, 192, 8, 18, '#57331a');
  rect(ctx, 0, 196, w, 3, '#d6d1c3');
  rect(ctx, 0, 194, w, 1, '#8f96a8');
  rect(ctx, 0, 204, w, 3, '#d6d1c3');
  rect(ctx, 0, 202, w, 1, '#8f96a8');
  rect(ctx, 0, 170, w, 16, '#e4dcc8');
  rect(ctx, 0, 170, w, 3, '#fbf8f0');
  rect(ctx, 0, 182, w, 4, '#c9bfa9');
  rect(ctx, 0, 176, w, 2, '#ffd95e');

  // Station facade.
  rect(ctx, 240, 84, 288, 88, '#f4e6c6');
  rect(ctx, 240, 84, 288, 6, '#d9c79e');
  rect(ctx, 240, 164, 288, 8, '#c9b98f');
  for (const wx of [258, 308, 458, 498]) {
    rect(ctx, wx, 104, 26, 44, '#7a5c3a');
    rect(ctx, wx + 3, 108, 20, 36, '#a9d6f0');
    rect(ctx, wx + 6, 112, 4, 28, '#eaf8ff');
    pixelCircle(ctx, wx + 13, 104, 13, '#7a5c3a', 2);
    pixelCircle(ctx, wx + 13, 104, 9, '#a9d6f0', 2);
  }
  // Central arched entrance.
  rect(ctx, 350, 118, 68, 54, '#7a5c3a');
  pixelCircle(ctx, 384, 118, 34, '#7a5c3a', 2);
  rect(ctx, 356, 122, 56, 50, '#34426b');
  pixelCircle(ctx, 384, 122, 26, '#34426b', 2);
  rect(ctx, 362, 150, 18, 22, '#5b6a8c');
  rect(ctx, 388, 150, 18, 22, '#5b6a8c');
  rect(ctx, 320, 104, 128, 14, '#2b3f6b');
  pixelText(ctx, 'GARE MONTPARNASSE', 384, 111, 8, '#fbf8f0');

  // Clock tower.
  rect(ctx, 344, 24, 80, 82, '#f4e6c6');
  rect(ctx, 344, 24, 80, 6, '#d9c79e');
  rect(ctx, 410, 24, 14, 82, '#e5d5b0');
  rect(ctx, 340, 10, 88, 16, '#5b6a8c');
  steppedRoof(ctx, 384, -18, 10, 36, '#3f4c6b', 3);
  rect(ctx, 382, 0, 4, 12, '#8f96a8');
  rect(ctx, 386, 2, 16, 8, '#e02358');
  pixelCircle(ctx, 384, 62, 26, '#8a5a34', 2);
  pixelCircle(ctx, 384, 62, 22, '#fbf8f0', 2);
  rect(ctx, 383, 46, 2, 17, '#1f1830');
  rect(ctx, 384, 61, 14, 3, '#1f1830');
  rect(ctx, 383, 44, 2, 3, '#1f1830');
  rect(ctx, 356, 82, 8, 16, '#7a5c3a');
  rect(ctx, 404, 82, 8, 16, '#7a5c3a');

  // Left platform canopy + departures board + bench.
  rect(ctx, 12, 128, 210, 6, '#3f6b55');
  rect(ctx, 12, 134, 210, 4, '#2d5240');
  for (let x = 16; x < 220; x += 8) rect(ctx, x, 132, 3, 3, '#cdeeff');
  for (const px of [22, 96, 170, 214]) {
    rect(ctx, px, 134, 4, 38, '#2d5240');
    rect(ctx, px - 2, 132, 8, 4, '#3f6b55');
  }
  rect(ctx, 54, 136, 84, 30, '#34426b');
  rect(ctx, 57, 139, 78, 24, '#1f1830');
  for (let row = 0; row < 4; row++) {
    rect(ctx, 61, 142 + row * 5, 26, 2, '#ffd95e');
    rect(ctx, 93, 142 + row * 5, 16, 2, '#fbf8f0');
    rect(ctx, 115, 142 + row * 5, 16, 2, '#c2c8d6');
  }
  rect(ctx, 150, 160, 30, 4, '#8a5a34');
  rect(ctx, 154, 164, 3, 8, '#57331a');
  rect(ctx, 174, 164, 3, 8, '#57331a');
  rect(ctx, 124, 158, 12, 14, '#a13a62');
  rect(ctx, 126, 154, 8, 4, '#733c1e');
  rect(ctx, 232, 114, 4, 58, '#2d5240');

  // TGV parked on the right.
  rect(ctx, 560, 144, 210, 34, '#e4e0d4');
  rect(ctx, 560, 150, 210, 5, '#3f7cc9');
  rect(ctx, 560, 172, 210, 6, '#b9b6ab');
  ctx.fillStyle = '#e4e0d4';
  ctx.beginPath();
  ctx.moveTo(560, 148);
  ctx.quadraticCurveTo(510, 156, 498, 172);
  ctx.lineTo(498, 178);
  ctx.lineTo(560, 178);
  ctx.closePath();
  ctx.fill();
  rect(ctx, 512, 158, 24, 6, '#34426b');
  rect(ctx, 520, 159, 10, 4, '#cdeeff');
  for (let x = 584; x < 760; x += 22) rect(ctx, x, 154, 14, 8, '#34426b');
  for (let x = 590; x < 760; x += 22) rect(ctx, x + 2, 155, 4, 5, '#cdeeff');
  rect(ctx, 570, 160, 22, 3, '#ffd95e');
  for (const bx of [540, 620, 700]) {
    rect(ctx, bx, 178, 40, 6, '#39324f');
    rect(ctx, bx + 4, 182, 10, 4, '#1f1830');
    rect(ctx, bx + 24, 182, 10, 4, '#1f1830');
  }
  rect(ctx, 276, 142, 4, 30, '#2d5240');
  rect(ctx, 252, 130, 52, 16, '#3f7cc9');
  pixelText(ctx, 'NANTES', 278, 138, 7, '#fbf8f0');
  rect(ctx, 474, 138, 4, 36, '#2d5240');
  rect(ctx, 464, 130, 24, 10, '#fbf8f0');
  pixelText(ctx, 'VOIE 7', 476, 136, 5, '#34426b');
}

export function drawCastel(ctx: Ctx, w: number, _h: number): void {
  const stone = '#d9c2a0';
  const stoneShade = '#b79a78';
  const slate = '#5b6a8c';
  const slateDark = '#3f4c6b';

  rect(ctx, 0, 176, w, 40, '#7cc96d');
  rect(ctx, 0, 176, w, 6, '#9bdc86');

  // Curtain wall with crenellations.
  rect(ctx, 60, 104, 648, 64, stone);
  rect(ctx, 60, 158, 648, 10, stoneShade);
  for (let x = 64; x < 708; x += 18) rect(ctx, x, 96, 10, 10, stone);
  for (let x = 92; x < 700; x += 60) {
    if (x > 220 && x < 320) continue;
    rect(ctx, x, 124, 4, 14, '#6b5a48');
  }

  // Left round tower.
  rect(ctx, 96, 76, 56, 92, stone);
  rect(ctx, 136, 76, 16, 92, stoneShade);
  rect(ctx, 92, 150, 64, 18, stoneShade);
  steppedRoof(ctx, 124, 30, 76, 34, slateDark, 4);
  rect(ctx, 122, 18, 4, 14, '#ffc84a');
  rect(ctx, 126, 20, 18, 9, '#3f7cc9');
  for (const wy of [102, 126]) {
    rect(ctx, 120, wy, 8, 14, '#3a3240');
    pixelCircle(ctx, 124, wy, 4, '#3a3240', 2);
  }

  // Right round tower.
  rect(ctx, 608, 72, 58, 96, stone);
  rect(ctx, 650, 72, 16, 96, stoneShade);
  rect(ctx, 604, 150, 66, 18, stoneShade);
  steppedRoof(ctx, 637, 24, 72, 36, slateDark, 4);
  rect(ctx, 635, 12, 4, 14, '#ffc84a');
  rect(ctx, 639, 14, 18, 9, '#ffd95e');
  rect(ctx, 632, 100, 8, 14, '#3a3240');
  pixelCircle(ctx, 636, 100, 4, '#3a3240', 2);

  // Central keep.
  rect(ctx, 330, 44, 108, 124, stone);
  rect(ctx, 414, 44, 24, 124, stoneShade);
  rect(ctx, 330, 44, 108, 6, '#e7d3b2');
  rect(ctx, 326, 154, 116, 14, stoneShade);
  for (let x = 330; x < 438; x += 18) rect(ctx, x, 34, 11, 12, stone);
  rect(ctx, 350, 16, 68, 20, slate);
  steppedRoof(ctx, 384, 0, 18, 40, slateDark, 3);
  rect(ctx, 382, 0, 4, 8, '#ffc84a');
  for (const wy of [66, 96]) {
    for (const wx of [348, 368, 398, 418]) {
      rect(ctx, wx, wy, 8, 16, '#3a3240');
      pixelCircle(ctx, wx + 4, wy, 4, '#3a3240', 2);
    }
  }
  const banner = (x: number, y: number, color: string): void => {
    rect(ctx, x, y, 12, 24, color);
    rect(ctx, x, y + 20, 4, 4, color);
    rect(ctx, x + 8, y + 20, 4, 4, color);
    rect(ctx, x + 3, y + 7, 6, 8, '#ffd95e');
  };
  banner(336, 84, '#3f7cc9');
  banner(430, 84, '#e02358');

  // Gatehouse.
  rect(ctx, 226, 92, 66, 76, '#e4d0ad');
  rect(ctx, 226, 92, 66, 5, '#c9b490');
  for (let x = 228; x < 292; x += 16) rect(ctx, x, 84, 9, 10, '#e4d0ad');
  rect(ctx, 244, 122, 30, 46, '#3a3240');
  pixelCircle(ctx, 259, 122, 15, '#3a3240', 2);
  for (let x = 248; x <= 268; x += 7) rect(ctx, x, 104, 2, 42, '#8f96a8');
  rect(ctx, 246, 128, 26, 2, '#8f96a8');

  // Moat and drawbridge.
  rect(ctx, 40, 166, 688, 22, '#6fb7d9');
  rect(ctx, 40, 166, 688, 3, '#a9e0f0');
  for (let x = 60; x < 720; x += 34) rect(ctx, x, 174 + (x % 3), 18, 2, '#8fcbe6');
  rect(ctx, 40, 172, 186, 4, '#b79a78');
  rect(ctx, 294, 172, 434, 4, '#b79a78');
  rect(ctx, 230, 166, 58, 8, '#8a5a34');
  rect(ctx, 230, 166, 58, 2, '#a66b45');
  for (let x = 234; x < 286; x += 10) rect(ctx, x, 168, 2, 6, '#57331a');

  // Foreground hedges, flowers and trees.
  for (const [bx, bw] of [
    [130, 34],
    [304, 30],
    [470, 34],
    [596, 30],
  ] as const) {
    rect(ctx, bx, 194, bw, 16, '#3f9457');
    pixelCircle(ctx, bx + 10, 194, 8, '#58b86a', 2);
    pixelCircle(ctx, bx + bw - 10, 194, 8, '#58b86a', 2);
    rect(ctx, bx, 192, bw, 4, '#7ad183');
  }
  const petals: ReadonlyArray<[number, number, string]> = [
    [80, 188, '#fbf8f0'],
    [120, 191, '#ffd95e'],
    [200, 186, '#ff8fb5'],
    [270, 192, '#fbf8f0'],
    [350, 188, '#ffd95e'],
    [430, 190, '#fbf8f0'],
    [520, 186, '#ff8fb5'],
    [580, 192, '#ffd95e'],
    [660, 188, '#fbf8f0'],
  ];
  for (const [x, y, color] of petals) rect(ctx, x, y, 2, 2, color);
  tree(ctx, 24, 180, 34, '#58b86a', '#7ad183', '#3f9457');
  tree(ctx, 744, 180, 36, '#58b86a', '#7ad183', '#3f9457');
}

