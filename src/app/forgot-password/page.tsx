import type {Metadata} from "next";
import {AuthPage} from "@/components/auth/AuthPage";
export const metadata:Metadata={title:"Reset your password — Reroute"};
export default function Forgot(){return <AuthPage mode="forgot"/>;}
