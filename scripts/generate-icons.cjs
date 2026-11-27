// Builds the app icon, adaptive icon layers, splash image and in-app logo from the brand logo
// (design/Lotus_logo.jpg: gold lotus with glow on near-black). Run: npm run gen:icons
const path = require('path');
const Jimp = require('jimp-compact');

const SRC = path.join(__dirname, '..', '..', 'design', 'Lotus_logo.jpg');
const OUT = path.join(__dirname, '..', 'assets');
const APP_BG = 0x1a1310ff; // theme colors.bg

/**
 * Removes the dark background, keeping the glow: colour over (near) black becomes colour + alpha.
 * The source background is a faint radial gradient, so anything this dark or darker counts as
 * background, and alpha fades out toward the crop edges so no box shows.
 */
function liftFromBackground(img, bg) {
  const { width: w, height: h } = img.bitmap;
  const FLOOR = 18; // brightness above the background below which a pixel is background
  const EDGE = 70; // px over which alpha fades to 0 at the crop edges
  img.scan(0, 0, w, h, (x, y, i) => {
    const d = img.bitmap.data;
    const r = Math.max(0, d[i] - bg.r);
    const g = Math.max(0, d[i + 1] - bg.g);
    const b = Math.max(0, d[i + 2] - bg.b);
    const m = Math.max(r, g, b);
    const edge = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / EDGE);
    const a = Math.max(0, (m - FLOOR) / (255 - FLOOR)) * 255 * edge;
    if (a < 2 || m === 0) {
      d[i + 3] = 0;
      return;
    }
    d[i] = Math.min(255, Math.round((r * 255) / m));
    d[i + 1] = Math.min(255, Math.round((g * 255) / m));
    d[i + 2] = Math.min(255, Math.round((b * 255) / m));
    d[i + 3] = Math.round(a);
  });
  return img;
}

/** White silhouette of the solid gold strokes (no glow), for Android themed icons. */
function silhouette(img) {
  img.scan(0, 0, img.bitmap.width, img.bitmap.height, (x, y, i) => {
    const d = img.bitmap.data;
    const l = Math.max(d[i], d[i + 1], d[i + 2]);
    const t = Math.min(1, Math.max(0, (l - 110) / 60)); // soft edge between glow and stroke
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = Math.round(t * 255);
  });
  return img;
}

function square(size, color = 0x00000000) {
  return new Jimp(size, size, color);
}

/** Places `logo` centred in a square, scaled to `fraction` of the square's width. */
function centred(size, logo, fraction, color) {
  const canvas = square(size, color);
  const l = logo.clone().resize(Math.round(size * fraction), Jimp.AUTO);
  canvas.composite(l, Math.round((size - l.bitmap.width) / 2), Math.round((size - l.bitmap.height) / 2));
  return canvas;
}

(async () => {
  const src = await Jimp.read(SRC);
  const bg = Jimp.intToRGBA(src.getPixelColor(5, 5));
  // Logo strokes span x 293–1341, y 82–831; the margin keeps the glow.
  const crop = src.clone().crop(203, 0, 1228, 921);
  const logo = liftFromBackground(crop.clone(), bg);
  const strokes = silhouette(crop.clone());

  await logo.clone().resize(512, Jimp.AUTO).writeAsync(path.join(OUT, 'logo.png'));

  // Adaptive icon (Android): everything important inside the central ~61% circle.
  // 0.58 keeps the outer petal tips inside the 66 dp safe circle.
  await centred(1024, logo, 0.58).writeAsync(path.join(OUT, 'android-icon-foreground.png'));
  await square(1024, APP_BG).writeAsync(path.join(OUT, 'android-icon-background.png'));
  await centred(1024, strokes, 0.56).writeAsync(path.join(OUT, 'android-icon-monochrome.png'));

  // Legacy/iOS/Play icon: full square, no transparency (the system rounds it).
  await centred(1024, logo, 0.8, APP_BG).writeAsync(path.join(OUT, 'icon.png'));

  // Splash: Android 12+ shows it inside a circle, so keep it well within the square.
  await centred(1024, logo, 0.62).writeAsync(path.join(OUT, 'splash-icon.png'));

  await centred(48, logo, 0.9, APP_BG).writeAsync(path.join(OUT, 'favicon.png'));
  console.log('icons written to', OUT, 'background sampled', bg);
})();
