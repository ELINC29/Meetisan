/**
 * MEETISAN — Génération des icônes Expo
 * Génère tous les fichiers PNG requis par app.json depuis les SVG ci-dessous.
 *
 * Usage :
 *   npm install sharp        (une seule fois)
 *   node scripts/generate-icons.js
 */

const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const OUT = path.join(__dirname, '..', 'assets', 'images');

// ── Design principal ──────────────────────────────────────────────────────────
// Fond orange arrondi + casque de chantier blanc + lettre M

const SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stop-color="#FF6B25"/>
      <stop offset="100%" stop-color="#C03A05"/>
    </linearGradient>
  </defs>

  <!-- Fond -->
  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>

  <!-- Casque - dôme -->
  <path d="M272,530 C272,340 365,220 512,210 C659,220 752,340 752,530 Z" fill="white"/>

  <!-- Casque - bord -->
  <rect x="192" y="530" width="640" height="78" rx="39" fill="white"/>

  <!-- Casque - intérieur (relief) -->
  <path d="M312,530 C312,390 385,295 512,285 C639,295 712,390 712,530 Z" fill="#E8500A"/>

  <!-- Lettre M -->
  <text
    x="512" y="855"
    font-family="Arial Black, Impact, Helvetica, sans-serif"
    font-size="230"
    font-weight="900"
    fill="white"
    text-anchor="middle">M</text>
</svg>`;

// ── Foreground Android (transparent, centered, safe zone 66%) ─────────────────
const SVG_FOREGROUND = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <!-- Casque - dôme (centré dans la safe zone) -->
  <path d="M312,580 C312,410 395,300 512,292 C629,300 712,410 712,580 Z" fill="white"/>

  <!-- Casque - bord -->
  <rect x="232" y="580" width="560" height="68" rx="34" fill="white"/>

  <!-- Casque - intérieur -->
  <path d="M352,580 C352,452 415,360 512,352 C609,360 672,452 672,580 Z" fill="#E8500A"/>

  <!-- Lettre M -->
  <text
    x="512" y="880"
    font-family="Arial Black, Impact, Helvetica, sans-serif"
    font-size="200"
    font-weight="900"
    fill="white"
    text-anchor="middle">M</text>
</svg>`;

// ── Background Android (fond uni) ─────────────────────────────────────────────
const SVG_BACKGROUND = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg2" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stop-color="#FF6B25"/>
      <stop offset="100%" stop-color="#C03A05"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg2)"/>
</svg>`;

// ── Monochrome Android (blanc sur transparent) ────────────────────────────────
const SVG_MONOCHROME = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <path d="M312,580 C312,410 395,300 512,292 C629,300 712,410 712,580 Z" fill="white"/>
  <rect x="232" y="580" width="560" height="68" rx="34" fill="white"/>
  <text
    x="512" y="880"
    font-family="Arial Black, Impact, Helvetica, sans-serif"
    font-size="200"
    font-weight="900"
    fill="white"
    text-anchor="middle">M</text>
</svg>`;

// ── Splash (fond blanc, icône centrée) ────────────────────────────────────────
const SVG_SPLASH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg3" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stop-color="#FF6B25"/>
      <stop offset="100%" stop-color="#C03A05"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg3)"/>
  <path d="M136,265 C136,170 185,110 256,105 C327,110 376,170 376,265 Z" fill="white"/>
  <rect x="96" y="265" width="320" height="39" rx="19.5" fill="white"/>
  <path d="M156,265 C156,196 197,148 256,143 C315,148 356,196 356,265 Z" fill="#E8500A"/>
  <text
    x="256" y="427"
    font-family="Arial Black, Impact, Helvetica, sans-serif"
    font-size="115"
    font-weight="900"
    fill="white"
    text-anchor="middle">M</text>
</svg>`;

// ── Favicon ────────────────────────────────────────────────────────────────────
const SVG_FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect width="48" height="48" rx="10" fill="#E8500A"/>
  <text
    x="24" y="38"
    font-family="Arial Black, Impact, Helvetica, sans-serif"
    font-size="36"
    font-weight="900"
    fill="white"
    text-anchor="middle">M</text>
</svg>`;

// ── Génération ────────────────────────────────────────────────────────────────

async function generate(svgString, filename, width, height) {
  const outPath = path.join(OUT, filename);
  await sharp(Buffer.from(svgString))
    .resize(width, height)
    .png()
    .toFile(outPath);
  console.log(`✅  ${filename}  (${width}×${height})`);
}

async function main() {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

  console.log('\n🎨  Génération des icônes MEETISAN…\n');

  await generate(SVG_ICON,       'icon.png',                     1024, 1024);
  await generate(SVG_FOREGROUND, 'android-icon-foreground.png',  1024, 1024);
  await generate(SVG_BACKGROUND, 'android-icon-background.png',  1024, 1024);
  await generate(SVG_MONOCHROME, 'android-icon-monochrome.png',  1024, 1024);
  await generate(SVG_SPLASH,     'splash-icon.png',               512,  512);
  await generate(SVG_FAVICON,    'favicon.png',                    196,  196);

  console.log('\n✨  Tous les fichiers générés dans assets/images/\n');
  console.log('👉  Lance un nouveau build EAS pour appliquer les icônes :');
  console.log('    eas build --platform android --profile preview\n');
}

main().catch((err) => {
  console.error('❌  Erreur :', err.message);
  if (err.message.includes("Cannot find module 'sharp'")) {
    console.error('\n📦  Installe sharp d\'abord :  npm install sharp\n');
  }
  process.exit(1);
});
