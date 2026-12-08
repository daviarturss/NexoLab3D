# NexoLab3D — Gestão Financeira para Impressão 3D

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat-square&logo=postgresql&logoColor=white)

Web app full-stack de gestão financeira e operacional criado sob medida para a **NexoLab3D**, voltado para operações de **impressão 3D sob demanda (FDM e SLA)**.

## Para que serve

Centraliza todo o controle financeiro e de produção da equipe em um único lugar:

- **Dashboard & DRE**: receitas, despesas, saldo, margem média, gráficos e estoque de filamentos por cor.
- **Calculadora 3D & Histórico de Peças**: precificação FDM/SLA (filamento, energia, depreciação, manutenção, mão de obra, falhas, impostos e taxas), orçamento para WhatsApp e catálogo de peças salvas para reutilização.
- **Pedidos & Clientes**: controle de produção com **desconto e estorno automático** da gramatura do filamento no estoque e cadastro rápido de clientes.
- **Filamentos por Cor**: controle individual de PLA/PETG separado por cor, gramatura e custo.
- **Fluxo de Caixa**: contas a pagar e a receber (saldo realizado × previsto).
- **Sócios & Divisão do Caixa**: divisão automática ligada ao saldo em caixa, reserva da empresa e simulação de saque proporcional.
- **Acesso Restrito & Responsivo**: proteção por login da equipe e interface adaptada para celular, tablet e computador.

## Tecnologias

- **Next.js (App Router)** + **TypeScript** — front-end, proxy de autenticação e APIs
- **Tailwind CSS** + **Lucide Icons** — interface escura responsiva
- **Prisma ORM** + **PostgreSQL (Neon)** — banco de dados relacional em nuvem
- **Recharts** — gráficos financeiros
- **Zod** — validação de dados

## Como rodar / publicar

Configure as variáveis de ambiente com base em `.env.example` (`DATABASE_URL` e `APP_ACCESS_PASSWORD` ou `APP_USERS`), depois execute:

```bash
npm install
npx prisma db push
npm run dev
```

Para publicar online gratuitamente, conecte este repositório na **Vercel** com um banco **PostgreSQL no Neon** e adicione as variáveis de ambiente (`DATABASE_URL` e `APP_ACCESS_PASSWORD`).

## Sobre o desenvolvimento

Projeto idealizado, planejado e desenvolvido por mim com o auxílio de **Inteligência Artificial**, definindo toda a regra de negócio, identidade visual, fluxos financeiros e validações para o dia a dia da **NexoLab3D**.


....