import { PrismaClient } from "@prisma/client";
import { calculate3DPricing } from "./pricing";

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(12, 0, 0, 0);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return d;
}

export async function clearAllBusinessData(prisma: PrismaClient) {
  await prisma.partnerPayout.deleteMany();
  await prisma.profitDistribution.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.supplyMovement.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.savedPart.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.supply.deleteMany();
  await prisma.printer.deleteMany();
}

export async function seedDemoData(prisma: PrismaClient) {
  // Garante configurações padrão
  const settings = await prisma.businessSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      companyName: "NexoLab3D",
      kwhPrice: 0.95,
      laborHourlyRate: 35.0,
      defaultFailureRatePct: 10.0,
      defaultTaxRatePct: 6.0,
      defaultPaymentFeePct: 3.5,
      defaultProfitMarginPct: 45.0,
      slaConsumablePerMl: 0.05,
      monthlyFixedOverhead: 650.0,
    },
  });

  const existingPrinters = await prisma.printer.count();
  if (existingPrinters > 0) {
    return { seeded: false, message: "Banco já possui dados cadastrados." };
  }

  // Impressoras FDM e SLA
  const [bambuA1, ender3, saturn4] = await Promise.all([
    prisma.printer.create({
      data: {
        name: "Bambu Lab A1",
        technology: "FDM",
        model: "A1 Combo AMS Lite",
        powerWatts: 180,
        purchaseCost: 3900,
        lifespanHours: 4500,
        maintenancePerHour: 0.55,
        notes: "Principal impressora para PLA e PETG multicolorido",
      },
    }),
    prisma.printer.create({
      data: {
        name: "Creality K1C",
        technology: "FDM",
        model: "K1C Fechada",
        powerWatts: 260,
        purchaseCost: 4200,
        lifespanHours: 4000,
        maintenancePerHour: 0.7,
        notes: "Peças técnicas em ABS, ASA e PETG-CF",
      },
    }),
    prisma.printer.create({
      data: {
        name: "Elegoo Saturn 4 Ultra",
        technology: "SLA",
        model: "12K MSLA",
        powerWatts: 145,
        purchaseCost: 3600,
        lifespanHours: 2500,
        maintenancePerHour: 1.4,
        notes: "Miniaturas, action figures e protótipos de alta definição (inclui desgaste de LCD/PFA)",
      },
    }),
  ]);

  // Insumos (Filamentos, Resinas, Embalagens, Pós-processamento)
  const [plaPreto, plaBranco, petgCinza, resinaCinza, caixaP, alcoolIpa] =
    await Promise.all([
      prisma.supply.create({
        data: {
          name: "Filamento PLA Preto Fosco",
          category: "FILAMENT",
          materialType: "PLA",
          color: "Preto Fosco",
          brand: "3D Lab",
          unit: "g",
          packageSize: 1000,
          currentStock: 1620,
          minStock: 400,
          lastPackagePrice: 118,
          unitCost: 0.118,
          notes: "Alta rotatividade em peças decorativas e suportes",
        },
      }),
      prisma.supply.create({
        data: {
          name: "Filamento PLA Branco Seda",
          category: "FILAMENT",
          materialType: "PLA",
          color: "Branco",
          brand: "Voolt3D",
          unit: "g",
          packageSize: 1000,
          currentStock: 210, // abaixo do mínimo para demonstrar alerta
          minStock: 350,
          lastPackagePrice: 129,
          unitCost: 0.129,
          notes: "Repor urgente — usado em luminárias",
        },
      }),
      prisma.supply.create({
        data: {
          name: "Filamento PETG Cinza Grafite",
          category: "FILAMENT",
          materialType: "PETG",
          color: "Cinza Grafite",
          brand: "GTMax",
          unit: "g",
          packageSize: 1000,
          currentStock: 880,
          minStock: 300,
          lastPackagePrice: 135,
          unitCost: 0.135,
          notes: "Suportes mecânicos e peças resistentes ao calor",
        },
      }),
      prisma.supply.create({
        data: {
          name: "Resina ABS-Like 8K Cinza",
          category: "RESIN",
          materialType: "RESIN_ABS_LIKE",
          color: "Cinza",
          brand: "Elegoo",
          unit: "ml",
          packageSize: 1000,
          currentStock: 260, // abaixo do mínimo para alerta
          minStock: 350,
          lastPackagePrice: 215,
          unitCost: 0.215,
          notes: "Miniaturas RPG e bustos colecionáveis",
        },
      }),
      prisma.supply.create({
        data: {
          name: "Caixa Kraft 20x15x10 + Plástico Bolha",
          category: "PACKAGING",
          materialType: "Caixa",
          color: "Kraft",
          brand: "Klabin",
          unit: "un",
          packageSize: 50,
          currentStock: 34,
          minStock: 15,
          lastPackagePrice: 145,
          unitCost: 2.9,
        },
      }),
      prisma.supply.create({
        data: {
          name: "Álcool Isopropílico 99,8%",
          category: "POST_PROCESSING",
          materialType: "IPA",
          color: "Incolor",
          brand: "Implastec",
          unit: "ml",
          packageSize: 5000,
          currentStock: 3400,
          minStock: 1500,
          lastPackagePrice: 160,
          unitCost: 0.032,
        },
      }),
    ]);

  // Movimentações iniciais
  await prisma.supplyMovement.createMany({
    data: [
      {
        supplyId: plaPreto.id,
        type: "IN",
        quantity: 2000,
        unitCost: 0.118,
        totalCost: 236,
        reason: "Compra inicial de 2 bobinas",
        createdAt: daysAgo(45),
      },
      {
        supplyId: resinaCinza.id,
        type: "IN",
        quantity: 1000,
        unitCost: 0.215,
        totalCost: 215,
        reason: "Reposição mensal de resina",
        createdAt: daysAgo(30),
      },
      {
        supplyId: plaBranco.id,
        type: "LOSS",
        quantity: 65,
        unitCost: 0.129,
        totalCost: 8.39,
        reason: "Falha de aderência na mesa (warping)",
        createdAt: daysAgo(9),
      },
    ],
  });

  // Clientes
  const [cliRafael, cliMarina, cliTecno, cliBruno] = await Promise.all([
    prisma.customer.create({
      data: {
        name: "Rafael Mendes",
        phone: "(11) 98412-3390",
        email: "rafael.mendes@email.com",
        notes: "Colecionador de miniaturas RPG (pedidos recorrentes SLA)",
      },
    }),
    prisma.customer.create({
      data: {
        name: "Marina Costa Arquitetura",
        phone: "(11) 99102-7781",
        email: "contato@marinacostaarq.com.br",
        document: "34.812.900/0001-42",
        notes: "Maquetes e luminárias sob medida",
      },
    }),
    prisma.customer.create({
      data: {
        name: "TecnoAutomação Ltda",
        phone: "(19) 99744-1120",
        email: "compras@tecnoautomacao.com.br",
        document: "18.445.120/0001-08",
        notes: "Lotes de cases e suportes técnicos em PETG",
      },
    }),
    prisma.customer.create({
      data: {
        name: "Bruno Oliveira",
        phone: "(21) 97221-5409",
        email: "bruno.oliveira@email.com",
        notes: "Setup gamer — suportes de headset e organizadores",
      },
    }),
  ]);

  // Helper para criar pedido realista usando a calculadora
  async function createSeedOrder(params: {
    orderNumber: number;
    customerId: string;
    title: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    createdAt: Date;
    dueDate: Date;
    stockDeducted: boolean;
    item: {
      description: string;
      technology: "FDM" | "SLA";
      printer: typeof bambuA1;
      supply: typeof plaPreto;
      quantity: number;
      materialPerUnit: number;
      printTimeHours: number;
      laborMinutes: number;
      extraCost: number;
      targetMarginPct: number;
    };
  }) {
    const calc = calculate3DPricing({
      technology: params.item.technology,
      quantity: params.item.quantity,
      materialPerUnit: params.item.materialPerUnit,
      materialUnitCost: params.item.supply.unitCost,
      printTimeHours: params.item.printTimeHours,
      laborMinutes: params.item.laborMinutes,
      powerWatts: params.item.printer.powerWatts,
      kwhPrice: settings.kwhPrice,
      printerPurchaseCost: params.item.printer.purchaseCost,
      printerLifespanHours: params.item.printer.lifespanHours,
      printerMaintenancePerHour: params.item.printer.maintenancePerHour,
      laborHourlyRate: settings.laborHourlyRate,
      slaConsumablePerMl: settings.slaConsumablePerMl,
      extraCost: params.item.extraCost,
      failureRatePct: settings.defaultFailureRatePct,
      taxRatePct: settings.defaultTaxRatePct,
      paymentFeePct:
        params.paymentMethod === "PIX" ? 0 : settings.defaultPaymentFeePct,
      mode: "MARGIN",
      targetMarginPct: params.item.targetMarginPct,
      fixedSalePrice: 0,
    });

    const paidAmount =
      params.paymentStatus === "PAGO"
        ? calc.salePrice
        : params.paymentStatus === "PARCIAL"
          ? Math.round(calc.salePrice * 50) / 100
          : 0;

    const order = await prisma.order.create({
      data: {
        orderNumber: params.orderNumber,
        customerId: params.customerId,
        title: params.title,
        status: params.status,
        paymentStatus: params.paymentStatus,
        paymentMethod: params.paymentMethod,
        dueDate: params.dueDate,
        paidAmount,
        totalCost: calc.totalCost,
        totalSale: calc.salePrice,
        feesAndTaxes: calc.feesAndTaxes,
        netProfit: calc.netProfit,
        marginPct: calc.marginPct,
        stockDeducted: params.stockDeducted,
        createdAt: params.createdAt,
        items: {
          create: {
            description: params.item.description,
            technology: params.item.technology,
            printerId: params.item.printer.id,
            supplyId: params.item.supply.id,
            quantity: params.item.quantity,
            materialAmount: calc.totalMaterial,
            printTimeHours: params.item.printTimeHours,
            laborMinutes: params.item.laborMinutes,
            materialCost: calc.materialCost,
            energyCost: calc.energyCost,
            machineCost: calc.machineCost,
            laborCost: calc.laborCost,
            extraCost: calc.extraCost,
            failureCost: calc.failureCost,
            totalCost: calc.totalCost,
            salePrice: calc.salePrice,
            feesAndTaxes: calc.feesAndTaxes,
            netProfit: calc.netProfit,
          },
        },
      },
    });

    // Gera transação financeira correspondente
    if (params.paymentStatus === "PAGO") {
      await prisma.transaction.create({
        data: {
          type: "INCOME",
          description: `Pedido #${params.orderNumber} — ${params.title}`,
          category: "VENDA_PEDIDO",
          amount: calc.salePrice,
          dueDate: params.createdAt,
          paidAt: params.createdAt,
          status: "PAID",
          paymentMethod: params.paymentMethod,
          orderId: order.id,
        },
      });
    } else if (params.paymentStatus === "PARCIAL") {
      await prisma.transaction.create({
        data: {
          type: "INCOME",
          description: `Sinal 50% Pedido #${params.orderNumber} — ${params.title}`,
          category: "VENDA_PEDIDO",
          amount: paidAmount,
          dueDate: params.createdAt,
          paidAt: params.createdAt,
          status: "PAID",
          paymentMethod: params.paymentMethod,
          orderId: order.id,
        },
      });
      await prisma.transaction.create({
        data: {
          type: "INCOME",
          description: `Saldo restante Pedido #${params.orderNumber} — ${params.title}`,
          category: "VENDA_PEDIDO",
          amount: Math.round((calc.salePrice - paidAmount) * 100) / 100,
          dueDate: params.dueDate,
          status: "PENDING",
          paymentMethod: params.paymentMethod,
          orderId: order.id,
        },
      });
    } else if (params.status !== "ORCAMENTO" && params.status !== "CANCELADO") {
      await prisma.transaction.create({
        data: {
          type: "INCOME",
          description: `Pedido #${params.orderNumber} — ${params.title}`,
          category: "VENDA_PEDIDO",
          amount: calc.salePrice,
          dueDate: params.dueDate,
          status: "PENDING",
          paymentMethod: params.paymentMethod,
          orderId: order.id,
        },
      });
    }

    return order;
  }

  // Pedidos ao longo dos últimos 3 meses + mês atual para gráficos ricos
  await createSeedOrder({
    orderNumber: 1001,
    customerId: cliTecno.id,
    title: "Lote 15x Cases de Sensor IoT (PETG)",
    status: "ENTREGUE",
    paymentStatus: "PAGO",
    paymentMethod: "PIX",
    createdAt: daysAgo(72),
    dueDate: daysAgo(65),
    stockDeducted: true,
    item: {
      description: "Case protetor IP54 em PETG Grafite",
      technology: "FDM",
      printer: ender3,
      supply: petgCinza,
      quantity: 15,
      materialPerUnit: 42,
      printTimeHours: 19.5,
      laborMinutes: 55,
      extraCost: 18,
      targetMarginPct: 48,
    },
  });

  await createSeedOrder({
    orderNumber: 1002,
    customerId: cliRafael.id,
    title: "Kit 6 Miniaturas Dragões 75mm (Resina 8K)",
    status: "ENTREGUE",
    paymentStatus: "PAGO",
    paymentMethod: "CARTAO_CREDITO",
    createdAt: daysAgo(44),
    dueDate: daysAgo(38),
    stockDeducted: true,
    item: {
      description: "Miniaturas RPG alta definição com remoção de suportes e cura UV",
      technology: "SLA",
      printer: saturn4,
      supply: resinaCinza,
      quantity: 6,
      materialPerUnit: 58,
      printTimeHours: 11.5,
      laborMinutes: 75,
      extraCost: 12,
      targetMarginPct: 52,
    },
  });

  await createSeedOrder({
    orderNumber: 1003,
    customerId: cliMarina.id,
    title: "Maquete Topográfica Residencial",
    status: "ENTREGUE",
    paymentStatus: "PAGO",
    paymentMethod: "TRANSFERENCIA",
    createdAt: daysAgo(28),
    dueDate: daysAgo(21),
    stockDeducted: true,
    item: {
      description: "Maquete arquitetônica modular PLA Branco Seda",
      technology: "FDM",
      printer: bambuA1,
      supply: plaBranco,
      quantity: 1,
      materialPerUnit: 540,
      printTimeHours: 22,
      laborMinutes: 90,
      extraCost: 35,
      targetMarginPct: 50,
    },
  });

  await createSeedOrder({
    orderNumber: 1004,
    customerId: cliBruno.id,
    title: "Kit Setup Gamer (Suporte Headset + Controle)",
    status: "ENTREGUE",
    paymentStatus: "PAGO",
    paymentMethod: "PIX",
    createdAt: daysAgo(12),
    dueDate: daysAgo(8),
    stockDeducted: true,
    item: {
      description: "Suporte duplo PLA Preto Fosco com inserto antiderrapante",
      technology: "FDM",
      printer: bambuA1,
      supply: plaPreto,
      quantity: 3,
      materialPerUnit: 135,
      printTimeHours: 9.5,
      laborMinutes: 35,
      extraCost: 14,
      targetMarginPct: 46,
    },
  });

  await createSeedOrder({
    orderNumber: 1005,
    customerId: cliTecno.id,
    title: "Lote 20x Suportes de Trilho DIN",
    status: "IMPRIMINDO",
    paymentStatus: "PARCIAL",
    paymentMethod: "PIX",
    createdAt: daysAgo(4),
    dueDate: daysFromNow(3),
    stockDeducted: true,
    item: {
      description: "Suporte industrial trilho DIN 35mm em PETG",
      technology: "FDM",
      printer: ender3,
      supply: petgCinza,
      quantity: 20,
      materialPerUnit: 28,
      printTimeHours: 16,
      laborMinutes: 50,
      extraCost: 15,
      targetMarginPct: 48,
    },
  });

  await createSeedOrder({
    orderNumber: 1006,
    customerId: cliRafael.id,
    title: "Busto Colecionável 18cm (SLA 12K)",
    status: "POS_PROCESSAMENTO",
    paymentStatus: "PENDENTE",
    paymentMethod: "CARTAO_CREDITO",
    createdAt: daysAgo(2),
    dueDate: daysFromNow(2),
    stockDeducted: false,
    item: {
      description: "Busto oco com base detalhada em Resina ABS-Like 8K",
      technology: "SLA",
      printer: saturn4,
      supply: resinaCinza,
      quantity: 1,
      materialPerUnit: 190,
      printTimeHours: 8.5,
      laborMinutes: 60,
      extraCost: 10,
      targetMarginPct: 50,
    },
  });

  await createSeedOrder({
    orderNumber: 1007,
    customerId: cliMarina.id,
    title: "3x Luminárias Orgânicas Voronoi",
    status: "ORCAMENTO",
    paymentStatus: "PENDENTE",
    paymentMethod: "PIX",
    createdAt: daysAgo(1),
    dueDate: daysFromNow(7),
    stockDeducted: false,
    item: {
      description: "Cúpula luminária Voronoi PLA Branco + soquete LED",
      technology: "FDM",
      printer: bambuA1,
      supply: plaBranco,
      quantity: 3,
      materialPerUnit: 210,
      printTimeHours: 18,
      laborMinutes: 45,
      extraCost: 45,
      targetMarginPct: 45,
    },
  });

  // Despesas operacionais (últimos 3 meses + mês atual)
  await prisma.transaction.createMany({
    data: [
      {
        type: "EXPENSE",
        description: "Compra 3 bobinas PLA + PETG",
        category: "INSUMOS",
        amount: 371.0,
        dueDate: daysAgo(68),
        paidAt: daysAgo(68),
        status: "PAID",
        paymentMethod: "PIX",
        supplyId: plaPreto.id,
      },
      {
        type: "EXPENSE",
        description: "Conta de Energia Elétrica (Oficina)",
        category: "ENERGIA",
        amount: 218.5,
        dueDate: daysAgo(60),
        paidAt: daysAgo(60),
        status: "PAID",
        paymentMethod: "BOLETO",
      },
      {
        type: "EXPENSE",
        description: "Compra Resina ABS-Like 8K (2L) + Álcool IPA",
        category: "INSUMOS",
        amount: 540.0,
        dueDate: daysAgo(36),
        paidAt: daysAgo(36),
        status: "PAID",
        paymentMethod: "CARTAO_CREDITO",
        supplyId: resinaCinza.id,
      },
      {
        type: "EXPENSE",
        description: "Conta de Energia Elétrica (Mês anterior)",
        category: "ENERGIA",
        amount: 242.8,
        dueDate: daysAgo(30),
        paidAt: daysAgo(30),
        status: "PAID",
        paymentMethod: "BOLETO",
      },
      {
        type: "EXPENSE",
        description: "Guia DAS / MEI",
        category: "IMPOSTOS",
        amount: 75.6,
        dueDate: daysAgo(20),
        paidAt: daysAgo(20),
        status: "PAID",
        paymentMethod: "PIX",
      },
      {
        type: "EXPENSE",
        description: "Kit Bicos Endurecidos + Filme PFA Saturn 4",
        category: "MANUTENCAO",
        amount: 165.0,
        dueDate: daysAgo(11),
        paidAt: daysAgo(11),
        status: "PAID",
        paymentMethod: "CARTAO_CREDITO",
      },
      {
        type: "EXPENSE",
        description: "Caixas Kraft + Plástico Bolha (50 un)",
        category: "EMBALAGEM",
        amount: 145.0,
        dueDate: daysAgo(8),
        paidAt: daysAgo(8),
        status: "PAID",
        paymentMethod: "PIX",
        supplyId: caixaP.id,
      },
      {
        type: "EXPENSE",
        description: "Assinatura Biblioteca STL / Modelagem",
        category: "SOFTWARE_MODELOS",
        amount: 89.9,
        dueDate: daysAgo(5),
        paidAt: daysAgo(5),
        status: "PAID",
        paymentMethod: "CARTAO_CREDITO",
      },
      {
        type: "EXPENSE",
        description: "Conta de Energia Elétrica (Mês atual)",
        category: "ENERGIA",
        amount: 268.0,
        dueDate: daysFromNow(4),
        status: "PENDING",
        paymentMethod: "BOLETO",
      },
      {
        type: "EXPENSE",
        description: "Guia DAS / Impostos (Mês atual)",
        category: "IMPOSTOS",
        amount: 75.6,
        dueDate: daysFromNow(10),
        status: "PENDING",
        paymentMethod: "PIX",
      },
      {
        type: "EXPENSE",
        description: "Reposição Álcool IPA 5L",
        category: "INSUMOS",
        amount: 160.0,
        dueDate: daysAgo(2),
        status: "OVERDUE",
        paymentMethod: "BOLETO",
        supplyId: alcoolIpa.id,
      },
    ],
  });

  return { seeded: true, message: "Dados de demonstração carregados com sucesso!" };
}
