import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  LogIn,
  LogOut,
  Pencil,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { PlayerRatingStats } from '../types/chess';
import { loadPuzzleStats } from '../utils/lichessPuzzles';
import { INITIAL_PLAYER_ELO } from '../utils/ratingStats';
import {
  areLeaderboardPayloadsEqual,
  deleteMyLeaderboardEntry,
  fetchLeaderboardTop50,
  getFriendlyLeaderboardError,
  NICKNAME_MAX_LENGTH,
  saveMyLeaderboardEntry,
  signInWithGoogle,
  signOutLeaderboard,
  validateNickname,
  type LeaderboardEntry,
  type LeaderboardSort,
  type LeaderboardStatsPayload,
} from '../utils/leaderboardService';

interface LeaderboardModeProps {
  ratingStats?: PlayerRatingStats;
  authReady: boolean;
  firebaseUser: User | null;
  myEntry: LeaderboardEntry | null;
  onMyEntryChange: (entry: LeaderboardEntry | null) => void;
}

export const LeaderboardMode: React.FC<LeaderboardModeProps> = ({
  ratingStats,
  authReady,
  firebaseUser,
  myEntry,
  onMyEntryChange,
}) => {
  const [sortBy, setSortBy] = useState<LeaderboardSort>('rating');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [authBusy, setAuthBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [puzzleSnapshot, setPuzzleSnapshot] = useState(() => loadPuzzleStats());

  const localStats: LeaderboardStatsPayload = useMemo(
    () => ({
      rating: ratingStats?.rating ?? INITIAL_PLAYER_ELO,
      peakRating: ratingStats?.peakRating ?? ratingStats?.rating ?? INITIAL_PLAYER_ELO,
      wins: ratingStats?.wins ?? 0,
      draws: ratingStats?.draws ?? 0,
      losses: ratingStats?.losses ?? 0,
      puzzlesSolved: puzzleSnapshot.totalSolved,
    }),
    [ratingStats, puzzleSnapshot.totalSolved]
  );

  const loadList = useCallback(
    async (nextSort: LeaderboardSort, isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        setPuzzleSnapshot(loadPuzzleStats());
        const rows = await fetchLeaderboardTop50(nextSort);
        setEntries(rows);
      } catch (err) {
        setErrorMsg(getFriendlyLeaderboardError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadList(sortBy);
  }, [sortBy, loadList]);

  useEffect(() => {
    if (myEntry) {
      setNicknameDraft(myEntry.nickname);
    } else if (!editingNickname) {
      setNicknameDraft('');
    }
  }, [myEntry, editingNickname]);

  const showTempNote = (text: string) => {
    setStatusNote(text);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === text ? null : prev));
    }, 2600);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(getFriendlyLeaderboardError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    setConfirmDelete(false);
    setEditingNickname(false);
    try {
      await signOutLeaderboard();
    } catch (err) {
      setErrorMsg(getFriendlyLeaderboardError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveEntry = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!firebaseUser) return;
    const freshPuzzles = loadPuzzleStats();
    setPuzzleSnapshot(freshPuzzles);
    const statsToSave: LeaderboardStatsPayload = {
      ...localStats,
      puzzlesSolved: freshPuzzles.totalSolved,
    };

    const targetNickname = myEntry && !editingNickname ? myEntry.nickname : nicknameDraft;
    const check = validateNickname(targetNickname);
    if (!check.valid) {
      setErrorMsg(check.error || 'Введите корректный ник.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await saveMyLeaderboardEntry({
        uid: firebaseUser.uid,
        nickname: check.value,
        stats: statsToSave,
        existingEntry: myEntry,
      });
      onMyEntryChange(saved);
      setEditingNickname(false);
      showTempNote(myEntry ? 'Результат обновлён' : 'Вы в таблице лидеров');
      await loadList(sortBy, true);
    } catch (err) {
      setErrorMsg(getFriendlyLeaderboardError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!firebaseUser || !myEntry) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteMyLeaderboardEntry(firebaseUser.uid);
      onMyEntryChange(null);
      setConfirmDelete(false);
      setEditingNickname(false);
      setNicknameDraft('');
      showTempNote('Запись удалена из таблицы');
      await loadList(sortBy, true);
    } catch (err) {
      setErrorMsg(getFriendlyLeaderboardError(err));
    } finally {
      setDeleting(false);
    }
  };

  const needsSync =
    myEntry !== null &&
    !areLeaderboardPayloadsEqual(myEntry, {
      nickname: myEntry.nickname,
      ...localStats,
    });

  return (
    <div className="mx-auto w-full max-w-[820px] space-y-3 pb-4 overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37] bg-[#262421]">
            <Trophy className="h-5 w-5 text-[#F59E0B]" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-bold leading-tight text-[#FFFFFF]">
              Лидеры
            </h1>
            <p className="truncate text-[12px] text-[#9A9690]">
              Топ-50 игроков по рейтингу и задачам
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadList(sortBy, true)}
          disabled={refreshing || loading}
          aria-label="Обновить таблицу"
          className="btn-chess-secondary flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[8px] px-3 text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 text-[#BABABA] ${refreshing ? 'animate-spin' : ''}`}
            strokeWidth={2}
          />
          <span className="hidden sm:inline">Обновить</span>
        </button>
      </div>

      {/* Optional Google Sign-in & Nickname Panel (NEVER shows email or real name) */}
      <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3.5">
        {!authReady ? (
          <div className="text-[13px] text-[#9A9690]">Проверка входа...</div>
        ) : !firebaseUser ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#FFFFFF]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#81B64C]" strokeWidth={2} />
                <span>Участие в таблице лидеров</span>
              </div>
              <p className="text-[12.5px] leading-snug text-[#BABABA]">
                Вход через Google необязателен — без него сайт работает как раньше. Почта и
                настоящее имя не отображаются и не сохраняются, вы сами выбираете ник.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={authBusy}
              className="btn-chess-primary flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-[8px] px-4 text-[13.5px] font-bold cursor-pointer disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" strokeWidth={2.2} />
              <span>{authBusy ? 'Вход...' : 'Войти через Google'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37] bg-[#312E2B]">
                  <UserIcon className="h-[18px] w-[18px] text-[#81B64C]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-[#FFFFFF]">
                    {myEntry ? myEntry.nickname : 'Ник ещё не выбран'}
                  </div>
                  <div className="truncate text-[11.5px] text-[#9A9690] tabular-nums">
                    Ваши данные: {localStats.rating} Эло · {localStats.puzzlesSolved} задач
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={authBusy}
                className="btn-chess-secondary flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-semibold cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-[#BABABA]" strokeWidth={2} />
                <span>Выйти</span>
              </button>
            </div>

            {/* First-time nickname creation or rename form */}
            {(!myEntry || editingNickname) && (
              <form onSubmit={(e) => void handleSaveEntry(e)} className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={nicknameDraft}
                    maxLength={NICKNAME_MAX_LENGTH}
                    onChange={(e) => setNicknameDraft(e.target.value)}
                    placeholder="Придумайте ник (2–24 символа)"
                    aria-label="Ник в таблице лидеров"
                    className="h-[40px] min-w-0 flex-1 rounded-[8px] border border-[#3C3A37] bg-[#312E2B] px-3 text-[13.5px] text-[#FFFFFF] placeholder:text-[#7D7974] focus:border-[#81B64C] focus:outline-none"
                  />
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="btn-chess-primary flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-[8px] px-4 text-[13px] font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" strokeWidth={2.4} />
                      <span>{saving ? 'Сохранение...' : myEntry ? 'Сохранить' : 'Опубликовать'}</span>
                    </button>
                    {editingNickname && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNickname(false);
                          setNicknameDraft(myEntry?.nickname ?? '');
                          setErrorMsg(null);
                        }}
                        aria-label="Отмена"
                        className="btn-chess-secondary flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] cursor-pointer"
                      >
                        <X className="h-4 w-4 text-[#BABABA]" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11.5px] text-[#9A9690]">
                  Почта и настоящее имя из аккаунта Google скрыты и не попадают в базу.
                </p>
              </form>
            )}

            {/* Existing profile actions */}
            {myEntry && !editingNickname && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveEntry()}
                  disabled={saving}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-semibold cursor-pointer ${
                    needsSync ? 'btn-chess-primary font-bold' : 'btn-chess-secondary'
                  }`}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${saving ? 'animate-spin' : ''}`}
                    strokeWidth={2}
                  />
                  <span>{saving ? 'Обновление...' : needsSync ? 'Обновить мой результат' : 'Актуально'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNicknameDraft(myEntry.nickname);
                    setEditingNickname(true);
                    setConfirmDelete(false);
                  }}
                  className="btn-chess-secondary flex min-h-[36px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-semibold cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#BABABA]" strokeWidth={2} />
                  <span>Сменить ник</span>
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="btn-chess-secondary flex min-h-[36px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-semibold text-[#E57373] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Удалить запись</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry()}
                      disabled={deleting}
                      className="flex min-h-[36px] items-center gap-1 rounded-[7px] border border-[#C62828]/70 bg-[#5C2323] px-3 text-[12px] font-bold text-[#FFFFFF] cursor-pointer disabled:opacity-60"
                    >
                      {deleting ? 'Удаление...' : 'Подтвердить'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="btn-chess-secondary min-h-[36px] rounded-[7px] px-2.5 text-[12px] font-semibold cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {statusNote && (
          <div className="mt-2.5 rounded-[7px] border border-[#81B64C]/40 bg-[#2C3326] px-3 py-1.5 text-[12px] font-semibold text-[#B9DF8B]">
            {statusNote}
          </div>
        )}
        {errorMsg && (
          <div className="mt-2.5 rounded-[7px] border border-[#C62828]/50 bg-[#3B2323] px-3 py-2 text-[12.5px] text-[#F5B7B1]">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Sort tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-[#3C3A37] bg-[#262421] p-1">
        <button
          type="button"
          onClick={() => setSortBy('rating')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-[7px] px-3 text-[13px] font-bold transition-colors cursor-pointer ${
            sortBy === 'rating'
              ? 'bg-[#363430] text-[#81B64C]'
              : 'text-[#BABABA] hover:text-[#FFFFFF]'
          }`}
        >
          <TrendingUp className="h-4 w-4 shrink-0" strokeWidth={2.1} />
          <span className="truncate">По рейтингу</span>
        </button>
        <button
          type="button"
          onClick={() => setSortBy('puzzlesSolved')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-[7px] px-3 text-[13px] font-bold transition-colors cursor-pointer ${
            sortBy === 'puzzlesSolved'
              ? 'bg-[#363430] text-[#81B64C]'
              : 'text-[#BABABA] hover:text-[#FFFFFF]'
          }`}
        >
          <Puzzle className="h-4 w-4 shrink-0" strokeWidth={2.1} />
          <span className="truncate">По задачам</span>
        </button>
      </div>

      {/* Top-50 List */}
      <section className="overflow-hidden rounded-[10px] border border-[#3C3A37] bg-[#262421]">
        <div className="flex items-center justify-between border-b border-[#3C3A37] bg-[#22201D] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#9A9690]">
          <div className="flex items-center gap-3">
            <span className="w-[26px] text-center">#</span>
            <span>Игрок</span>
          </div>
          <span>{sortBy === 'rating' ? 'Рейтинг · В/Н/П' : 'Задачи · Эло'}</span>
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-[#9A9690]">
            Загрузка таблицы лидеров...
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <Trophy className="mb-2 h-8 w-8 text-[#5E5A55]" strokeWidth={1.6} />
            <div className="text-[14px] font-bold text-[#FFFFFF]">
              Пока нет участников
            </div>
            <p className="mt-1 max-w-[300px] text-[12.5px] text-[#9A9690]">
              Войдите через Google и выберите ник, чтобы занять первое место.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#3C3A37]">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = firebaseUser?.uid === entry.userId;
              const rankClass =
                rank === 1
                  ? 'text-[#F5B041] font-extrabold'
                  : rank === 2
                    ? 'text-[#D0D3D4] font-extrabold'
                    : rank === 3
                      ? 'text-[#DC7633] font-extrabold'
                      : 'text-[#9A9690] font-semibold';
              return (
                <li
                  key={entry.userId}
                  className={`flex min-h-[50px] items-center justify-between gap-2 px-3.5 py-2 ${
                    isMe ? 'bg-[#2C3326]/70' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className={`w-[26px] shrink-0 text-center font-mono text-[13px] tabular-nums ${rankClass}`}>
                      {rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-[13.5px] font-bold text-[#FFFFFF]">
                          {entry.nickname}
                        </span>
                        {isMe && (
                          <span className="shrink-0 text-[11px] font-semibold text-[#81B64C]">
                            (вы)
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[#9A9690] tabular-nums">
                        {sortBy === 'rating'
                          ? `Задач: ${entry.puzzlesSolved}`
                          : `В ${entry.wins} · Н ${entry.draws} · П ${entry.losses}`}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    {sortBy === 'rating' ? (
                      <>
                        <div className="font-mono text-[15px] font-bold text-[#81B64C]">
                          {entry.rating}
                        </div>
                        <div className="font-mono text-[10.5px] text-[#9A9690]">
                          {entry.wins}/{entry.draws}/{entry.losses}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-mono text-[15px] font-bold text-[#81B64C]">
                          {entry.puzzlesSolved}
                        </div>
                        <div className="font-mono text-[10.5px] text-[#9A9690]">
                          {entry.rating} Эло
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
