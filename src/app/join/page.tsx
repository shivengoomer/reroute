import type { Metadata } from "next";
import { JoinWorkspaceView } from "@/components/auth/JoinWorkspaceView";
import { googleConfigured } from "@/lib/google-auth";
import { currentUser } from "@/lib/auth-session";

export const metadata: Metadata = {
  title: "Join a workspace — Reroute",
  robots: { index: false, follow: false },
};

export default async function JoinPage() {
  return <JoinWorkspaceView signedIn={await currentUser()} googleEnabled={googleConfigured()} />;
}
