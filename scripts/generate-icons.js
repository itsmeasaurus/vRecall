/**
 * Icon Generator Script for vRecall
 * Generates PWA icons in all required sizes
 *
 * Usage: node scripts/generate-icons.js
 * Requires: npm install canvas
 */

const fs = require('fs');
const path = require('path');

// Try to use canvas, or provide fallback instructions
let createCanvas;
try {
  createCanvas = require('canvas').createCanvas;
} catch (e) {
  console.log('Canvas package not found. Installing...');
  console.log('Run: npm install canvas');
  console.log('Then run this script again.');
  console.log('\nAlternatively, open icons/generate-icons.html in a browser to generate icons manually.');
  process.exit(1);
}

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const iconsDir = path.join(__dirname, '..', 'icons');

// Ensure icons directory exists
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background - dark gradient
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#1a1a2e');
  gradient.addColorStop(1, '#0f0f1a');
  ctx.fillStyle = gradient;

  // Rounded rectangle background
  const radius = size * 0.2;
  ctx.beginPath();
  roundRect(ctx, 0, 0, size, size, radius);
  ctx.fill();

  // Draw "V" letter
  ctx.fillStyle = '#4A90E2';
  ctx.font = `bold ${size * 0.55}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', size / 2, size / 2);

  // Small accent dot
  ctx.beginPath();
  ctx.arc(size * 0.72, size * 0.28, size * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#64B5F6';
  ctx.fill();

  return canvas;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Generate all icons
console.log('Generating vRecall icons...\n');

sizes.forEach(size => {
  const canvas = drawIcon(size);
  const buffer = canvas.toBuffer('image/png');
  const filename = `icon-${size}.png`;
  const filepath = path.join(iconsDir, filename);

  fs.writeFileSync(filepath, buffer);
  console.log(`Created: ${filename}`);
});

console.log('\nAll icons generated successfully!');
