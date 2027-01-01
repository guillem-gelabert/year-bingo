import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { resolve } from 'node:path';
import {letterpress} from '../shared/letterpress.js';

const asset = path => resolve(process.cwd(),'public',path);
const ink = '#1d1c19';
for (const font of ['allura','francoisone','archivonarrow']) {
  GlobalFonts.registerFromPath(asset('fonts/' + font + '.woff2'), font);
}
const artwork = Promise.all(
  ['caller.webp','hall-mark.webp','scissors.webp','grain.png'].map(name => loadImage(asset('art/' + name)))
);

function sign(ctx, name) {
  const width = 868;
  let size = 154;
  let lines = [name];
  ctx.font = size + 'px allura, archivonarrow, sans-serif';
  if (ctx.measureText(name).width > width) {
    size = 98;
    ctx.font = size + 'px allura, archivonarrow, sans-serif';
    if (ctx.measureText(name).width > width) {
      const chars = [...new Intl.Segmenter('ca').segment(name)].map(x => x.segment);
      const spaces = chars.flatMap((c,i) => c.trim() ? [] : [i]);
      const splitAt = spaces.length ? spaces.reduce((a,b) => Math.abs(a - chars.length/2) < Math.abs(b - chars.length/2) ? a : b) : Math.ceil(chars.length/2);
      lines = [chars.slice(0,splitAt).join('').trim(), chars.slice(splitAt).join('').trim()];
    }
  }
  const widest = Math.max(...lines.map(line => ctx.measureText(line).width));
  size = Math.min(size, Math.floor(size * width / Math.max(widest,1)));
  ctx.font = size + 'px allura, archivonarrow, sans-serif';
  const gap = size * .89, baseline = lines.length === 1 ? 425 : 406 - gap * .35;
  lines.forEach((line,i) => ctx.fillText(line, 268, baseline + i * gap));
}

// Rasterize the same ink filter used by the HTML sheets into the shared PNG.

async function printCard(canvas) {
  const plate = (await canvas.encode('png')).toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
    <defs>${letterpress}</defs><rect width="1200" height="630" fill="#fdfcf8"/>
    <image width="1200" height="630" filter="url(#letterpress)" xlink:href="data:image/png;base64,${plate}"/>
  </svg>`;
  const printed = createCanvas(1200,630);
  printed.getContext('2d').drawImage(await loadImage(Buffer.from(svg)),0,0);
  return printed.encode('png');
}

const cachedCards = new Map();
export async function invitationPng({slug, name}) {
  if (cachedCards.has(slug)) return cachedCards.get(slug);
  const [caller,stamp,scissors,grain] = await artwork;
  const canvas = createCanvas(1200,630);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fdfcf8';
  ctx.fillRect(0,0,1200,630);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0,0,1200,630);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(14,14,1172,602);
  ctx.drawImage(caller, 31,33,189,566);
  ctx.drawImage(stamp, 958,34,202,193);
  ctx.save();
  ctx.translate(261,173);
  ctx.scale(.75,1);
  ctx.font = '132px francoisone';
  ctx.fillText('BINGO DE L’ANY',0,0,893);
  ctx.restore();
  ctx.fillRect(258,207,654,4);
  ctx.font = 'bold 35px archivonarrow';
  ctx.fillText('INVITACIÓ PERSONAL',263,288);
  sign(ctx, name);
  ctx.fillRect(258,451,887,2);
  ctx.beginPath();
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([.1,12]);
  ctx.moveTo(252,509);
  ctx.lineTo(1095,509);
  ctx.stroke();
  ctx.drawImage(scissors,1103,493,59,33);
  ctx.font = '44px francoisone';
  ctx.fillText('2027.bingo',259,578);
  const png = await printCard(canvas);
  if (cachedCards.size >= 32) cachedCards.delete(cachedCards.keys().next().value);
  cachedCards.set(slug, png);
  return png;
}
