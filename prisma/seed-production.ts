import bcrypt from "bcryptjs";
import "dotenv/config";
import { db } from "../lib/db";

async function main() {
  const adminName = process.env.ADMIN_NAME?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD are required.",
    );
  }

  if (adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  if (adminPassword === "demo1234") {
    throw new Error("ADMIN_PASSWORD cannot use the demo password.");
  }

  if ((await db.user.count()) > 0) {
    console.log("A user already exists. Production seed made no changes.");
    return;
  }

  const passwordHash = bcrypt.hashSync(adminPassword, 10);

  await db.user.create({
    data: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  await db.workspaceSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  console.log("Production seed completed.");
}

main()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Production seed failed.",
    );
    process.exit(1);
  })
  .finally(() => db.$disconnect());
