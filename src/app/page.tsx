import { LandingPage } from "@/components/landing/LandingPage";
import { Workspace } from "@/components/workspace/Workspace";

export default function HomePage() {
  return <LandingPage workspace={<Workspace />} />;
}
