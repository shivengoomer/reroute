import { headers } from "next/headers";
import { getAuthUserFromRequest } from "./auth";
export async function currentUser() {
 const h=await headers();
 return getAuthUserFromRequest(new Request(process.env.APP_URL??"http://localhost:3210",{headers:{cookie:h.get("cookie")??""}}));
}
