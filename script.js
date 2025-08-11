const canvas = document.getElementById('matrix-canvas');
const ctx = canvas.getContext('2d');

const deviceScale = window.devicePixelRatio || 1;
let symbolSize = 16; // CSS px (shape/front layer size)
let bgSymbolSize = 12; // CSS px (background layer size)
let canvasWidth = 0;
let canvasHeight = 0;
let columnCount = 0; // background columns count
let rowCount = 0;

// 字符集（背景雨任意字符，形状雨用片假名）
const KATAKANA_STR = 'ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const characterSet = (() => {
  const digits = '0123456789';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const upper = lower.toUpperCase();
  const symbols = '+-*/=<>()[]{}#$_%^&|~';
  return (digits + lower + upper + symbols + KATAKANA_STR).split('');
})();

function randomChar() {
  return characterSet[(Math.random() * characterSet.length) | 0];
}

// 电影感竖列状态
let streams = [];
const STYLE = {
  activeRatio: 0.36,               // 背景稍微更密
  speedMin: 1.3,                   // 更快
  speedMax: 2.6,
  tailMin: 10,
  tailMax: 18,
  headColor: 'rgba(120,255,160,0.92)', // 绿色头
  tailColor: (alpha) => `rgba(0,255,120,${alpha})`,
  bgFade: 0.10,
};

// Shape overlay parameters（静态字符，不下落）
const SHAPE = {
  headColor: 'rgba(255,255,255,1)',
  trailAlpha: 0.46,
  color: [240, 240, 240],
  changeIntervalMin: 120,  // 更快：最短间隔
  changeIntervalMax: 420,  // 更快：最长间隔
  glowBlurFactor: 0.0,     // 不要高亮
  twinkleChance: 0.0,      // 关闭闪烁
  charScale: 0.34,         // 单个字符更小（进一步减小）
  gridFactor: 3,           // 网格细分倍数，提升密度
};

function resizeCanvas() {
  const { innerWidth, innerHeight } = window;
  canvas.width = Math.floor(innerWidth * deviceScale);
  canvas.height = Math.floor(innerHeight * deviceScale);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';

  canvasWidth = innerWidth;
  canvasHeight = innerHeight;

  ctx.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = 'top';

  // 自适应符号尺寸（在大屏上稍微增大）
  const base = Math.max(14, Math.min(22, Math.floor(innerWidth / 80)));
  symbolSize = base;                           // 形状层字号
  bgSymbolSize = Math.max(10, Math.floor(base * 0.72)); // 背景层更小
  ctx.font = `${bgSymbolSize}px Share Tech Mono, monospace`;

  columnCount = Math.floor(canvasWidth / bgSymbolSize);
  rowCount = Math.ceil(canvasHeight / symbolSize);
  initStreams();
}

function initStreams() {
  const activeCount = Math.floor(columnCount * STYLE.activeRatio);
  streams = new Array(columnCount).fill(null).map(() => ({
    active: false,
    head: -Math.random() * 10,
    speed: 1,
    tail: 16,
    cool: Math.floor(Math.random() * 80),
  }));
  const idx = [...Array(columnCount).keys()];
  for (let k = idx.length - 1; k > 0; k--) {
    const j = (Math.random() * (k + 1)) | 0; [idx[k], idx[j]] = [idx[j], idx[k]];
  }
  for (let i = 0; i < activeCount; i++) {
    const id = idx[i];
    const s = streams[id];
    s.active = true;
    s.speed = STYLE.speedMin + Math.random() * (STYLE.speedMax - STYLE.speedMin);
    s.tail = Math.floor(STYLE.tailMin + Math.random() * (STYLE.tailMax - STYLE.tailMin + 1));
  }
}

function drawBackground() {
  ctx.fillStyle = `rgba(0,8,4,${STYLE.bgFade})`;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
}

function draw() {
  drawBackground();
  // 背景层用更小字号
  ctx.font = `${bgSymbolSize}px Share Tech Mono, monospace`;

  for (let i = 0; i < columnCount; i++) {
    const s = streams[i];
    if (!s.active) {
      if (s.cool > 0) { s.cool -= 1; continue; }
      if (Math.random() < 0.08) {
        s.active = true;
        s.head = -Math.random() * 10;
        s.speed = STYLE.speedMin + Math.random() * (STYLE.speedMax - STYLE.speedMin);
        s.tail = Math.floor(STYLE.tailMin + Math.random() * (STYLE.tailMax - STYLE.tailMin + 1));
      } else continue;
    }

    const x = i * bgSymbolSize;
    const headY = s.head * bgSymbolSize;

    ctx.fillStyle = STYLE.headColor;
    ctx.fillText(randomChar(), x, headY);
    for (let t = 1; t <= s.tail; t++) {
      const y = headY - t * bgSymbolSize;
      if (y < -bgSymbolSize) break;
      const fade = Math.max(0.05, 1 - t / (s.tail + 0.5));
      ctx.fillStyle = STYLE.tailColor(0.25 * fade);
      ctx.fillText(randomChar(), x, y);
    }

    s.head += s.speed;
    if (headY - s.tail * bgSymbolSize > canvasHeight + bgSymbolSize) {
      s.active = false;
      s.cool = Math.floor(40 + Math.random() * 160);
    }
  }

  // overlay shape layer
  drawShapeLayer();

  requestAnimationFrame(draw);
}

function start() {
  document.body.classList.add('scanline');
  canvas.classList.add('glow');
  resizeCanvas();
  rebuildShape();
  draw();
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);

// ===== Intro overlay logic (Step 1) =====
const introEl = document.getElementById('intro');
const introInput = document.getElementById('intro-input');
const introGo = document.getElementById('intro-go');
const introError = document.getElementById('intro-error');

const INPUT_KEY = 'matrix_user_text';
// Prefill from storage
try {
  const saved = localStorage.getItem(INPUT_KEY);
  if (saved && introInput) introInput.value = saved;
} catch {}

function validateMessage(raw) {
  const msg = (raw || '').trim();
  if (!msg) return { ok: false, reason: 'Please enter something.' };
  if (!/^[A-Za-z0-9 ]+$/.test(msg)) return { ok: false, reason: 'Only A–Z, a–z, 0–9 and spaces are allowed.' };
  if (msg.length > 48) return { ok: false, reason: 'Too long. Max 48 characters.' };
  return { ok: true, value: msg };
}

function submitIntro() {
  const { ok, value, reason } = validateMessage(introInput.value);
  if (!ok) {
    introError.hidden = false;
    introError.textContent = reason;
    return;
  }
  introError.hidden = true;
  try { localStorage.setItem(INPUT_KEY, value); } catch {}
  // update in-memory and rebuild immediately
  shapeText = value;
  rebuildShape();
  introEl.classList.add('hidden');
}

introGo?.addEventListener('click', submitIntro);
introInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') submitIntro();
});

// ===== Step 2: Render user text as Matrix shape =====
let shapeText = '';
try {
  const saved = localStorage.getItem(INPUT_KEY);
  if (saved) shapeText = saved;
} catch {}

// shape buffer config
let shapeCanvas = document.createElement('canvas');
let shapeCtx = shapeCanvas.getContext('2d');
let shapeCols = 0;
let shapeRows = 0;
let shapeMap = [];
let shapeChars = [];   // 当前显示字符（长度 shapeColsDense*shapeRowsDense）
let shapeNextTick = []; // 下次变更的时间戳(ms)
let shapeColsDense = 0; // 细分后的列
let shapeRowsDense = 0; // 细分后的行
let shapeCellSize = 0;  // 细分后单元格像素尺寸

function rebuildShape() {
  const text = (shapeText || '').trim();
  if (!text) { shapeMap = []; return; }

  // base grid in character units
  shapeCols = Math.floor(canvasWidth / symbolSize);
  shapeRows = Math.floor(canvasHeight / symbolSize);
  if (shapeCols <= 0 || shapeRows <= 0) { shapeMap = []; return; }

  // dense sampling grid to increase density while keeping characters small
  const gf = Math.max(1, Math.floor(SHAPE.gridFactor || 1));
  shapeColsDense = shapeCols * gf;
  shapeRowsDense = shapeRows * gf;
  shapeCellSize = symbolSize / gf;

  // offscreen canvas in dense resolution（更高分辨率）
  shapeCanvas.width = shapeColsDense;
  shapeCanvas.height = shapeRowsDense;
  shapeCtx.clearRect(0, 0, shapeColsDense, shapeRowsDense);

  // 自适应文本布局：根据宽/高自动缩放字号与换行，避免左右被裁剪
  let fontPx = Math.floor(shapeRowsDense * 0.55); // 初始比例
  shapeCtx.fillStyle = '#fff';
  shapeCtx.textBaseline = 'middle';
  shapeCtx.textAlign = 'center';
  shapeCtx.shadowColor = 'rgba(255,255,255,0.0)';

  const pad = Math.floor(shapeColsDense * 0.04);
  const maxWidth = shapeColsDense - pad * 2;
  const maxHeight = shapeRowsDense - pad * 2;
  const lineHeight = 1.12; // 行高比例

  function measureWidth(str, px) {
    shapeCtx.font = `400 ${px}px 'Noto Sans JP', 'Share Tech Mono', monospace`;
    return shapeCtx.measureText(str).width;
  }

  function wrapToLines(str, px, maxW) {
    const words = str.split(' ');
    const lines = [];
    if (words.length > 1) {
      let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (measureWidth(test, px) <= maxW) cur = test; else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
    } else {
      // 没有空格，按宽度硬切
      let start = 0;
      while (start < str.length) {
        let end = start + 1;
        while (end <= str.length && measureWidth(str.slice(start, end), px) <= maxW) end++;
        if (end === start + 1) end++; // 至少走一步
        lines.push(str.slice(start, end - 1));
        start = end - 1;
      }
    }
    return lines;
  }

  // 迭代缩放，确保宽高都能容纳
  let lines = [];
  for (let iter = 0; iter < 10; iter++) {
    lines = wrapToLines(text.toUpperCase(), fontPx, maxWidth);
    const totalH = Math.ceil(lines.length * fontPx * lineHeight);
    const widest = Math.max(...lines.map(l => measureWidth(l, fontPx)));
    if (totalH <= maxHeight && widest <= maxWidth) break;
    const scaleW = maxWidth / (widest || 1);
    const scaleH = maxHeight / (totalH || 1);
    const scale = Math.min(scaleW, scaleH, 0.95);
    fontPx = Math.max(8, Math.floor(fontPx * scale));
  }

  // 居中逐行绘制
  shapeCtx.font = `400 ${fontPx}px 'Noto Sans JP', 'Share Tech Mono', monospace`;
  const cx = shapeColsDense / 2;
  let blockH = lines.length * fontPx * lineHeight;
  let y0 = (shapeRowsDense - blockH) / 2 + fontPx * 0.5; // baseline 中线
  for (let i = 0; i < lines.length; i++) {
    const y = y0 + i * fontPx * lineHeight;
    shapeCtx.fillText(lines[i], cx, y);
  }

  // read alpha into map (boolean matrix)
  const data = shapeCtx.getImageData(0, 0, shapeColsDense, shapeRowsDense).data;
  shapeMap = new Array(shapeColsDense * shapeRowsDense).fill(false);
  for (let y = 0; y < shapeRowsDense; y++) {
    for (let x = 0; x < shapeColsDense; x++) {
      const a = data[(y * shapeColsDense + x) * 4 + 3];
      if (a > 32) shapeMap[y * shapeColsDense + x] = true;
    }
  }

  // 初始化静态字符与下一次随机变更时间
  const now = performance.now();
  shapeChars = new Array(shapeColsDense * shapeRowsDense).fill('');
  shapeNextTick = new Array(shapeColsDense * shapeRowsDense).fill(0);
  for (let y = 0; y < shapeRowsDense; y++) {
    for (let x = 0; x < shapeColsDense; x++) {
      const idx = y * shapeColsDense + x;
      if (!shapeMap[idx]) continue;
      shapeChars[idx] = KATAKANA_STR[(Math.random() * KATAKANA_STR.length) | 0];
      const dt = SHAPE.changeIntervalMin + Math.random() * (SHAPE.changeIntervalMax - SHAPE.changeIntervalMin);
      shapeNextTick[idx] = now + dt;
    }
  }
}

function drawShapeLayer() {
  if (!shapeMap.length) return;
  // 前景层：固定位置小一点的白色字符，定时替换
  const now = performance.now();
  for (let y = 0; y < shapeRowsDense; y++) {
    for (let x = 0; x < shapeColsDense; x++) {
      const idx = y * shapeColsDense + x;
      if (!shapeMap[idx]) continue;
      if (now >= shapeNextTick[idx]) {
        shapeChars[idx] = KATAKANA_STR[(Math.random() * KATAKANA_STR.length) | 0];
        const dt = SHAPE.changeIntervalMin + Math.random() * (SHAPE.changeIntervalMax - SHAPE.changeIntervalMin);
        shapeNextTick[idx] = now + dt;
      }
      const sub = Math.max(8, Math.floor(symbolSize * SHAPE.charScale));
      const px = Math.round(x * shapeCellSize + (shapeCellSize - sub) / 2);
      const py = Math.round(y * shapeCellSize + (shapeCellSize - sub) / 2);
      ctx.font = `400 ${sub}px 'Noto Sans JP', 'Share Tech Mono', monospace`;
      // 轻微闪烁与发光
      const twinkle = SHAPE.twinkleChance > 0 && Math.random() < SHAPE.twinkleChance;
      ctx.fillStyle = twinkle ? 'rgba(255,255,255,1)' : SHAPE.headColor;
      if (SHAPE.glowBlurFactor > 0) {
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.55)';
        ctx.shadowBlur = Math.floor(sub * SHAPE.glowBlurFactor);
        ctx.fillText(shapeChars[idx], px, py);
        ctx.restore();
      } else {
        ctx.fillText(shapeChars[idx], px, py);
      }
    }
  }
}

// react to size changes
window.addEventListener('resize', rebuildShape);
window.addEventListener('orientationchange', rebuildShape);

// kick animation after all declarations to avoid TDZ
start();

function initShapeStreams() {
  shapeHeads = Array.from({ length: SHAPE.headsPerCol }, () => new Array(shapeCols).fill(0));
  shapeSpeeds = Array.from({ length: SHAPE.headsPerCol }, () => new Array(shapeCols).fill(0));
  shapeTails = Array.from({ length: SHAPE.headsPerCol }, () => new Array(shapeCols).fill(0));
  for (let h = 0; h < SHAPE.headsPerCol; h++) {
    for (let x = 0; x < shapeCols; x++) {
      shapeHeads[h][x] = Math.random() * shapeRows;
      shapeSpeeds[h][x] = SHAPE.speedMin + Math.random() * (SHAPE.speedMax - SHAPE.speedMin);
      shapeTails[h][x] = Math.floor(SHAPE.tailMin + Math.random() * (SHAPE.tailMax - SHAPE.tailMin + 1));
    }
  }
}


