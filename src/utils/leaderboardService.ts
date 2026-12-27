import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';

export const LEADERBOARD_COLLECTION = 'leaderboard';
export const LEADERBOARD_LIMIT = 50;

// Verbatim constraints synced with firebase-blueprint.json and firestore.rules
export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 24;
export const NICKNAME_PATTERN = /^[a-zA-Z0-9а-яА-ЯёЁ_ -]+$/;

export interface LeaderboardStatsPayload {
  rating: number;
  peakRating: number;
  wins: number;
  draws: number;
  losses: number;
  puzzlesSolved: number;
}

export interface LeaderboardEntry {
  userId: string;
  nickname: string;
  rating: number;
  peakRating: number;
  wins: number;
  draws: number;
  losses: number;
  puzzlesSolved: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type LeaderboardSort = 'rating' | 'puzzlesSolved';

export interface NicknameValidationResult {
  valid: boolean;
  value: string;
  error?: string;
}

export function validateNickname(raw: string): NicknameValidationResult {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length < NICKNAME_MIN_LENGTH) {
    return {
      valid: false,
      value,
      error: `Ник должен быть не короче ${NICKNAME_MIN_LENGTH} символов.`,
    };
  }
  if (value.length > NICKNAME_MAX_LENGTH) {
    return {
      valid: false,
      value,
      error: `Ник должен быть не длиннее ${NICKNAME_MAX_LENGTH} символов.`,
    };
  }
  if (value.includes('@')) {
    return {
      valid: false,
      value,
      error: 'Не используйте символ @ или адрес почты в нике.',
    };
  }
  if (!NICKNAME_PATTERN.test(value)) {
    return {
      valid: false,
      value,
      error: 'Допустимы только буквы, цифры, пробел, «_» и «-».',
    };
  }
  return { valid: true, value };
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeLeaderboardStats(
  input: LeaderboardStatsPayload
): LeaderboardStatsPayload {
  const rating = clampInt(input.rating, 0, 4000);
  const peakRating = Math.max(rating, clampInt(input.peakRating, 0, 4000));
  return {
    rating,
    peakRating,
    wins: clampInt(input.wins, 0, 100000),
    draws: clampInt(input.draws, 0, 100000),
    losses: clampInt(input.losses, 0, 100000),
    puzzlesSolved: clampInt(input.puzzlesSolved, 0, 1000000),
  };
}

export function areLeaderboardPayloadsEqual(
  a: Pick<
    LeaderboardEntry,
    'nickname' | 'rating' | 'peakRating' | 'wins' | 'draws' | 'losses' | 'puzzlesSolved'
  >,
  b: Pick<
    LeaderboardEntry,
    'nickname' | 'rating' | 'peakRating' | 'wins' | 'draws' | 'losses' | 'puzzlesSolved'
  >
): boolean {
  return (
    a.nickname === b.nickname &&
    a.rating === b.rating &&
    a.peakRating === b.peakRating &&
    a.wins === b.wins &&
    a.draws === b.draws &&
    a.losses === b.losses &&
    a.puzzlesSolved === b.puzzlesSolved
  );
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutLeaderboard(): Promise<void> {
  await signOut(auth);
}

export async function fetchMyLeaderboardEntry(
  uid: string
): Promise<LeaderboardEntry | null> {
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, LEADERBOARD_COLLECTION, uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      userId: String(data.userId ?? uid),
      nickname: String(data.nickname ?? ''),
      rating: Number(data.rating ?? 800),
      peakRating: Number(data.peakRating ?? 800),
      wins: Number(data.wins ?? 0),
      draws: Number(data.draws ?? 0),
      losses: Number(data.losses ?? 0),
      puzzlesSolved: Number(data.puzzlesSolved ?? 0),
      createdAt: (data.createdAt as Timestamp | null) ?? null,
      updatedAt: (data.updatedAt as Timestamp | null) ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchLeaderboardTop50(
  sortBy: LeaderboardSort
): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, LEADERBOARD_COLLECTION),
      orderBy(sortBy, 'desc'),
      limit(LEADERBOARD_LIMIT)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId ?? d.id),
        nickname: String(data.nickname ?? 'Игрок'),
        rating: Number(data.rating ?? 800),
        peakRating: Number(data.peakRating ?? 800),
        wins: Number(data.wins ?? 0),
        draws: Number(data.draws ?? 0),
        losses: Number(data.losses ?? 0),
        puzzlesSolved: Number(data.puzzlesSolved ?? 0),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
        updatedAt: (data.updatedAt as Timestamp | null) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
  }
}

export async function saveMyLeaderboardEntry(params: {
  uid: string;
  nickname: string;
  stats: LeaderboardStatsPayload;
  existingEntry: LeaderboardEntry | null;
}): Promise<LeaderboardEntry> {
  const { uid, existingEntry } = params;
  const check = validateNickname(params.nickname);
  if (!check.valid) {
    throw new Error(check.error || 'Некорректный ник.');
  }

  const sanitized = sanitizeLeaderboardStats(params.stats);
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;
  const docRef = doc(db, LEADERBOARD_COLLECTION, uid);

  const nextPayload = {
    nickname: check.value,
    ...sanitized,
  };

  if (existingEntry && areLeaderboardPayloadsEqual(existingEntry, nextPayload)) {
    return existingEntry;
  }

  try {
    if (!existingEntry) {
      await setDoc(docRef, {
        userId: uid,
        ...nextPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        ...nextPayload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingEntry ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }

  return {
    userId: uid,
    ...nextPayload,
    createdAt: existingEntry?.createdAt ?? null,
    updatedAt: null,
  };
}

export async function deleteMyLeaderboardEntry(uid: string): Promise<void> {
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function getFriendlyLeaderboardError(error: unknown): string {
  console.error('Full Leaderboard/Auth error:', error);
  const errCode =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  const codeSuffix = errCode ? ` (${errCode})` : '';

  if (lower.includes('popup-closed-by-user') || errCode.includes('popup-closed-by-user')) {
    return `Вход через Google отменён.${codeSuffix}`;
  }
  if (lower.includes('popup-blocked') || errCode.includes('popup-blocked')) {
    return `Браузер заблокировал окно входа. Разрешите всплывающие окна.${codeSuffix}`;
  }
  if (lower.includes('unauthorized-domain') || errCode.includes('unauthorized-domain')) {
    return `Этот домен не добавлен в Authorized domains в Firebase Authentication.${codeSuffix}`;
  }
  if (lower.includes('quota exceeded') || errCode.includes('quota-exceeded')) {
    return `Дневной лимит Firebase исчерпан. Попробуйте позже.${codeSuffix}`;
  }
  if (lower.includes('permission') || lower.includes('insufficient') || errCode.includes('permission-denied')) {
    return `Нет прав на выполнение операции.${codeSuffix}`;
  }
  if (lower.includes('network') || lower.includes('offline') || errCode.includes('network-request-failed')) {
    return `Нет соединения с Firebase.${codeSuffix}`;
  }
  if (
    lower.includes('ник ') ||
    lower.includes('не используйте') ||
    lower.includes('допустимы только')
  ) {
    return raw;
  }
  return `Не удалось выполнить запрос.${codeSuffix}`;
}
