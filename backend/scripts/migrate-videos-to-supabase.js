import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../src/common/prisma.js';
import { uploadVideoToSupabase } from '../src/common/services/storage.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const videosDir = path.resolve(__dirname, '../uploads/videos');

async function main() {
  const localViolations = await prisma.violation.findMany({
    where: {
      videoUrl: { contains: '/uploads/videos/' },
    },
    orderBy: { id: 'asc' },
    select: { id: true, videoUrl: true },
  });

  console.log(`Found ${localViolations.length} violations with local /uploads/videos/ URLs.`);

  let updated = 0;
  let missing = 0;
  let failed = 0;

  for (const v of localViolations) {
    const filename = v.videoUrl.split('/uploads/videos/').pop()?.split('?')[0];
    if (!filename) {
      missing++;
      continue;
    }

    const filePath = path.join(videosDir, filename);
    if (!fs.existsSync(filePath)) {
      missing++;
      continue;
    }

    const publicUrl = await uploadVideoToSupabase(filePath, filename);
    if (!publicUrl) {
      failed++;
      continue;
    }

    await prisma.violation.update({
      where: { id: v.id },
      data: { videoUrl: publicUrl },
    });
    updated++;
    if (updated % 10 === 0 || updated === localViolations.length) {
      console.log(`Progress: ${updated}/${localViolations.length} uploaded & updated...`);
    }
  }

  console.log(`Done! Updated: ${updated}, Missing file: ${missing}, Upload failed: ${failed}`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('Migration error:', err);
  await prisma.$disconnect();
  process.exit(1);
});
