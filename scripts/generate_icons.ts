import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

async function run() {
  const srcPath = path.resolve('public/assets/aistudio/image_0bcd1c9f.png');
  const outDir = path.resolve('public/icons');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const image = sharp(srcPath);
  const metadata = await image.metadata();
  console.log('Source metadata:', metadata);

  // 1. icon-192.png (192x192)
  await sharp(srcPath)
    .resize(192, 192, { fit: 'contain', background: '#262421' })
    .png()
    .toFile(path.join(outDir, 'icon-192.png'));

  // 2. icon-512.png (512x512)
  await sharp(srcPath)
    .resize(512, 512, { fit: 'contain', background: '#262421' })
    .png()
    .toFile(path.join(outDir, 'icon-512.png'));

  // 3. icon-maskable-512.png (512x512, image in central 60% = 307x307, background #262421)
  const maskableSize = 512;
  const innerSize = Math.round(maskableSize * 0.6); // 307
  const innerBuffer = await sharp(srcPath)
    .resize(innerSize, innerSize, { fit: 'contain', background: { r: 38, g: 36, b: 33, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: maskableSize,
      height: maskableSize,
      channels: 4,
      background: '#262421'
    }
  })
    .composite([{ input: innerBuffer, gravity: 'center' }])
    .png()
    .toFile(path.join(outDir, 'icon-maskable-512.png'));

  // 4. apple-touch-icon.png (180x180, solid background #262421, no transparency)
  const appleBuffer = await sharp(srcPath)
    .resize(150, 150, { fit: 'contain', background: { r: 38, g: 36, b: 33, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 180,
      height: 180,
      channels: 3,
      background: '#262421'
    }
  })
    .composite([{ input: appleBuffer, gravity: 'center' }])
    .png()
    .toFile(path.join(outDir, 'apple-touch-icon.png'));

  // 5. favicon-32.png (32x32) in both public/ and public/icons/
  await sharp(srcPath)
    .resize(32, 32, { fit: 'contain', background: '#262421' })
    .png()
    .toFile(path.join(outDir, 'favicon-32.png'));

  await sharp(srcPath)
    .resize(32, 32, { fit: 'contain', background: '#262421' })
    .png()
    .toFile(path.resolve('public/favicon-32.png'));

  console.log('All icons generated successfully!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
