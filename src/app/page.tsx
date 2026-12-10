import {LandingPage} from "@/components/landing/LandingPage";
import {currentUser} from "@/lib/auth-session";
export default async function HomePage(){return <LandingPage signedIn={Boolean(await currentUser())}/>;}
