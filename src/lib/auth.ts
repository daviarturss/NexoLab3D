export const SESSION_COOKIE_NAME = "nexolab_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 dias

export interface SessionPayload {
  username: string;
  exp: number;
}

function getConfiguredUsers(): Map<string, { displayName: string; password: string }> {
  const raw = (process.env.APP_USERS || "").trim();
  const map = new Map<string, { displayName: string; password: string }>();
  if (!raw) return map;

  for (const entry of raw.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx <= 0) continue;
    const user = trimmed.slice(0, colonIdx).trim();
    const pass = trimmed.slice(colonIdx + 1).trim();
    if (user && pass) {
      map.set(user.toLowerCase(), { displayName: user, password: pass });
    }
  }
  return map;
}

export function isAuthConfigured(): boolean {
  const users = getConfiguredUsers();
  const sharedPass = (process.env.APP_ACCESS_PASSWORD || "").trim();
  return users.size > 0 || sharedPass.length > 0;
}

export function isAuthRequired(): boolean {
  // Em produção (Vercel), exige autenticação sempre (fail-closed)
  if (process.env.NODE_ENV === "production") return true;
  return isAuthConfigured();
}

export function getAuthMode(): "USERS" | "SHARED_PASSWORD" | "UNCONFIGURED" {
  if (getConfiguredUsers().size > 0) return "USERS";
  if ((process.env.APP_ACCESS_PASSWORD || "").trim().length > 0)
    return "SHARED_PASSWORD";
  return "UNCONFIGURED";
}

function getSigningSecret(): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.APP_ACCESS_PASSWORD ||
    process.env.APP_USERS ||
    "";
  return `nexolab3d-auth-v1:${secret}`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signData(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createSessionToken(username: string): Promise<string> {
  const payload: SessionPayload = {
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encodedPayload = toBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const sig = await signData(encodedPayload);
  return `${encodedPayload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, receivedSig] = parts;
  try {
    const expectedSig = await signData(encodedPayload);
    if (!timingSafeEqual(receivedSig, expectedSig)) return null;

    const jsonStr = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const payload = JSON.parse(jsonStr) as SessionPayload;
    if (!payload.username || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function validateCredentials(
  usernameInput: string,
  passwordInput: string
): { ok: true; displayName: string } | { ok: false; error: string } {
  const mode = getAuthMode();
  const password = (passwordInput || "").trim();
  const username = (usernameInput || "").trim();

  if (mode === "UNCONFIGURED") {
    return {
      ok: false,
      error:
        "Nenhuma senha configurada no servidor. Adicione APP_ACCESS_PASSWORD ou APP_USERS nas variáveis de ambiente da Vercel.",
    };
  }

  if (mode === "USERS") {
    if (!username || !password) {
      return { ok: false, error: "Informe seu usuário e senha." };
    }
    const users = getConfiguredUsers();
    const record = users.get(username.toLowerCase());
    if (!record || !timingSafeEqual(record.password, password)) {
      return { ok: false, error: "Usuário ou senha incorretos." };
    }
    return { ok: true, displayName: record.displayName };
  }

  // SHARED_PASSWORD
  const sharedPass = (process.env.APP_ACCESS_PASSWORD || "").trim();
  if (!password || !timingSafeEqual(sharedPass, password)) {
    return { ok: false, error: "Senha de acesso incorreta." };
  }
  return {
    ok: true,
    displayName: username || "Equipe NexoLab3D",
  };
}
