import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authOptions, getAuthConfig } from "@/lib/auth";

const createAuthHandler = typeof NextAuth === "function"
  ? NextAuth
  : (NextAuth as unknown as { default: typeof NextAuth }).default;

async function handle(
  request: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> },
): Promise<Response> {
  const config = getAuthConfig();
  if (!config || request.headers.get("host")?.toLowerCase() !== config.url.host) {
    return Response.json({ error: "Google sign-in is unavailable on this address." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (request.method === "POST" && request.headers.get("origin") !== config.url.origin) {
    return Response.json({ error: "Use the sign-in page to continue." }, { status: 403 });
  }
  return createAuthHandler(authOptions(config))(request, context);
}

export { handle as GET, handle as POST };
