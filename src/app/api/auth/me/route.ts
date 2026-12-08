import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getAuthMode,
  isAuthRequired,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  return NextResponse.json({
    authenticated: Boolean(session),
    username: session?.username || null,
    authRequired: isAuthRequired(),
    authMode: getAuthMode(),
  });
}
