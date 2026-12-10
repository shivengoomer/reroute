import type {Metadata} from "next";
import {AuthPage} from "@/components/auth/AuthPage";
export const metadata:Metadata={title:"Create your workspace — Reroute"};
export default async function Signup({searchParams}:{searchParams:Promise<{next?:string}>}){const q=await searchParams;return <AuthPage mode="register" next={q.next}/>;}
