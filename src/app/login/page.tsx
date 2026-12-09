import type { Metadata } from "next";
import { AuthView } from "@/components/auth/AuthView";

export const metadata: Metadata = {
  title: "Sign in — Reroute",
  description:
    "Sign in to Reroute to analyze delayed shipments, compare carrier routes, and approve recovery bookings.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <AuthView initialMode="login" nextPath={params.next ?? null} />;
}
