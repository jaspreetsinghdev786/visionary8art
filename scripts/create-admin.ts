/**
 * Creates (or promotes) a super admin and prints a one-time random password.
 *
 *   npm run admin:create -- owner@example.com "Owner Name"
 *
 * The password is shown once and stored only as a bcrypt hash. Change it after first login.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const [email, name = "Store Owner"] = process.argv.slice(2);
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    console.error('Usage: npm run admin:create -- owner@example.com "Owner Name"');
    process.exit(1);
  }

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const password = randomBytes(12).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await db.user.upsert({
    where: { email: email.toLowerCase() },
    update: { role: "SUPER_ADMIN", status: "ACTIVE", passwordHash },
    create: { email: email.toLowerCase(), name, passwordHash, role: "SUPER_ADMIN" },
  });
  await db.admin.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, title: "Owner" } });
  await db.session.deleteMany({ where: { userId: user.id } });
  await db.$disconnect();

  console.log(`Super admin ready: ${user.email}`);
  console.log(`One-time password: ${password}`);
  console.log("Sign in at /login, then change it under Account > Profile.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
