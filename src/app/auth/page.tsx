import type { Metadata } from "next";
import { AuthView } from "@/components/auth/AuthView";

export const metadata: Metadata = {
  title: "Authentication — Reroute",
  description:
    "Sign in or create an operator account for Reroute shipment recovery and approval workflows.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const params = await searchParams;
  const initialMode = params.mode === "register" ? "register" : "login";
  return <AuthView initialMode={initialMode} nextPath={params.next ?? null} />;
}
