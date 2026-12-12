import { loadEnvConfig } from "@next/env";
import { closeDatabase } from "../src/lib/database";
import { seedNamedDemoAccounts } from "../src/lib/demo-workspace";

loadEnvConfig(process.cwd());
async function main() {
  const password = process.env.REROUTE_DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error("Set REROUTE_DEMO_PASSWORD to at least 12 characters.");
  await seedNamedDemoAccounts(password);
  console.log("Demo analyst and manager accounts are available in the shared demo workspace.");
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to seed demo accounts.");
  process.exitCode = 1;
}).finally(closeDatabase);
