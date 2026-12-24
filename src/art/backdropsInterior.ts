import { mulberry32, pixelCircle, pixelText, rect, type Ctx } from './canvasPrimitives';

export function drawAmphiWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#f6ead0');
  // wood ceiling beam
  rect(ctx, 0, 0, w, 16, '#c98a4b');
  rect(ctx, 0, 0, w, 4, '#e0aa6b');
  rect(ctx, 0, 13, w, 4, '#a86a35');
  // wood wainscot
  rect(ctx, 0, 160, w, h - 160, '#d9a05f');
  rect(ctx, 0, 160, w, 5, '#b97f42');
  for (let x = 0; x < w; x += 32) {
    rect(ctx, x + 14, 170, 3, h - 174, '#bf884a');
  }
  // chalkboard with wooden frame
  const bx = 96;
  const by = 42;
  const bw = 232;
  const bh = 104;
  rect(ctx, bx - 7, by - 7, bw + 14, bh + 14, '#8a5a34');
  rect(ctx, bx - 3, by - 3, bw + 6, bh + 6, '#b9834f');
  rect(ctx, bx, by, bw, bh, '#2f6b55');
  // chalk tray + chalk sticks
  rect(ctx, bx - 7, by + bh + 7, bw + 14, 8, '#8a5a34');
  rect(ctx, bx - 2, by + bh + 5, 20, 4, '#fbf8f0');
  rect(ctx, bx + 24, by + bh + 5, 12, 4, '#ffd95e');
  rect(ctx, bx + 40, by + bh + 5, 16, 4, '#fbf8f0');
  // chalk doodles: graph + curve
  rect(ctx, bx + 22, by + 26, 2, 54, '#fbf8f0');
  rect(ctx, bx + 22, by + 78, 62, 2, '#fbf8f0');
  for (let i = 0; i < 52; i += 2) {
    const yy = by + 62 - Math.round(Math.sin((i / 52) * Math.PI * 1.6) * 26);
    rect(ctx, bx + 28 + i, yy, 3, 2, '#fbf8f0');
  }
  // formula-like dashes
  rect(ctx, bx + 112, by + 24, 34, 3, '#fbf8f0');
  rect(ctx, bx + 120, by + 32, 18, 3, '#fbf8f0');
  rect(ctx, bx + 112, by + 36, 34, 2, '#fbf8f0');
  rect(ctx, bx + 124, by + 46, 10, 3, '#fbf8f0');
  rect(ctx, bx + 112, by + 54, 34, 3, '#fbf8f0');
  rect(ctx, bx + 118, by + 62, 22, 2, '#fbf8f0');
  // geometry circle + dashes
  pixelCircle(ctx, bx + 192, by + 42, 16, '#fbf8f0', 2);
  pixelCircle(ctx, bx + 192, by + 42, 12, '#2f6b55', 2);
  rect(ctx, bx + 172, by + 74, 36, 3, '#fbf8f0');
  rect(ctx, bx + 180, by + 80, 20, 3, '#fbf8f0');
  // wall clock (left)
  pixelCircle(ctx, 60, 60, 16, '#8a5a34', 2);
  pixelCircle(ctx, 60, 60, 12, '#fbf8f0', 2);
  rect(ctx, 59, 51, 2, 10, '#39324f');
  rect(ctx, 60, 59, 8, 2, '#39324f');
  // door (left)
  rect(ctx, 16, 106, 40, 74, '#b9834f');
  rect(ctx, 21, 112, 30, 26, '#fbf8f0');
  rect(ctx, 21, 112, 30, 4, '#8a5a34');
  rect(ctx, 48, 146, 4, 8, '#ffc84a');
  // poster (right)
  const px = w - 42;
  rect(ctx, px, 56, 34, 48, '#fbf8f0');
  rect(ctx, px + 4, 60, 26, 12, '#e02358');
  rect(ctx, px + 4, 76, 18, 4, '#5288c4');
  rect(ctx, px + 4, 84, 22, 4, '#5288c4');
  rect(ctx, px + 4, 92, 14, 4, '#5288c4');
}

export function drawBlocWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#e3f4f1');
  // tiled wall grid
  for (let y = 12; y < 150; y += 22) rect(ctx, 0, y, w, 2, '#c2e3de');
  for (let x = 24; x < w; x += 32) rect(ctx, x, 0, 2, 150, '#c2e3de');
  // lower teal tiled band
  rect(ctx, 0, 150, w, h - 150, '#a9d8d3');
  rect(ctx, 0, 150, w, 4, '#7fb8b2');
  for (let x = 16; x < w; x += 32) rect(ctx, x, 154, 2, h - 154, '#8fc4bf');
  // ceiling strip
  rect(ctx, 0, 0, w, 10, '#f6fcfb');
  rect(ctx, 0, 10, w, 3, '#bfe0dc');
  // ceiling lights
  for (let x = 34; x < w - 40; x += 96) {
    rect(ctx, x, 22, 40, 8, '#ffffff');
    rect(ctx, x + 4, 24, 32, 3, '#e4f4fc');
  }
  // X-ray viewer (left)
  const xx = 28;
  const xy = 56;
  rect(ctx, xx - 4, xy - 4, 52, 68, '#8f96a8');
  rect(ctx, xx, xy, 44, 60, '#2a3554');
  pixelCircle(ctx, xx + 22, xy + 26, 15, '#e4f4fc', 2);
  pixelCircle(ctx, xx + 22, xy + 26, 11, '#2a3554', 2);
  for (let i = 0; i < 4; i++) rect(ctx, xx + 12, xy + 8 + i * 12, 20, 3, '#e4f4fc');
  // red cross sign
  rect(ctx, 192, 48, 28, 28, '#fbf8f0');
  rect(ctx, 203, 53, 6, 18, '#e0504a');
  rect(ctx, 197, 59, 18, 6, '#e0504a');
  // schedule whiteboard (right)
  const wx = w - 70;
  const wy = 50;
  rect(ctx, wx, wy, 56, 62, '#fbf8f0');
  rect(ctx, wx, wy, 56, 8, '#36c2b8');
  for (let i = 0; i < 4; i++) {
    rect(ctx, wx + 6, wy + 16 + i * 11, 30, 5, i % 2 === 0 ? '#5288c4' : '#c2c8d6');
    rect(ctx, wx + 42, wy + 16 + i * 11, 8, 5, i === 0 ? '#e02358' : '#a9d8d3');
  }
}

export function drawDatacenterWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#cfe4f7');
  // upper wall panels
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x + 8, 12, 32, 36, '#dcecfb');
    rect(ctx, x + 8, 12, 32, 3, '#eaf4fd');
  }
  // ceiling cable tray with colored cables
  rect(ctx, 0, 0, w, 10, '#9fb9d9');
  rect(ctx, 0, 10, w, 3, '#7f9ec7');
  const rng = mulberry32(311);
  for (let x = 6; x < w; x += 14) {
    rect(ctx, x, 3, 8, 4, rng() < 0.5 ? '#36c2b8' : '#5288c4');
  }
  // ceiling light bars
  for (let x = 22; x < w - 30; x += 84) {
    rect(ctx, x, 22, 40, 7, '#ffffff');
    rect(ctx, x + 4, 24, 32, 3, '#e4f4fc');
  }
  // glass partition wall with pale server silhouettes
  rect(ctx, 0, 62, w, 94, '#e8f4fe');
  rect(ctx, 0, 62, w, 4, '#9fb9d9');
  rect(ctx, 0, 151, w, 5, '#9fb9d9');
  for (let x = 10; x < w - 30; x += 62) {
    rect(ctx, x, 86, 40, 64, '#d3e6f8');
    rect(ctx, x + 4, 94, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 106, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 118, 32, 4, '#bcd6ef');
    rect(ctx, x + 4, 130, 32, 4, '#bcd6ef');
  }
  for (let x = 40; x < w; x += 62) {
    rect(ctx, x, 62, 5, 94, '#9fb9d9');
    rect(ctx, x + 2, 64, 2, 90, '#eaf5ff');
  }
  // light raised floor tiles
  rect(ctx, 0, 160, w, h - 160, '#dbe9f6');
  rect(ctx, 0, 160, w, 4, '#a6c3e0');
  for (let x = 0; x < w; x += 28) rect(ctx, x, 164, 2, h - 164, '#b9d0e8');
  rect(ctx, 0, 186, w, 3, '#b9d0e8');
}

export function drawTroneWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#ddd3ea');
  // stone blocks
  const bw = 46;
  const bh = 24;
  for (let row = 0; row * bh < h; row++) {
    const y = row * bh;
    rect(ctx, 0, y, w, 2, '#bfb1d6');
    const off = row % 2 === 0 ? 0 : Math.floor(bw / 2);
    for (let x = off; x < w; x += bw) rect(ctx, x, y, 2, bh, '#bfb1d6');
  }
  const rng = mulberry32(404);
  for (let row = 0; row * bh < h; row++) {
    const off = row % 2 === 0 ? 0 : Math.floor(bw / 2);
    for (let x = off; x < w + bw; x += bw) {
      if (rng() < 0.4) rect(ctx, x + 2, row * bh + 2, bw - 4, bh - 4, '#d3c6e3');
    }
  }
  // floor strip
  rect(ctx, 0, 168, w, h - 168, '#c4b2d8');
  rect(ctx, 0, 168, w, 4, '#a48fbd');
  // round window with dusk sky
  pixelCircle(ctx, w / 2, 78, 52, '#7a68ad', 4);
  pixelCircle(ctx, w / 2, 78, 44, '#f6c3b4', 4);
  pixelCircle(ctx, w / 2, 78, 30, '#fdeee6', 4);
  rect(ctx, w / 2 - 20, 52, 4, 4, '#fff6d8');
  rect(ctx, w / 2 + 12, 60, 4, 4, '#fff6d8');
  rect(ctx, w / 2 + 22, 86, 4, 4, '#fff6d8');
  rect(ctx, w / 2 - 26, 88, 3, 3, '#fff6d8');
  rect(ctx, w / 2 - 2, 34, 4, 88, '#7a68ad');
  rect(ctx, w / 2 - 44, 76, 88, 4, '#7a68ad');
  // wall torches
  const torch = (x: number) => {
    rect(ctx, x - 3, 96, 6, 18, '#5b4a8a');
    rect(ctx, x - 6, 92, 12, 5, '#ffc84a');
    rect(ctx, x - 4, 82, 8, 12, '#ffc84a');
    rect(ctx, x - 2, 78, 4, 8, '#ffd95e');
    rect(ctx, x - 1, 82, 2, 6, '#fff0c8');
    rect(ctx, x - 7, 86, 3, 4, '#e02358');
    rect(ctx, x + 4, 86, 3, 4, '#e02358');
  };
  torch(92);
  torch(w - 92);
  // pillars
  const pillar = (x: number) => {
    rect(ctx, x, 24, 28, 148, '#b7a4cf');
    rect(ctx, x, 24, 8, 148, '#cbbbe0');
    rect(ctx, x + 20, 24, 8, 148, '#a48fbd');
    rect(ctx, x - 4, 20, 36, 10, '#8a76ab');
    rect(ctx, x - 4, 162, 36, 10, '#8a76ab');
    rect(ctx, x, 60, 28, 8, '#ffc84a');
    rect(ctx, x, 124, 28, 8, '#ffc84a');
  };
  pillar(24);
  pillar(w - 52);
}

export function drawAmphiFar(ctx: Ctx, w: number, h: number): void {
  const rows = [
    { y: 130, wood: '#c98a4b', dark: '#a86a35', seat: '#8a5a34' },
    { y: 148, wood: '#d29455', dark: '#b0713a', seat: '#93603a' },
    { y: 166, wood: '#dba05f', dark: '#b97a41', seat: '#9c6740' },
  ];
  const rng = mulberry32(505);
  const aisles = [236, 512];
  for (const row of rows) {
    rect(ctx, 0, row.y, w, 9, row.wood);
    rect(ctx, 0, row.y, w, 3, '#edc07a');
    rect(ctx, 0, row.y + 9, w, 5, row.dark);
    rect(ctx, 0, row.y + 14, w, 4, row.seat);
    for (let x = 8; x < w; x += 26) {
      if (aisles.some((a) => x > a - 20 && x < a + 14)) continue;
      rect(ctx, x, row.y - 8, 14, 10, row.seat);
      rect(ctx, x, row.y - 8, 14, 3, row.wood);
      if (rng() < 0.3) {
        rect(ctx, x + 2, row.y + 1, 8, 2, rng() < 0.5 ? '#fbf8f0' : '#7fb7ee');
      }
    }
  }
  // aisles with stairs
  for (const a of aisles) {
    ctx.clearRect(a - 12, 118, 30, 78);
    for (let y = 124; y < 194; y += 12) {
      rect(ctx, a - 8, y, 22, 4, '#d9b98a');
      rect(ctx, a - 8, y + 4, 22, 2, '#b98f5c');
    }
  }
  // floor strip at bottom
  rect(ctx, 0, h - 14, w, 14, '#b98f5c');
}

export function drawBlocFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#bfe0dc');
  rect(ctx, 0, floor, w, 4, '#9fc9c4');
  const station = (cx: number) => {
    // ceiling arm + surgical lamp
    rect(ctx, cx - 4, 0, 8, 26, '#8f96a8');
    rect(ctx, cx - 26, 24, 52, 8, '#8f96a8');
    rect(ctx, cx - 26, 32, 52, 4, '#6f7890');
    pixelCircle(ctx, cx, 42, 24, '#8f96a8', 3);
    pixelCircle(ctx, cx, 42, 18, '#fbf8f0', 3);
    pixelCircle(ctx, cx, 42, 9, '#e4f4fc', 3);
    rect(ctx, cx - 30, 68, 60, 4, '#e4f4fc');
    // operating table with blue drape
    rect(ctx, cx - 62, 142, 124, 10, '#5288c4');
    rect(ctx, cx - 58, 136, 116, 8, '#7fb7ee');
    rect(ctx, cx - 58, 152, 116, 7, '#34426b');
    rect(ctx, cx - 76, 134, 18, 16, '#7fb7ee');
    // pedestal
    rect(ctx, cx - 8, 159, 16, 20, '#4a4e6e');
    rect(ctx, cx - 22, 179, 44, 7, '#39324f');
    // IV stand
    rect(ctx, cx - 94, 96, 4, 84, '#8f96a8');
    rect(ctx, cx - 102, 96, 20, 4, '#8f96a8');
    rect(ctx, cx - 88, 104, 12, 20, '#d9effc');
    rect(ctx, cx - 86, 108, 8, 12, '#7fb7ee');
    // monitor cart
    rect(ctx, cx + 84, 120, 34, 26, '#4a4e6e');
    rect(ctx, cx + 88, 124, 26, 16, '#1f1830');
    rect(ctx, cx + 90, 132, 6, 3, '#47e58f');
    rect(ctx, cx + 98, 132, 6, 3, '#47e58f');
    rect(ctx, cx + 106, 130, 4, 7, '#47e58f');
    rect(ctx, cx + 88, 146, 26, 6, '#8f96a8');
    rect(ctx, cx + 84, 152, 34, 34, '#6f7890');
    rect(ctx, cx + 92, 160, 18, 4, '#8f96a8');
    rect(ctx, cx + 92, 168, 18, 4, '#8f96a8');
  };
  station(190);
  station(580);
  // anesthesia machine between stations
  rect(ctx, 362, 118, 48, 68, '#d6e6ee');
  rect(ctx, 366, 122, 40, 18, '#2a3554');
  rect(ctx, 370, 130, 8, 3, '#47e58f');
  rect(ctx, 380, 128, 8, 5, '#47e58f');
  rect(ctx, 390, 130, 10, 3, '#47e58f');
  rect(ctx, 368, 146, 36, 4, '#a9d8d3');
  rect(ctx, 368, 156, 36, 4, '#a9d8d3');
  rect(ctx, 368, 166, 36, 4, '#a9d8d3');
  rect(ctx, 370, 180, 10, 6, '#39324f');
  rect(ctx, 392, 180, 10, 6, '#39324f');
  // instrument tray
  rect(ctx, 440, 160, 40, 6, '#dbe7ee');
  rect(ctx, 448, 166, 4, 20, '#8f96a8');
  rect(ctx, 468, 166, 4, 20, '#8f96a8');
  rect(ctx, 452, 155, 4, 5, '#e02358');
  rect(ctx, 462, 155, 7, 5, '#fbf8f0');
}

export function drawDatacenterFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#cfe1f2');
  rect(ctx, 0, floor, w, 4, '#a9c5e0');
  const rng = mulberry32(606);
  const rackColors: ReadonlyArray<[string, string]> = [
    ['#5c7396', '#44587a'],
    ['#4a5f86', '#384a6e'],
    ['#66788f', '#4e5f76'],
  ];
  // cable tray above racks
  rect(ctx, 0, 56, w, 6, '#7f9ec7');
  rect(ctx, 0, 62, w, 3, '#9fb9d9');
  for (let x = 6; x < w; x += 16) {
    rect(ctx, x, 52, 10, 4, rng() < 0.5 ? '#36c2b8' : '#e02358');
  }
  let x = 14;
  let idx = 0;
  while (x < w - 44) {
    const rw = 48;
    const rh = 104;
    const [body, shade] = rackColors[idx % rackColors.length];
    rect(ctx, x, floor - rh, rw, rh, body);
    rect(ctx, x + rw - 8, floor - rh, 8, rh, shade);
    rect(ctx, x, floor - rh, rw, 5, shade);
    rect(ctx, x + 4, floor - rh + 9, rw - 12, rh - 16, shade);
    rect(ctx, x + 6, floor - rh + 11, rw - 16, rh - 20, body);
    for (let row = 0; row < 5; row++) {
      const by = floor - rh + 15 + row * 17;
      rect(ctx, x + 8, by, rw - 20, 12, shade);
      for (let k = 0; k < 4; k++) {
        const ledColors = ['#47e58f', '#36c2b8', '#ffc84a', '#e02358'];
        const c =
          rng() < 0.7
            ? ledColors[Math.floor(rng() * 2)]
            : ledColors[2 + Math.floor(rng() * 2)];
        rect(ctx, x + 11 + k * 6, by + 4, 3, 3, c);
      }
    }
    rect(ctx, x + rw / 2 - 2, floor - rh - 8, 4, 8, shade);
    x += rw + 10 + Math.floor(rng() * 8);
    idx++;
  }
}

export function drawTroneFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#b9a6d0');
  rect(ctx, 0, floor, w, 4, '#9784b3');
  const cx = Math.floor(w / 2);
  // magenta carpet with gold edges
  rect(ctx, 0, floor + 6, w, 20, '#a21440');
  rect(ctx, 0, floor + 8, w, 16, '#e02358');
  rect(ctx, 0, floor + 6, w, 3, '#ffc84a');
  rect(ctx, 0, floor + 24, w, 3, '#c28f22');
  // dais steps
  rect(ctx, cx - 150, floor - 10, 300, 12, '#5b4a8a');
  rect(ctx, cx - 150, floor - 10, 300, 4, '#7a68ad');
  rect(ctx, cx - 150, floor + 2, 300, 4, '#ffc84a');
  rect(ctx, cx - 110, floor - 20, 220, 12, '#463873');
  rect(ctx, cx - 110, floor - 20, 220, 4, '#6a5899');
  rect(ctx, cx - 110, floor - 8, 220, 4, '#ffc84a');
  // throne
  const ty = floor - 20;
  rect(ctx, cx - 58, ty - 92, 116, 92, '#3b2d63');
  rect(ctx, cx - 50, ty - 84, 100, 80, '#5b4a8a');
  rect(ctx, cx - 42, ty - 76, 84, 64, '#e02358');
  rect(ctx, cx - 58, ty - 96, 116, 10, '#ffc84a');
  rect(ctx, cx - 62, ty - 92, 8, 96, '#ffc84a');
  rect(ctx, cx + 54, ty - 92, 8, 96, '#ffc84a');
  // horn ornaments on throne top
  rect(ctx, cx - 74, ty - 110, 14, 22, '#ffc84a');
  rect(ctx, cx - 80, ty - 114, 10, 14, '#ffe08a');
  rect(ctx, cx + 60, ty - 110, 14, 22, '#ffc84a');
  rect(ctx, cx + 70, ty - 114, 10, 14, '#ffe08a');
  pixelCircle(ctx, cx, ty - 54, 18, '#ffc84a', 3);
  pixelCircle(ctx, cx, ty - 54, 10, '#a21440', 3);
  // seat & armrests
  rect(ctx, cx - 74, ty - 52, 148, 26, '#3b2d63');
  rect(ctx, cx - 74, ty - 52, 148, 7, '#ffc84a');
  rect(ctx, cx - 86, ty - 44, 20, 26, '#5b4a8a');
  rect(ctx, cx + 66, ty - 44, 20, 26, '#5b4a8a');
  rect(ctx, cx - 86, ty - 48, 20, 7, '#ffc84a');
  rect(ctx, cx + 66, ty - 48, 20, 7, '#ffc84a');
  // banners
  const banner = (bx: number) => {
    rect(ctx, bx, 40, 5, floor - 40, '#57331a');
    rect(ctx, bx - 30, 44, 65, 8, '#ffc84a');
    rect(ctx, bx - 26, 52, 57, 96, '#e02358');
    rect(ctx, bx - 26, 52, 57, 6, '#a21440');
    rect(ctx, bx - 26, 116, 57, 8, '#ffc84a');
    rect(ctx, bx - 26, 148, 20, 14, '#e02358');
    rect(ctx, bx + 11, 148, 20, 14, '#e02358');
    pixelCircle(ctx, bx + 2, 88, 15, '#ffc84a', 3);
    pixelCircle(ctx, bx + 2, 88, 8, '#a21440', 3);
  };
  banner(146);
  banner(618);
  // braziers
  const brazier = (bx: number) => {
    rect(ctx, bx - 3, 128, 6, floor - 128, '#57331a');
    rect(ctx, bx - 14, 120, 28, 10, '#ffc84a');
    rect(ctx, bx - 16, 118, 32, 5, '#c28f22');
    rect(ctx, bx - 8, 104, 16, 15, '#ffc84a');
    rect(ctx, bx - 4, 96, 8, 12, '#ffd95e');
    rect(ctx, bx - 2, 100, 4, 8, '#fff0c8');
  };
  brazier(64);
  brazier(w - 64);
}

export function drawWcWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#eef4f2');
  for (let y = 16; y < 96; y += 16) rect(ctx, 0, y, w, 2, '#d5e3e1');
  for (let x = 0; x < w; x += 24) rect(ctx, x, 0, 2, 96, '#d5e3e1');

  rect(ctx, 0, 96, w, 54, '#9fd4c9');
  for (let y = 114; y < 150; y += 18) rect(ctx, 0, y, w, 2, '#7fbdb2');
  for (let x = 0; x < w; x += 24) rect(ctx, x, 96, 2, 54, '#7fbdb2');
  rect(ctx, 0, 94, w, 4, '#e4f4f2');
  rect(ctx, 0, 96, w, 3, '#5fa89a');

  rect(ctx, 0, 0, w, 8, '#f6fcfb');
  rect(ctx, 0, 8, w, 2, '#bfe0dc');
  for (let x = 34; x < w - 40; x += 96) {
    rect(ctx, x, 14, 40, 8, '#ffffff');
    rect(ctx, x + 4, 16, 32, 3, '#e4f4fc');
  }

  // Checkered floor tiles.
  rect(ctx, 0, 150, w, h - 150, '#dfe7ea');
  for (let row = 0; row < 4; row++) {
    const y = 150 + row * 18;
    for (let col = -1; col < 10; col++) {
      const x = col * 48 + (row % 2 === 0 ? 0 : 24);
      rect(ctx, x, y, 46, 16, (col + row) % 2 === 0 ? '#c2d2d8' : '#eef4f5');
    }
  }
  for (let y = 150; y < h; y += 18) rect(ctx, 0, y, w, 1, '#aebfc6');
  rect(ctx, 182, 198, 20, 10, '#8f96a8');
  for (let x = 185; x < 200; x += 4) rect(ctx, x, 200, 2, 6, '#5c647a');
}

export function drawWcFar(ctx: Ctx, _w: number, _h: number): void {
  // Big WC sign on the left wall.
  rect(ctx, 4, 66, 30, 28, '#fbf8f0');
  rect(ctx, 7, 69, 24, 22, '#3f7cc9');
  pixelText(ctx, 'WC', 19, 80, 9, '#fbf8f0');

  // Mirrors, sinks, soap & dryer on the left.
  const mirror = (x: number): void => {
    rect(ctx, x, 74, 54, 46, '#8f96a8');
    rect(ctx, x + 3, 77, 48, 40, '#cdeaff');
    rect(ctx, x + 8, 82, 6, 28, '#eaf8ff');
    rect(ctx, x + 18, 88, 4, 18, '#eaf8ff');
  };
  const sink = (x: number): void => {
    rect(ctx, x - 6, 134, 66, 12, '#fbf8f0');
    rect(ctx, x - 6, 134, 66, 4, '#ffffff');
    rect(ctx, x + 2, 146, 50, 10, '#d6e6ee');
    rect(ctx, x + 8, 156, 38, 16, '#e4eef2');
    rect(ctx, x + 22, 126, 8, 10, '#8f96a8');
    rect(ctx, x + 18, 132, 16, 4, '#c2c8d6');
  };
  mirror(36);
  mirror(116);
  sink(48);
  sink(128);
  rect(ctx, 104, 98, 12, 18, '#bfe0dc');
  rect(ctx, 107, 116, 6, 4, '#8f96a8');
  rect(ctx, 196, 86, 30, 26, '#d6d1c3');
  rect(ctx, 200, 90, 22, 8, '#8f96a8');
  rect(ctx, 206, 98, 10, 6, '#5c647a');

  // Cubicles on the right.
  const stall = (x: number, doorOpen: boolean): void => {
    rect(ctx, x, 96, 92, 96, '#c2d2d8');
    if (doorOpen) {
      rect(ctx, x + 4, 100, 84, 90, '#34426b');
      rect(ctx, x + 4, 100, 40, 90, '#3f7cc9');
      rect(ctx, x + 44, 104, 40, 82, '#1c2a46');
      rect(ctx, x + 16, 142, 6, 10, '#ffd95e');
    } else {
      rect(ctx, x + 4, 100, 84, 90, '#3f7cc9');
      rect(ctx, x + 10, 108, 72, 6, '#5b93d8');
      rect(ctx, x + 76, 142, 6, 10, '#ffd95e');
    }
    rect(ctx, x, 88, 92, 8, '#8f96a8');
    rect(ctx, x + 34, 70, 24, 14, '#fbf8f0');
    rect(ctx, x + 38, 73, 6, 8, '#3f7cc9');
    rect(ctx, x + 47, 73, 6, 8, '#e02358');
  };
  stall(452, false);
  stall(556, true);
  stall(660, false);

  // Centerpiece: "le trône" — a grand gilded WC bowl.
  const cx = 314;
  rect(ctx, cx - 84, 62, 168, 12, '#c28f22');
  rect(ctx, cx - 84, 62, 168, 5, '#ffd95e');
  rect(ctx, cx - 80, 74, 10, 88, '#8a6a1a');
  rect(ctx, cx + 70, 74, 10, 88, '#8a6a1a');
  rect(ctx, cx - 52, 34, 104, 24, '#ffd95e');
  rect(ctx, cx - 49, 37, 98, 18, '#2b2140');
  pixelText(ctx, 'LE TRÔNE', cx, 47, 9, '#ffd95e');
  rect(ctx, cx - 104, 74, 18, 86, '#e02358');
  rect(ctx, cx + 86, 74, 18, 86, '#e02358');
  rect(ctx, cx - 100, 74, 6, 86, '#a21440');
  rect(ctx, cx + 94, 74, 6, 86, '#a21440');

  // Dais with red carpet.
  rect(ctx, cx - 70, 150, 140, 16, '#5b4a8a');
  rect(ctx, cx - 70, 150, 140, 4, '#7a68ad');
  rect(ctx, cx - 54, 138, 108, 14, '#463873');
  rect(ctx, cx - 54, 138, 108, 4, '#6a5899');
  rect(ctx, cx - 62, 154, 124, 12, '#e02358');
  rect(ctx, cx - 62, 154, 124, 3, '#ffd95e');
  rect(ctx, cx - 46, 142, 92, 12, '#e02358');
  rect(ctx, cx - 46, 142, 92, 2, '#ffd95e');

  // Giant porcelain WC bowl.
  rect(ctx, cx - 26, 90, 52, 30, '#fbf8f0');
  rect(ctx, cx - 26, 90, 52, 5, '#ffffff');
  rect(ctx, cx + 12, 95, 14, 25, '#d6e6ee');
  rect(ctx, cx - 8, 84, 16, 8, '#e4f4fc');
  rect(ctx, cx + 20, 96, 6, 14, '#ffd95e');
  rect(ctx, cx - 40, 114, 80, 6, '#ffffff');
  rect(ctx, cx - 38, 120, 76, 8, '#fbf8f0');
  pixelCircle(ctx, cx, 132, 32, '#fbf8f0', 2);
  rect(ctx, cx - 32, 128, 64, 24, '#fbf8f0');
  pixelCircle(ctx, cx, 146, 22, '#d6e6ee', 2);
  rect(ctx, cx - 26, 136, 52, 12, '#e4f4fc');
  rect(ctx, cx - 18, 154, 36, 6, '#b9c8d4');

  // Crown and golden stanchions.
  rect(ctx, cx - 12, 82, 24, 8, '#ffd95e');
  rect(ctx, cx - 12, 77, 4, 6, '#ffd95e');
  rect(ctx, cx - 2, 75, 4, 8, '#ffd95e');
  rect(ctx, cx + 8, 77, 4, 6, '#ffd95e');
  rect(ctx, cx - 12, 90, 24, 3, '#c28f22');
  rect(ctx, cx - 2, 84, 4, 4, '#e02358');
  for (const sx of [cx - 92, cx + 84]) {
    rect(ctx, sx, 136, 6, 34, '#ffd95e');
    rect(ctx, sx - 3, 134, 12, 6, '#ffc84a');
    rect(ctx, sx - 4, 168, 14, 5, '#c28f22');
  }

  // Wet floor sign, mop & bucket, spare paper.
  rect(ctx, 198, 162, 14, 30, '#ffd95e');
  rect(ctx, 201, 165, 8, 10, '#1f1830');
  rect(ctx, 202, 166, 6, 4, '#ffd95e');
  rect(ctx, 204, 178, 2, 8, '#c28f22');
  rect(ctx, 420, 154, 26, 26, '#3f7cc9');
  rect(ctx, 422, 152, 22, 5, '#5b93d8');
  rect(ctx, 416, 158, 34, 3, '#34426b');
  rect(ctx, 444, 132, 4, 60, '#8a5a34');
  rect(ctx, 442, 142, 12, 12, '#d6d1c3');
  rect(ctx, 8, 178, 26, 10, '#fbf8f0');
  rect(ctx, 11, 172, 20, 7, '#fbf8f0');
  rect(ctx, 14, 167, 14, 6, '#fbf8f0');
  rect(ctx, 19, 165, 4, 3, '#d6d1c3');
}

export function drawRocketWall(ctx: Ctx, w: number, h: number): void {
  rect(ctx, 0, 0, w, h, '#24253f');
  // Ribbed hull panels
  for (let x = 0; x < w; x += 72) {
    rect(ctx, x, 0, 3, h, '#34365e');
    rect(ctx, x + 5, 0, 2, h, '#181a30');
    rect(ctx, x + 18, 24, 42, 42, '#2c2e52');
    rect(ctx, x + 18, 24, 42, 3, '#474a7c');
    rect(ctx, x + 22, 30, 4, 4, '#ffd95e');
  }
  rect(ctx, 0, 0, w, 16, '#17192e');
  rect(ctx, 0, 16, w, 4, '#3d4170');
  // Porthole windows with stars and a tiny green planet
  for (let x = 74; x < w - 60; x += 176) {
    pixelCircle(ctx, x, 86, 42, '#4b3d9e', 4);
    pixelCircle(ctx, x, 86, 36, '#14142b', 4);
    pixelCircle(ctx, x, 86, 33, '#0b1026', 4);
    pixelCircle(ctx, x + 10, 82, 12, '#47e58f', 3);
    pixelCircle(ctx, x + 6, 78, 4, '#fff0c8', 1);
    rect(ctx, x - 22, 52, 3, 3, '#fff6d8');
    rect(ctx, x + 18, 62, 3, 3, '#ffd95e');
    rect(ctx, x - 10, 108, 2, 2, '#7fb7ee');
    rect(ctx, x + 4, 44, 2, 2, '#fff6d8');
    pixelCircle(ctx, x, 86, 42, '#c2c8d6', 4);
    pixelCircle(ctx, x, 86, 39, '#0b1026', 4);
    pixelCircle(ctx, x + 10, 82, 12, '#47e58f', 3);
    pixelCircle(ctx, x + 6, 78, 4, '#fff0c8', 1);
    rect(ctx, x - 20, 54, 3, 3, '#fff6d8');
    rect(ctx, x + 18, 64, 3, 3, '#ffd95e');
    rect(ctx, x - 10, 106, 2, 2, '#7fb7ee');
  }
  // Life-support pipes and warning band
  for (const y of [140, 150]) {
    rect(ctx, 0, y, w, 7, '#3f7cc9');
    rect(ctx, 0, y + 1, w, 2, '#7fb7ee');
    for (let x = 12; x < w; x += 64) rect(ctx, x, y - 2, 8, 11, '#27447f');
  }
  for (let x = 0; x < w; x += 32) {
    rect(ctx, x, 166, 16, 10, '#ffd95e');
    rect(ctx, x + 16, 166, 16, 10, '#1f1830');
  }
  // Deck floor panels
  rect(ctx, 0, 176, w, h - 176, '#1b1d33');
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x, 176, 2, h - 176, '#34365e');
    rect(ctx, x + 10, 188, 6, 6, '#47e58f');
  }
}

export function drawRocketFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 30;
  rect(ctx, 0, floor, w, h - floor, '#2e3152');
  rect(ctx, 0, floor, w, 4, '#474a7c');
  const rng = mulberry32(808);
  // Engine nozzles and glowing thrusters
  for (let x = 36; x < w - 40; x += 150) {
    rect(ctx, x, floor - 46, 44, 46, '#3b2d63');
    rect(ctx, x + 4, floor - 42, 36, 8, '#271e47');
    rect(ctx, x + 10, floor - 28, 24, 28, '#4b3d9e');
    rect(ctx, x + 16, floor - 20, 12, 20, '#47e58f');
    rect(ctx, x + 18, floor - 12, 8, 12, '#fff0c8');
    pixelCircle(ctx, x + 22, floor - 6, 18, '#26a865', 3);
    pixelCircle(ctx, x + 22, floor - 6, 10, '#ffd95e', 2);
  }
  // Floating alien tech pods and control consoles
  let x = 100;
  let index = 0;
  while (x < w - 50) {
    const cw = 54 + Math.floor(rng() * 18);
    const ch = 36 + Math.floor(rng() * 20);
    rect(ctx, x, floor - ch, cw, ch, '#3a3d6b');
    rect(ctx, x + 3, floor - ch + 3, cw - 6, 5, '#5b5fa0');
    rect(ctx, x + 6, floor - ch + 12, cw - 12, ch - 18, '#202342');
    for (let k = 0; k < 3; k++) {
      rect(ctx, x + 10 + k * 14, floor - ch + 16 + k * 5, 8, 4, k === index % 3 ? '#47e58f' : '#ffd95e');
    }
    pixelCircle(ctx, x + cw - 12, floor - ch - 8, 7, '#4b3d9e', 2);
    pixelCircle(ctx, x + cw - 12, floor - ch - 8, 3, '#47e58f', 1);
    x += cw + 46 + Math.floor(rng() * 34);
    index++;
  }
}

export function drawTrainWall(ctx: Ctx, w: number, h: number): void {
  // TGV coach interior: cream wall, ribbon of windows and navy wainscot.
  rect(ctx, 0, 0, w, h, '#e9e2d2');
  rect(ctx, 0, 0, w, 26, '#cfc6b4');
  rect(ctx, 0, 0, w, 8, '#f7f2e6');
  rect(ctx, 0, 10, w, 3, '#b8ad98');
  for (let x = 18; x < w; x += 96) {
    rect(ctx, x, 14, 58, 4, '#fff6d8');
    rect(ctx, x + 4, 16, 50, 1, '#ffd95e');
  }
  for (let x = 0; x < w; x += 64) rect(ctx, x, 26, 2, 150, '#d6ccb8');

  for (let x = 22; x < w; x += 152) {
    const wy = 38;
    const ww = 126;
    const wh = 78;
    rect(ctx, x - 4, wy - 4, ww + 8, wh + 8, '#4a5168');
    rect(ctx, x, wy, ww, wh, '#bfe9fb');
    rect(ctx, x + 4, wy + 4, ww - 8, wh - 8, '#e6f7ff');
    rect(ctx, x + 4, wy + 38, ww - 8, wh - 42, '#8fd28e');
    rect(ctx, x + 4, wy + 48, ww - 8, wh - 52, '#6fbf7a');
    rect(ctx, x + 18, wy + 34, 26, 8, '#58b86a');
    rect(ctx, x + 58, wy + 30, 20, 12, '#7ad183');
    rect(ctx, x + 90, wy + 42, 22, 8, '#3f9457');
    rect(ctx, x + 76, wy + 16, 10, 18, '#fbf8f0');
    rect(ctx, x + 80, wy + 8, 3, 8, '#c2c8d6');
    rect(ctx, x + 50, wy + 24, 6, 8, '#f4e6c6');
    rect(ctx, x + 104, wy + 22, 8, 10, '#f4e6c6');
    rect(ctx, x + 10, wy + 12, 34, 2, '#ffffff');
    rect(ctx, x + 70, wy + 18, 24, 2, '#ffffff');
    rect(ctx, x + 22, wy + 26, 44, 2, '#e4f6ff');
    rect(ctx, x + 8, wy + 6, 4, 34, '#ffffff');
    rect(ctx, x + 14, wy + 6, 10, 3, '#ffffff');
    rect(ctx, x - 4, wy - 4, ww + 8, 3, '#6a738c');
    rect(ctx, x - 4, wy + wh + 1, ww + 8, 3, '#333a52');
    rect(ctx, x - 12, wy - 2, 8, wh + 4, '#c9992e');
    rect(ctx, x - 10, wy, 3, wh, '#ffd95e');
    rect(ctx, x + ww + 4, wy - 2, 8, wh + 4, '#c9992e');
    rect(ctx, x + ww + 7, wy, 3, wh, '#ffd95e');
  }

  for (let x = 98; x < w; x += 152) {
    rect(ctx, x - 6, 52, 22, 12, '#3f6b9e');
    rect(ctx, x - 6, 52, 22, 2, '#7fa8d0');
    pixelText(ctx, 'TGV', x + 5, 59, 7, '#fbf8f0');
    rect(ctx, x + 1, 86, 8, 10, '#fbf8f0');
    rect(ctx, x + 3, 88, 4, 3, '#e02358');
    rect(ctx, x + 3, 92, 4, 2, '#39324f');
  }

  rect(ctx, 0, 128, w, 6, '#b8ad98');
  rect(ctx, 0, 134, w, h - 134, '#cdd8e6');
  for (let x = 0; x < w; x += 48) {
    rect(ctx, x, 134, 2, h - 134, '#b3c3d8');
    rect(ctx, x + 8, 140, 12, 2, '#e4edf7');
  }
  rect(ctx, 0, 174, w, 5, '#8fa5c0');
  rect(ctx, 0, 179, w, h - 179, '#5f708d');
  rect(ctx, 0, 179, w, 3, '#3f4d69');
  for (let x = 12; x < w; x += 48) rect(ctx, x, 188, 20, 3, '#899bb6');
  rect(ctx, 0, 170, w, 4, '#ffd95e');
}

export function drawTrainFar(ctx: Ctx, w: number, h: number): void {
  const floor = h - 34;
  rect(ctx, 0, floor, w, h - floor, '#4b5a76');
  rect(ctx, 0, floor, w, 4, '#7f91ad');
  rect(ctx, 0, floor + 10, w, 3, '#3f4d69');

  // Overhead luggage rack and hand straps.
  rect(ctx, 0, 26, w, 6, '#8f96a8');
  rect(ctx, 0, 32, w, 2, '#c2c8d6');
  for (let x = 10; x < w; x += 128) {
    rect(ctx, x, 22, 112, 4, '#b8c4d6');
    const bagColors = ['#e02358', '#3f7cc9', '#ffd95e', '#58b86a', '#b48cff'];
    for (let k = 0; k < 3; k++) {
      const bx = x + 10 + k * 34;
      const bh = 10 + (k % 2) * 3;
      rect(ctx, bx, 20 - bh, 22, bh, bagColors[(Math.floor(x / 128) + k) % bagColors.length]);
      rect(ctx, bx + 2, 18 - bh, 18, 2, '#fff6d8');
      rect(ctx, bx + 8, 18 - bh - 2, 6, 3, '#39324f');
    }
  }
  for (let x = 52; x < w; x += 96) {
    rect(ctx, x, 32, 3, 12, '#b8ad98');
    pixelCircle(ctx, x + 1, 48, 5, '#39324f', 2);
    pixelCircle(ctx, x + 1, 48, 3, '#ffd95e', 1);
  }

  // Rows of blue TGV seats with cream headrest covers and little tables.
  for (let x = 8; x < w; x += 96) {
    rect(ctx, x - 4, 148, 10, 5, '#d6d1c3');
    rect(ctx, x - 2, 153, 4, 26, '#8f96a8');
    rect(ctx, x, 112, 46, 66, '#3f5f96');
    rect(ctx, x + 3, 116, 32, 58, '#5b86c4');
    rect(ctx, x + 3, 116, 32, 8, '#7fa8d0');
    rect(ctx, x + 8, 108, 28, 16, '#fbf8f0');
    rect(ctx, x + 10, 110, 24, 4, '#ffffff');
    rect(ctx, x + 10, 122, 22, 3, '#d6d1c3');
    rect(ctx, x + 8, 178, 6, 8, '#39324f');
    rect(ctx, x + 34, 178, 6, 8, '#39324f');
    rect(ctx, x + 48, 136, 28, 5, '#e4dcc8');
    rect(ctx, x + 50, 141, 4, 36, '#8a7a5a');
    rect(ctx, x + 56, 128, 8, 8, '#fbf8f0');
    rect(ctx, x + 57, 126, 6, 2, '#8a5a34');
    rect(ctx, x + 65, 132, 9, 4, '#ffd95e');
    rect(ctx, x + 67, 133, 5, 1, '#c28f22');
  }
}

