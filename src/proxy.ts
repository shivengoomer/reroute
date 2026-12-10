import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME } from "@/lib/auth";
export function proxy(request:NextRequest) {
 const next=request.nextUrl.pathname+request.nextUrl.search;
 if(!request.cookies.get(AUTH_COOKIE_NAME)?.value) {
  const target=new URL("/login",request.url);target.searchParams.set("next",next);
  return NextResponse.redirect(target);
 }
 const headers=new Headers(request.headers);
 headers.set("x-reroute-path",next);
 return NextResponse.next({request:{headers}});
}
export const config={matcher:["/dashboard/:path*","/cases/:path*","/intake/:path*","/approvals/:path*","/history/:path*","/settings/:path*","/checks/:path*","/console/:path*","/shipments/:path*","/runs/:path*","/activity/:path*","/evals/:path*"]};
