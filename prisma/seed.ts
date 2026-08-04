// ============================================================
// Prisma Seed Script
// ============================================================
// Seeds the database with initial domain data.
// Run with: npx prisma db seed
// ============================================================

// @ts-expect-error - Prisma client types are generated at build time
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DOMAINS = [
  {
    name: "tempmailpro.com",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxa.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 45,
    priority: 10,
  },
  {
    name: "inboxly.io",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxb.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 45,
    priority: 9,
  },
  {
    name: "trashmail.dev",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxa.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 30,
    priority: 8,
  },
  {
    name: "ephemeral.email",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxb.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 60,
    priority: 7,
  },
  {
    name: "ghostmail.me",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxa.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 45,
    priority: 6,
  },
  {
    name: "quickinbox.xyz",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxb.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 30,
    priority: 5,
  },
  {
    name: "disposablemail.dev",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxa.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 45,
    priority: 4,
  },
  {
    name: "tempinbox.pro",
    isActive: true,
    mxStatus: "verified",
    mxRecord: "mxb.mailgun.org",
    spfStatus: "verified",
    dkimStatus: "verified",
    dmarcStatus: "verified",
    expiryMins: 60,
    priority: 3,
  },
];

async function main() {
  console.log("🌱 Seeding database...");

  for (const domain of DOMAINS) {
    await (prisma as any).domain.upsert({
      where: { name: domain.name },
      update: domain,
      create: domain,
    });
    console.log(`  ✅ ${domain.name}`);
  }

  // Seed some blocked domains
  const blockedDomains = [
    "mailinator.com",
    "guerrillamail.com",
    "sharklasers.com",
    "yopmail.com",
    "trashmail.com",
    "fakeinbox.com",
    "tempail.com",
    "throwaway.email",
  ];

  for (const domain of blockedDomains) {
    await (prisma as any).blacklist.upsert({
      where: { value: domain },
      update: {},
      create: {
        type: "domain",
        value: domain,
        reason: "Known disposable email provider",
      },
    });
  }
  console.log(`  ✅ ${blockedDomains.length} blocked domains`);

  console.log("✨ Seed complete!");
}

main()
  .catch((e: Error) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
