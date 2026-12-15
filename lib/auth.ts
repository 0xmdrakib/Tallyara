import { getServerSession, type NextAuthOptions } from "next-auth";
import Google from "next-auth/providers/google";

const sessionLifetime = 8 * 60 * 60;
const googleProvider = typeof Google === "function"
  ? Google
  : (Google as unknown as { default: typeof Google }).default;

export function getAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  const baseUrl = process.env.NEXTAUTH_URL?.trim();
  if (!clientId || !clientSecret || !secret || secret.length < 32 || !baseUrl) return null;

  try {
    const url = new URL(baseUrl);
    const localHttp = url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
    if (!(url.protocol === "https:" || localHttp) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
    return { clientId, clientSecret, secret, url };
  } catch {
    return null;
  }
}

export function isVerifiedGoogleProfile(profile: {
  sub?: string;
  email?: string;
  email_verified?: unknown;
}) {
  return typeof profile.sub === "string" && /^[!-~]{1,255}$/.test(profile.sub) &&
    typeof profile.email === "string" && !!profile.email.trim() && profile.email_verified === true;
}

declare module "next-auth" {
  interface Session {
    user?: { id: string; name?: string; email?: string; image?: string };
  }
}

export function authOptions(config: NonNullable<ReturnType<typeof getAuthConfig>>): NextAuthOptions {
  return {
    secret: config.secret,
    providers: [
      googleProvider({
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        authorization: { params: { scope: "openid email profile", prompt: "select_account" } },
        checks: ["pkce", "state", "nonce"],
      }),
    ],
    pages: { signIn: "/sign-in", error: "/sign-in" },
    useSecureCookies: config.url.protocol === "https:",
    session: { strategy: "jwt", maxAge: sessionLifetime },
    logger: {
      error(code) { console.error("[tallyara-auth]", code); },
      warn(code) { console.warn("[tallyara-auth]", code); },
    },
    callbacks: {
      signIn({ account, profile }) {
        return account?.provider === "google" && !!profile && isVerifiedGoogleProfile(profile);
      },
      jwt({ token, account, profile }) {
        if (account) {
          if (account.provider !== "google" || !profile || !isVerifiedGoogleProfile(profile)) return {};
          return {
            sub: profile.sub,
            name: typeof profile.name === 'string' ? profile.name.slice(0,120) : undefined,
            email: profile.email,
            picture: "picture" in profile && typeof profile.picture === 'string' && /^https:\/\/lh\d+\.googleusercontent\.com\//.test(profile.picture) ? profile.picture.slice(0,512) : undefined,
            verifiedGoogle: true,
            signedInUntil: Math.floor(Date.now() / 1000) + sessionLifetime,
          };
        }
        return token;
      },
      session({ session, token }) {
        if (token.verifiedGoogle !== true || typeof token.sub !== "string" || !token.sub ||
            typeof token.signedInUntil !== "number" || token.signedInUntil <= Date.now() / 1000) {
          return { expires: session.expires };
        }
        // Only the opaque Google subject is used to scope workspace data.
        return { expires: session.expires, user: { id: token.sub,
          ...(token.name && {name: token.name}), ...(token.email && {email: token.email}), ...(token.picture && {image: token.picture}) } };
      },
      redirect({ url }) {
        const dashboard = new URL("/dashboard", config.url);
        return url === dashboard.href || url === dashboard.pathname ? dashboard.href : config.url.origin + "/";

      },
    },
  };
}

export async function getCurrentUser() {
  const config = getAuthConfig();
  if (!config) return null;
  const session = await getServerSession(authOptions(config));
  return session?.user?.id ? { userId: "google:" + session.user.id, profile: {name:session.user.name, email:session.user.email, image:session.user.image} } : null;
}
