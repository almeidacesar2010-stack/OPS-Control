import { collection, query, where, getDocs, doc, setDoc, serverTimestamp, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { AppUser } from '../types';

/**
 * Auth & Security Utilities for User Management
 * Implements password hashing (SHA-256 via Web Crypto API) and password generation
 */

const SALT = "opscontrol_sec_salt_2026_v1";

/**
 * Converts any username or display identifier into a 100% valid internal email address for Firebase Auth.
 * e.g., "lucas.viana" -> "lucas.viana@opscontrol.internal"
 * "lucas viana" -> "lucas_viana@opscontrol.internal"
 */
export function getUsernameInternalEmail(username: string): string {
  if (!username) return "user_unknown@opscontrol.internal";
  let clean = username.trim().toLowerCase();
  if (clean.startsWith('@')) clean = clean.slice(1);
  const safeUser = clean.replace(/[^a-z0-9._-]/g, '_');
  return `${safeUser || 'user'}@opscontrol.internal`;
}

export function getTimestampMillis(ts: any): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  const parsed = new Date(ts).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

export function getUserRolePriority(role: any): number {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'moderator' || r === 'moderador') return 3;
  if (r === 'admin' || r === 'adm' || r === 'administrador' || r === 'superadmin') return 2;
  return 1;
}

function normalizeNameKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function normalizeIdentifierBase(raw?: string | null): string {
  let val = String(raw || '').trim().toLowerCase();
  if (!val) return '';
  if (val.startsWith('@')) val = val.slice(1);
  if (val.includes('@')) val = val.split('@')[0];
  val = val.replace(/_[a-z0-9]{5}$/, '');
  return val;
}

function compactIdentifierKey(raw?: string | null): string {
  return normalizeIdentifierBase(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function pickBestUserDoc(docs: { id: string; data: () => any }[]): { docId: string; data: AppUser } {
  const sorted = [...docs].sort((a, b) => {
    const dataA = a.data() as any;
    const dataB = b.data() as any;

    const modFlagA = dataA.roleUpdatedByModerator === true;
    const modFlagB = dataB.roleUpdatedByModerator === true;
    if (modFlagA !== modFlagB) {
      return modFlagB ? 1 : -1;
    }

    if (modFlagA && modFlagB) {
      const roleTimeA = getTimestampMillis(dataA.roleUpdatedAt);
      const roleTimeB = getTimestampMillis(dataB.roleUpdatedAt);
      if (roleTimeA !== roleTimeB) return roleTimeB - roleTimeA;
    }

    const priorityDiff = getUserRolePriority(dataB.role) - getUserRolePriority(dataA.role);
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    const roleTimeA = getTimestampMillis(dataA.roleUpdatedAt);
    const roleTimeB = getTimestampMillis(dataB.roleUpdatedAt);
    if (roleTimeA !== roleTimeB) return roleTimeB - roleTimeA;

    const migratedA = Boolean(dataA.migratedToUid);
    const migratedB = Boolean(dataB.migratedToUid);
    if (migratedA !== migratedB) {
      return migratedA ? 1 : -1;
    }

    const timeDiff = getTimestampMillis(dataB.updatedAt || dataB.createdAt) - getTimestampMillis(dataA.updatedAt || dataA.createdAt);
    return timeDiff;
  });
  return { docId: sorted[0].id, data: sorted[0].data() as AppUser };
}

/**
 * Finds all Firestore user docs matching any variant of email, username, or full name for the same account.
 */
export async function findMatchingUserDocs(params: {
  email?: string | null;
  authEmail?: string | null;
  username?: string | null;
  name?: string | null;
}): Promise<{ id: string; data: any }[]> {
  const usersRef = collection(db, 'users');
  const rawUsername = normalizeIdentifierBase(params.username || params.authEmail || params.email);
  const targetCompact = compactIdentifierKey(params.username || params.authEmail || params.email);
  const targetNameKey = normalizeNameKey(params.name);

  const candidateEmails = Array.from(
    new Set(
      [
        params.email ? String(params.email).trim().toLowerCase() : '',
        params.authEmail ? String(params.authEmail).trim().toLowerCase() : '',
        rawUsername ? getUsernameInternalEmail(rawUsername) : '',
        rawUsername ? `${rawUsername}@opscontrol.com` : '',
        rawUsername ? `${rawUsername}@oeg.local` : ''
      ].filter(Boolean)
    )
  );

  const candidateUsernames = Array.from(
    new Set(
      rawUsername ? [rawUsername, `@${rawUsername}`] : []
    )
  );

  const docMap = new Map<string, any>();

  await Promise.all([
    ...candidateEmails.map(async (em) => {
      try {
        const snap = await getDocs(query(usersRef, where('email', '==', em), limit(10)));
        snap.docs.forEach(d => docMap.set(d.id, d.data()));
      } catch (err) {
        console.warn('Matching email query note:', err);
      }
    }),
    ...candidateUsernames.map(async (un) => {
      try {
        const snap = await getDocs(query(usersRef, where('username', '==', un), limit(10)));
        snap.docs.forEach(d => docMap.set(d.id, d.data()));
      } catch (err) {
        console.warn('Matching username query note:', err);
      }
    }),
    (async () => {
      try {
        const snapAll = await getDocs(query(usersRef, limit(300)));
        snapAll.docs.forEach(d => {
          const uData = d.data() as any;
          const dEmail = String(uData.email || '').trim().toLowerCase();
          const dEmailBase = normalizeIdentifierBase(dEmail);
          const dUsernameBase = normalizeIdentifierBase(uData.username);
          const dCompactUser = compactIdentifierKey(uData.username || dEmail);
          const dNameKey = normalizeNameKey(uData.name);

          const emailMatched = Boolean(dEmail && candidateEmails.includes(dEmail));
          const baseMatched = Boolean(rawUsername && (dUsernameBase === rawUsername || dEmailBase === rawUsername));
          const compactMatched = Boolean(targetCompact && targetCompact.length >= 3 && dCompactUser === targetCompact);
          const nameMatched = Boolean(
            targetNameKey &&
            targetNameKey.length >= 3 &&
            dNameKey === targetNameKey
          );

          if (emailMatched || baseMatched || compactMatched || nameMatched) {
            docMap.set(d.id, uData);
          }
        });
      } catch (err) {
        console.warn('Bounded users scan note:', err);
      }
    })()
  ]);

  return Array.from(docMap.entries()).map(([id, data]) => ({ id, data }));
}

/**
 * Propagates role/profile changes to all duplicate Firestore user docs sharing the same email, username, or name
 * so the user's active Auth UID doc always reflects moderator updates.
 */
export async function syncRoleAcrossMatchingUserDocs(
  primaryDocId: string,
  identifiers: { email?: string | null; username?: string | null; name?: string | null },
  payload: Record<string, any>
): Promise<string[]> {
  const matches = await findMatchingUserDocs(identifiers);
  const syncedIds: string[] = [];
  for (const m of matches) {
    if (m.id !== primaryDocId) {
      try {
        await setDoc(doc(db, 'users', m.id), {
          ...payload,
          updatedAt: serverTimestamp()
        }, { merge: true });
        syncedIds.push(m.id);
      } catch (err) {
        console.warn('Duplicate user doc sync note:', err);
      }
    }
  }
  return syncedIds;
}

/**
 * Searches Firestore users collection for a user matching the provided username or email.
 */
export async function findUserByUsernameOrEmail(input: string): Promise<{ docId: string; data: AppUser } | null> {
  if (!input || !input.trim()) return null;
  const cleanInput = input.trim().toLowerCase().replace(/^@/, '');
  const usersRef = collection(db, 'users');

  const docMap = new Map<string, { id: string; data: () => any }>();
  const addDocs = (docs: { id: string; data: () => any }[]) => {
    docs.forEach(d => docMap.set(d.id, d));
  };

  // Query all exact identifier variants in parallel so duplicate/legacy docs are evaluated together
  await Promise.all([
    getDocs(query(usersRef, where('username', '==', cleanInput))).then(s => addDocs(s.docs)).catch(err => console.error('Error querying username in Firestore:', err)),
    getDocs(query(usersRef, where('username', '==', `@${cleanInput}`))).then(s => addDocs(s.docs)).catch(() => {}),
    getDocs(query(usersRef, where('email', '==', cleanInput))).then(s => addDocs(s.docs)).catch(err => console.error('Error querying email in Firestore:', err)),
    getDocs(query(usersRef, where('email', '==', getUsernameInternalEmail(cleanInput)))).then(s => addDocs(s.docs)).catch(err => console.error('Error querying internal email in Firestore:', err)),
    getDocs(query(usersRef, where('email', '==', `${cleanInput}@opscontrol.com`))).then(s => addDocs(s.docs)).catch(err => console.error('Error querying legacy email in Firestore:', err)),
    getDocs(query(usersRef, where('email', '==', `${cleanInput}@oeg.local`))).then(s => addDocs(s.docs)).catch(() => {})
  ]);

  if (docMap.size > 0) {
    return pickBestUserDoc(Array.from(docMap.values()));
  }

  // Fallback scan all users in Firestore (case-insensitive match)
  try {
    const snapAll = await getDocs(usersRef);
    const matches = snapAll.docs.filter(userDoc => {
      const uData = userDoc.data() as AppUser;
      const uName = (uData.username || '').trim().toLowerCase().replace(/^@/, '');
      const uEmail = (uData.email || '').trim().toLowerCase();
      const rawInputClean = input.trim().toLowerCase().replace(/^@/, '');

      return (
        uName === rawInputClean ||
        uEmail === rawInputClean ||
        uEmail === getUsernameInternalEmail(rawInputClean) ||
        uEmail === `${rawInputClean}@opscontrol.com` ||
        uEmail === `${rawInputClean}@oeg.local` ||
        (uData.name && uData.name.trim().toLowerCase() === rawInputClean)
      );
    });
    if (matches.length > 0) {
      return pickBestUserDoc(matches);
    }
  } catch (err) {
    console.error('Error scanning all users in Firestore:', err);
  }

  return null;
}

/**
 * Generates a SHA-256 hash for a given password string.
 * Ensures passwords are never stored in plain text.
 */
export async function hashPassword(password: string): Promise<string> {
  if (!password) return "";
  const encoder = new TextEncoder();
  const data = encoder.encode(password + SALT);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Compares a plain text password with a stored hash.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  const computedHash = await hashPassword(password);
  return computedHash === hash;
}

/**
 * Generates a strong random password for first access or password resets.
 * E.g. "xK9#mQ2!pL"
 */
export function generateTempPassword(length: number = 10): string {
  const uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lowercase = "abcdefghijkmnopqrstuvwxyz";
  const numbers = "23456789";
  const symbols = "!@#$%&*";

  const allChars = uppercase + lowercase + numbers + symbols;
  
  let password = "";
  // Ensure at least one char from each group
  password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  password += numbers.charAt(Math.floor(Math.random() * numbers.length));
  password += symbols.charAt(Math.floor(Math.random() * symbols.length));

  for (let i = password.length; i < length; i++) {
    password += allChars.charAt(Math.floor(Math.random() * allChars.length));
  }

  // Shuffle the generated password
  return password.split("").sort(() => 0.5 - Math.random()).join("");
}
