import { PrismaClient } from "@prisma/client";
import { seedDemoData } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  const result = await seedDemoData(prisma);
  console.log(result.message);
}

main()
  .catch((e) => {
    console.error("Erro ao popular o banco:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
