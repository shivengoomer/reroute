import {redirect} from "next/navigation";
import {safeNextPath} from "@/frontend/safe-values";
export default async function LegacyAuth({searchParams}:{searchParams:Promise<{mode?:string;next?:string}>}){const q=await searchParams;redirect(`${q.mode==="register"?"/signup":"/login"}${q.next?`?next=${encodeURIComponent(safeNextPath(q.next))}`:""}`);}
