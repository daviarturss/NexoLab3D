import { PrismaClient } from "@prisma/client";
import { clearAllBusinessData } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  await clearAllBusinessData(prisma);
  await prisma.businessSettings.upsert({
    where: { id: "default" },
    update: { companyName: "NexoLab3D" },
    create: { id: "default", companyName: "NexoLab3D" },
  });
  console.log("Banco zerado e configurado para NexoLab3D com sucesso!");
}

main()
  .catch((e) => {
    console.error("Erro ao limpar o banco:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
