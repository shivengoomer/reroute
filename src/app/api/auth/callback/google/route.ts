import { NextResponse } from "next/server";
import { finishGoogleAuth, InviteGoogleError, oauthCookie } from "@/lib/google-auth";
import { createAuthSession, buildAuthCookie } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const origin = process.env.APP_URL ?? request.url;
  let response: NextResponse;
  try {
    const { user, next } = await finishGoogleAuth(request);
    const token = await createAuthSession(user);
    response = NextResponse.redirect(new URL(next, origin));
    response.headers.append("Set-Cookie", buildAuthCookie(token, request.url));
  } catch (error) {
    const next = error instanceof InviteGoogleError ? `/join?google=${error.reason}` : "/login?error=google";
    response = NextResponse.redirect(new URL(next, origin));
  }
  response.headers.append("Set-Cookie", oauthCookie("", true));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
