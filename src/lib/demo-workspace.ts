import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "./auth";
import { database } from "./database";
import { createShipment, defaultSettings } from "./operations";
import { practiceCases } from "@/data/practice-cases";
import { type AppUser } from "./saas-contracts";

const namedWorkspace = "reroute-demo-logins";
const roleNames = { analyst: "Demo Analyst", manager: "Demo Manager" } as const;

export function demoEnabled() {
  return process.env.REROUTE_DEMO_ENABLED === "true" || (!process.env.VERCEL && process.env.REROUTE_DEMO_ENABLED !== "false");
}

export function isWalkthroughWorkspace(workspaceId: string) {
  return workspaceId.startsWith("walkthrough-");
}

async function provisionDemo(workspaceId: string, password: string) {
  const db = await database();
  const createdAt = new Date().toISOString();
  const roles = ["analyst", "manager"] as const;
  const salt = randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(password, salt);
  const users = roles.map((role) => {
    const id = `${workspaceId}-${role}`;
    const email = workspaceId === namedWorkspace ? `${role}@demo` : `${role}+${workspaceId}@reroute.test`;
    return { _id: id, id, workspaceId, role, email, name: roleNames[role], salt, passwordHash, createdAt };
  });

  await db.client.withSession((session) => session.withTransaction(async () => {
    await db.workspaces.updateOne({ _id: workspaceId }, { $setOnInsert: {
      _id: workspaceId, ownerId: users[1].id, createdAt,
      settings: { ...defaultSettings, workspaceName: "Reroute walkthrough" },
    } }, { upsert: true, session });
    for (const user of users) {
      await db.users.updateOne({ _id: user.id, workspaceId }, {
        $setOnInsert: user,
      }, { upsert: true, session });
    }
  }));
  return users[0];
}

export async function seedNamedDemoAccounts(password: string) {
  await provisionDemo(namedWorkspace, password);
}

export async function createWalkthrough() {
  const workspaceId = `walkthrough-${randomUUID()}`;
  const analyst = await provisionDemo(workspaceId, randomBytes(32).toString("base64url"));
  const example = practiceCases.find((item) => item.key === "reroute");
  if (!example) throw new Error("Walkthrough shipment is missing.");
  const shipment = await createShipment(analyst, example.input, "workspace", `practice-reroute-${workspaceId}`);
  return { analyst, shipmentId: shipment.id };
}

export async function walkthroughManager(user: AppUser) {
  if (user.role !== "analyst" || !isWalkthroughWorkspace(user.workspaceId)) return null;
  return (await database()).users.findOne({
    _id: `${user.workspaceId}-manager`, workspaceId: user.workspaceId, role: "manager",
  });
}
