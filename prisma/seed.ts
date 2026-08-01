import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // ตั้งค่าระบบ (single row)
  const settingsCount = await prisma.appSettings.count();
  if (settingsCount === 0) {
    await prisma.appSettings.create({ data: {} });
    console.log('✓ สร้าง app_settings ค่าเริ่มต้น');
  }

  // ข้อมูลบริษัท (single row placeholder)
  const companyCount = await prisma.company.count();
  if (companyCount === 0) {
    await prisma.company.create({
      data: { name: 'บริษัทของฉัน (แก้ไขที่หน้าตั้งค่าบริษัท)' },
    });
    console.log('✓ สร้าง company placeholder');
  }

  // ช่องทางรับเงินตั้งต้น: เงินสด + เงินโอน
  const channelCount = await prisma.paymentChannel.count();
  if (channelCount === 0) {
    await prisma.paymentChannel.createMany({
      data: [
        { name: 'เงินสด', type: 'cash', sortOrder: 1 },
        { name: 'เงินโอน', type: 'transfer', sortOrder: 2 },
      ],
    });
    console.log('✓ สร้างช่องทางรับเงิน: เงินสด, เงินโอน');
  }
}

main()
  .then(() => console.log('Seed เสร็จสิ้น'))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
