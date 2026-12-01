import { createAuthClient } from '@neon/auth';

import type { User } from '@/api/users';
import type { Role } from '@/lib/enums';

import { env } from './env';

type NeonResult<T = unknown> = Promise<{ data: T | null; error: unknown }>;

/** The Neon Auth (Better Auth) methods this app uses; the package's own types leave the plugins out */
interface NeonClient {
  getSession(): NeonResult<{ session: { token?: string } } | null>;
  signIn: { email(body: { email: string; password: string }): NeonResult };
  signUp: { email(body: { name: string; email: string; password: string }): NeonResult };
  signOut(): NeonResult;
  emailOtp: {
    sendVerificationOtp(body: { email: string; type: 'email-verification' | 'sign-in' | 'forget-password' }): NeonResult;
    verifyEmail(body: { email: string; otp: string }): NeonResult;
    resetPassword(body: { email: string; otp: string; password: string }): NeonResult;
  };
  forgetPassword: { emailOtp(body: { email: string }): NeonResult };
  organization: {
    list(): NeonResult<Array<{ id: string }>>;
    listUserInvitations(): NeonResult<Array<{ id: string }>>;
    acceptInvitation(body: { invitationId: string }): NeonResult;
    create(body: { name: string; slug: string }): NeonResult<{ id: string }>;
    inviteMember(body: { email: string; role: 'admin' | 'member'; organizationId?: string; resend?: boolean }): NeonResult;
    listInvitations(params: { query: { organizationId: string } }): NeonResult<Array<{ id: string; email: string; status: string }>>;
    cancelInvitation(body: { invitationId: string }): NeonResult;
  };
}

/** Neon Auth, reached through /neon-auth on this site so its session cookie is first-party */
export const neon = env.neonAuth
  ? (createAuthClient(`${window.location.origin}/neon-auth`) as unknown as NeonClient)
  : null;
export const usesNeonAuth = neon !== null;

export const LOCAL_PASSWORD = 'password';
const LOCAL_SESSION_KEY = 'projectTracker.localUser';

// ---------- Session status (a tiny store React reads with useSyncExternalStore) ----------

export type SessionStatus = 'loading' | 'signedIn' | 'signedOut';

let status: SessionStatus = neon ? 'loading' : localStorage.getItem(LOCAL_SESSION_KEY) ? 'signedIn' : 'signedOut';
const listeners = new Set<() => void>();

function setStatus(next: SessionStatus) {
  if (next === status) return;
  status = next;
  listeners.forEach((listener) => listener());
}

/** Re-reads the Neon session and updates the status */
async function refreshNeonStatus(): Promise<boolean> {
  if (!neon) return false;
  const { data } = await neon.getSession();
  const signedIn = !!data?.session;
  setStatus(signedIn ? 'signedIn' : 'signedOut');
  return signedIn;
}

if (neon) void refreshNeonStatus().catch(() => setStatus('signedOut'));

export function getSessionStatus(): SessionStatus {
  return status;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---------- Tokens / headers for the API layer ----------

/** The Neon token (a short-lived JWT the backend verifies), refreshed by the SDK */
export async function getAccessToken(): Promise<string | null> {
  if (!neon) return null;
  const { data } = await neon.getSession();
  return data?.session?.token ?? null;
}

/** Local mode: the user id sent as X-Dev-User */
export function getDevUserId(): string | null {
  return neon ? null : localStorage.getItem(LOCAL_SESSION_KEY);
}

function setLocalUser(id: string | null) {
  if (id) localStorage.setItem(LOCAL_SESSION_KEY, id);
  else localStorage.removeItem(LOCAL_SESSION_KEY);
  setStatus(id ? 'signedIn' : 'signedOut');
}

// ---------- Errors ----------

/** Wrong email or password (one message for both) */
export class InvalidCredentialsError extends Error {
  constructor() {
    super('Incorrect email or password.');
    this.name = 'InvalidCredentialsError';
  }
}

/** The account exists but its email isn't verified yet */
export class EmailNotVerifiedError extends Error {
  constructor() {
    super('Verify your email first. We sent you a code.');
    this.name = 'EmailNotVerifiedError';
  }
}

interface NeonError {
  code?: string;
  message?: string;
  status?: number;
}

/** Turns a Neon { error } result (or a thrown error) into a readable Error */
function neonFailure(error: unknown, fallback: string): Error {
  const e = (error ?? {}) as NeonError;
  if (e.code === 'INVALID_EMAIL_OR_PASSWORD') return new InvalidCredentialsError();
  if (e.code === 'EMAIL_NOT_VERIFIED') return new EmailNotVerifiedError();
  const message = typeof e.message === 'string' && e.message !== '' ? e.message : fallback;
  return new Error(message);
}

/** Runs a Neon call; returns its data or throws a readable Error */
async function call<T>(run: () => Promise<{ data: T | null; error: unknown }>, fallback: string): Promise<T | null> {
  let result: { data: T | null; error: unknown };
  try {
    result = await run();
  } catch (e) {
    throw neonFailure((e as { error?: unknown }).error ?? e, fallback);
  }
  if (result.error) throw neonFailure(result.error, fallback);
  return result.data;
}

// ---------- Sign in / out ----------

export async function signIn(email: string, password: string): Promise<void> {
  if (neon) {
    const trimmed = email.trim();
    try {
      await call(() => neon.signIn.email({ email: trimmed, password }), "Couldn't sign in.");
    } catch (e) {
      if (e instanceof EmailNotVerifiedError) await sendVerificationCode(trimmed).catch(() => undefined);
      throw e;
    }
    await refreshNeonStatus();
    return;
  }

  if (password !== LOCAL_PASSWORD) throw new InvalidCredentialsError();
  // Imported here to avoid a load-time cycle (api/http imports this file)
  const { usersApi } = await import('@/api/users');
  const users = await usersApi.list({ size: 500 });
  const user = users.content.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) throw new InvalidCredentialsError();
  setLocalUser(user.id);
}

export async function signOut(): Promise<void> {
  if (neon) {
    await neon.signOut().catch(() => undefined);
    setStatus('signedOut');
  } else {
    setLocalUser(null);
  }
}

// ---------- Sign up and email verification (Neon) ----------

/** Creates a Neon account; returns true when it's signed in right away (no verification needed) */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  if (!neon) throw new Error('Sign-up needs Neon Auth.');
  await call(() => neon.signUp.email({ name: name.trim(), email: email.trim(), password }), "Couldn't create your account.");
  return refreshNeonStatus();
}

export async function sendVerificationCode(email: string): Promise<void> {
  if (!neon) return;
  await call(
    () => neon.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'email-verification' }),
    "Couldn't send the code.",
  );
}

/** Checks the emailed code; returns true when the user is now signed in */
export async function verifyEmail(email: string, code: string): Promise<boolean> {
  if (!neon) return false;
  await call(() => neon.emailOtp.verifyEmail({ email: email.trim(), otp: code.trim() }), 'That code is wrong or expired.');
  return refreshNeonStatus();
}

// ---------- Password reset ----------

/** Emails a reset code (Neon) and always resolves so it doesn't reveal who has an account */
export async function requestPasswordReset(email: string): Promise<void> {
  if (!neon) return; // local mode: nothing to send
  await neon.forgetPassword.emailOtp({ email: email.trim() }).catch(() => undefined);
}

/** Sets a new password with the emailed code (local mode: passwords aren't stored) */
export async function resetPassword(email: string, code: string, password: string): Promise<void> {
  if (!neon) return;
  await call(
    () => neon.emailOtp.resetPassword({ email: email.trim(), otp: code.trim(), password }),
    "Couldn't reset your password. The code may be wrong or expired.",
  );
}

// ---------- Invites ----------

/** Local mode only: accepts an /invite/:token link and signs in as the new user */
export async function completeInvite(token: string): Promise<User> {
  const { invitesApi } = await import('@/api/invites');
  const user = await invitesApi.accept(token);
  setLocalUser(user.id);
  return user;
}

const WORKSPACE_NAME = 'Alpha Project Compass';

/** The Neon organization used to send invite emails, joined or created on first use */
async function workspaceId(): Promise<string> {
  if (!neon) throw new Error('Invite emails need Neon Auth.');
  const mine = await call(() => neon.organization.list(), "Couldn't load your workspace.");
  if (mine?.[0]) return mine[0].id;

  // Invited admins join through their pending invitation
  const pending = (await call(() => neon.organization.listUserInvitations(), "Couldn't load your invitations.")) ?? [];
  for (const invitation of pending) {
    await neon.organization.acceptInvitation({ invitationId: invitation.id }).catch(() => undefined);
  }
  const joined = await call(() => neon.organization.list(), "Couldn't load your workspace.");
  if (joined?.[0]) return joined[0].id;

  // The first admin creates it
  const slug = `alpha-project-compass-${Math.random().toString(36).slice(2, 8)}`;
  const created = await call(() => neon.organization.create({ name: WORKSPACE_NAME, slug }), "Couldn't create the workspace.");
  if (!created) throw new Error("Couldn't create the workspace.");
  return created.id;
}

/** Asks Neon to email the invite; admins become Neon admins so they can invite others too */
export async function sendInviteEmail(email: string, role: Role, resend = false): Promise<void> {
  if (!neon) return; // local mode: the backend logs the link instead
  const organizationId = await workspaceId();
  await call(
    () => neon.organization.inviteMember({ email: email.trim(), role: role === 'admin' ? 'admin' : 'member', organizationId, resend }),
    "Couldn't send the invite email.",
  );
}

/** Cancels Neon's pending invite emails for this address so their links stop working (best effort) */
export async function cancelInviteEmail(email: string): Promise<void> {
  if (!neon) return;
  const { data: orgs } = await neon.organization.list();
  const organizationId = orgs?.[0]?.id;
  if (!organizationId) return;
  const { data: invitations } = await neon.organization.listInvitations({ query: { organizationId } });
  const target = email.trim().toLowerCase();
  for (const invitation of invitations ?? []) {
    if (invitation.status === 'pending' && invitation.email.toLowerCase() === target) {
      await neon.organization.cancelInvitation({ invitationId: invitation.id }).catch(() => undefined);
    }
  }
}

/** Accepts a Neon invitation from its email link (best effort: the backend decides access) */
export async function acceptInvitation(invitationId: string): Promise<void> {
  if (!neon || !invitationId) return;
  await neon.organization.acceptInvitation({ invitationId }).catch(() => undefined);
}
