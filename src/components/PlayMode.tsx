import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Flag,
  Handshake,
  RotateCcw,
  RefreshCw,
  BarChart3,
  Bot,
  Clock,
  User,
  Play,
  Shuffle,
  Circle,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Settings,
  Undo2,
  Users,
  LayoutGrid,
  AlertTriangle,
  Dices,
} from 'lucide-react';
import type {
  AnalyzedMove,
  EngineLine,
  EvalScore,
  PieceColor,
  PlayerRatingStats,
  TimeControl,
} from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { CapturedPieces } from './CapturedPieces';
import { MoveList } from './MoveList';
import { MoveNavBar } from './MoveNavBar';
import { MobileBottomSheet } from './MobileBottomSheet';
import { GameOverModal } from './GameOverModal';
import { ClassificationBadge, ClassificationCard } from './ClassificationUI';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import {
  evalToMoverWinProb,
  formatEval,
  MOVE_CLASSIFICATIONS,
} from '../engine/classification';
import { estimateBotElo, getBotTitle, stockfishEngine } from '../engine/stockfishService';
import { INITIAL_PLAYER_ELO } from '../utils/ratingStats';
import { analysisEngine } from '../engine/analysisEngine';
import { lookupOpeningByFen } from '../data/ecoBook';
import { chessSounds } from '../utils/sounds';
import { callGemini } from '../utils/aiExplain';
import { useBoardSettings } from '../contexts/BoardSettingsContext';
import {
  PositionEditorBoard,
  PositionEditorControls,
  type PositionEditorTool,
} from './PositionEditor';
import {
  BoardMap,
  SideColor,
  STANDARD_START_FEN,
  boardMapToFen,
  getStandardStartBoard,
  validatePositionForBot,
} from '../utils/positionValidation';
import {
  Chess960Game,
  generateChess960Start,
  isChess960MoveLegal,
  type Chess960StartSetup,
} from '../utils/chess960';
import {
  getBotById,
  isBotUnlocked,
  loadDefeatedBotIds,
  loadSelectedBotId,
  markBotDefeated,
  pickBotSpeechLine,
  saveSelectedBotId,
  type BotProfile,
} from '../data/bots';
import { BotAvatar } from './BotAvatar';
import { BotSelector } from './BotSelector';

const TIME_CONTROLS: TimeControl[] = [
  { id: 'none', label: 'Без часов', initialSeconds: 0, incrementSeconds: 0 },
  { id: '3+0', label: '3 мин', initialSeconds: 180, incrementSeconds: 0 },
  { id: '5+0', label: '5 мин', initialSeconds: 300, incrementSeconds: 0 },
  { id: '10+0', label: '10 мин', initialSeconds: 600, incrementSeconds: 0 },
  { id: '15+10', label: '15+10', initialSeconds: 900, incrementSeconds: 10 },
];

const PLAY_PREFS_STORAGE_KEY = 'chess_trainer_play_prefs_v1';

interface SavedPlayPrefs {
  botLevel?: number;
  colorChoice?: 'w' | 'b' | 'random';
  timeControlId?: string;
  playOpponent?: 'bot' | 'local' | 'position' | 'chess960';
  flipAfterMove?: boolean;
  blindfoldMode?: boolean;
}

function loadPlayPrefs(): SavedPlayPrefs {
  try {
    const raw = localStorage.getItem(PLAY_PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedPlayPrefs;
  } catch {
    return {};
  }
}

function savePlayPrefs(prefs: SavedPlayPrefs) {
  try {
    localStorage.setItem(PLAY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function getMobileLevelTierLabel(level: number): string {
  if (level >= 20) return 'Максимум';
  if (level >= 13) return 'Сильный';
  if (level >= 7) return 'Средний';
  return 'Новичок';
}

function PawnIcon({ color }: { color: 'w' | 'b' }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle
        cx="12"
        cy="6.5"
        r="3.2"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.6"
      />
      <path
        d="M9 10.5h6l-1 4.5 3.5 4.5H6.5L10 15l-1-4.5z"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect
        x="5.5"
        y="19"
        width="13"
        height="2.6"
        rx="1.2"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.4"
      />
    </svg>
  );
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface PlayModeProps {
  initialBotLevel: number;
  ponderEnabled: boolean;
  premoveEnabled: boolean;
  ratingStats?: PlayerRatingStats;
  onBotLevelChange: (level: number) => void;
  onOpenReview: (payload: {
    moves: AnalyzedMove[];
    pgn: string;
    playerColor: PieceColor;
    botLevel: number;
    result: string;
    resultReason: string;
    openingName?: string;
  }) => void;
  onSaveGame: (record: {
    id?: string;
    playerColor: PieceColor;
    botLevel: number;
    result: string;
    resultReason: string;
    pgn: string;
    movesCount: number;
    openingName?: string;
  }) => void;
  onSwitchMode?: (m: 'play' | 'study' | 'coach') => void;
}

export const PlayMode: React.FC<PlayModeProps> = ({
  initialBotLevel,
  ponderEnabled,
  premoveEnabled,
  ratingStats,
  onBotLevelChange,
  onOpenReview,
  onSaveGame,
  onSwitchMode: _onSwitchMode,
}) => {
  const { playerDisplayName } = useBoardSettings();
  const displayName = playerDisplayName?.trim() || 'Вы';
  const initialPrefs = useRef<SavedPlayPrefs>(loadPlayPrefs()).current;
  const [playOpponent, setPlayOpponent] = useState<'bot' | 'local' | 'position' | 'chess960'>(
    initialPrefs.playOpponent === 'local'
      ? 'local'
      : initialPrefs.playOpponent === 'position'
      ? 'position'
      : initialPrefs.playOpponent === 'chess960'
      ? 'chess960'
      : 'bot'
  );
  const isLocal = playOpponent === 'local';
  const isPositionMode = playOpponent === 'position';
  const isChess960Mode = playOpponent === 'chess960';
  const [fischerSetup, setFischerSetup] = useState<Chess960StartSetup>(() => generateChess960Start());
  const chess960GameRef = useRef<Chess960Game | null>(null);
  const [isActiveChess960, setIsActiveChess960] = useState<boolean>(false);
  const [editorBoard, setEditorBoard] = useState<BoardMap>(() => getStandardStartBoard());
  const [editorTurn, setEditorTurn] = useState<SideColor>('w');
  const [editorOrientation, setEditorOrientation] = useState<'white' | 'black'>('white');
  const [editorTool, setEditorTool] = useState<PositionEditorTool>('wQ');
  const [editorMeta, setEditorMeta] = useState<{
    castling?: string;
    enPassant?: string;
    halfMove?: number;
    fullMove?: number;
  }>({ castling: 'KQkq', enPassant: '-', halfMove: 0, fullMove: 1 });
  const [positionStartError, setPositionStartError] = useState<string>('');
  const [flipAfterMove, setFlipAfterMove] = useState<boolean>(
    typeof initialPrefs.flipAfterMove === 'boolean' ? initialPrefs.flipAfterMove : true
  );
  const [blindfoldMode, setBlindfoldMode] = useState<boolean>(
    Boolean(initialPrefs.blindfoldMode)
  );
  const [peekActive, setPeekActive] = useState<boolean>(false);
  const [peekSecondsLeft, setPeekSecondsLeft] = useState<number>(0);
  const [blindfoldNotice, setBlindfoldNotice] = useState<string>('');
  const [phase, setPhase] = useState<'setup' | 'playing' | 'ended'>('setup');
  const [botLevel, setBotLevel] = useState<number>(() => {
    const initialBot = getBotById(loadSelectedBotId());
    if (playOpponent === 'bot') return initialBot.stockfishLevel;
    return typeof initialPrefs.botLevel === 'number'
      ? Math.max(1, Math.min(20, initialPrefs.botLevel))
      : initialBotLevel;
  });
  const [selectedBotId, setSelectedBotId] = useState<string>(() => loadSelectedBotId());
  const [defeatedBotIds, setDefeatedBotIds] = useState<string[]>(() => loadDefeatedBotIds());
  const [newlyUnlockedBot, setNewlyUnlockedBot] = useState<BotProfile | null>(null);
  const [botBubble, setBotBubble] = useState<{ text: string; key: number } | null>(null);
  const [botEndQuote, setBotEndQuote] = useState<string>('');
  const selectedBot = getBotById(selectedBotId);
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>(
    initialPrefs.colorChoice === 'b' || initialPrefs.colorChoice === 'random'
      ? initialPrefs.colorChoice
      : 'w'
  );
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [timeControl, setTimeControl] = useState<TimeControl>(
    TIME_CONTROLS.find((tc) => tc.id === initialPrefs.timeControlId) ?? TIME_CONTROLS[3]
  );
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [engineLoading, setEngineLoading] = useState<boolean>(
    () => stockfishEngine.getDebugSnapshot().loading
  );

  const gameRef = useRef<Chess>(new Chess());
  const customStartFenRef = useRef<string | null>(null);
  const [startFen, setStartFen] = useState<string>(STANDARD_START_FEN);
  const [fen, setFen] = useState<string>(gameRef.current.fen());
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const movesRef = useRef<AnalyzedMove[]>(moves);
  movesRef.current = moves;
  const [viewedPly, setViewedPly] = useState<number | null>(null); // null = live latest, 0 = start, 1..N
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const { isMobile } = useIsMobileViewport();
  // Exact vertical reserve for mobile with ~18px safety margin so short phones fit with spare room
  const mobileReservedPx =
    phase === 'setup'
      ? isPositionMode
        ? 300
        : isChess960Mode
        ? 472
        : 458
      : !isLocal && blindfoldMode && phase === 'playing'
      ? 416
      : 356;
  const { containerRef, boardSize } = useBoardSize({
    // No desktop top header: main py (20) + top/bottom player bars (88) + MoveNavBar (40) + gap (22)
    reservedVerticalPx: 170,
    mobileReservedVerticalPx: mobileReservedPx,
    minSize: 220,
    maxSize: 780,
  });
  const [openingName, setOpeningName] = useState<string | undefined>(undefined);
  const [botThinking, setBotThinking] = useState(false);
  const [premove, setPremove] = useState<{ from: string; to: string; promotion?: string } | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [resultText, setResultText] = useState<string>('');
  const [resultReason, setResultReason] = useState<string>('');
  const [drawMessage, setDrawMessage] = useState<string>('');
  const [drawConfirm, setDrawConfirm] = useState(false);
  const [resignConfirm, setResignConfirm] = useState(false);
  const [gameOverModalOpen, setGameOverModalOpen] = useState(false);
  const [gameOverIsCheckmate, setGameOverIsCheckmate] = useState(false);
  const [lastSavedGameId, setLastSavedGameId] = useState<string>('');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [whiteTime, setWhiteTime] = useState(timeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState(timeControl.initialSeconds);

  const handleSelectBot = useCallback(
    (bot: BotProfile) => {
      setSelectedBotId(bot.id);
      saveSelectedBotId(bot.id);
      setBotLevel(bot.stockfishLevel);
      if (isBotUnlocked(bot, defeatedBotIds)) {
        onBotLevelChange(bot.stockfishLevel);
      }
    },
    [defeatedBotIds, onBotLevelChange]
  );

  // Sync if user picked Recommended Bot from MobileHomeScreen
  useEffect(() => {
    const storedId = loadSelectedBotId();
    if (storedId !== selectedBotId) {
      const b = getBotById(storedId);
      setSelectedBotId(b.id);
      setBotLevel(b.stockfishLevel);
    }
  }, [initialBotLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    savePlayPrefs({
      botLevel,
      colorChoice,
      timeControlId: timeControl.id,
      playOpponent,
      flipAfterMove,
      blindfoldMode,
    });
  }, [botLevel, colorChoice, timeControl.id, playOpponent, flipAfterMove, blindfoldMode]);

  useEffect(() => {
    return stockfishEngine.subscribeDebug((snap) => {
      setEngineLoading(Boolean(snap.loading));
    });
  }, []);

  const [loadingExplain, setLoadingExplain] = useState(false);
  const [explainError, setExplainError] = useState('');

  const lastLinesBeforeRef = useRef<EngineLine[]>([]);
  const lastEvalBeforeRef = useRef<EvalScore>({ cp: 20, mate: null });
  const gameSessionIdRef = useRef(0);
  const gameRecordIdRef = useRef('');
  const botMoveTokenRef = useRef(0);
  const savedEndRef = useRef(false);
  const whiteTimeRef = useRef(whiteTime);
  const blackTimeRef = useRef(blackTime);
  const ponderEnabledRef = useRef(ponderEnabled);
  const premoveEnabledRef = useRef(premoveEnabled);
  const premoveRef = useRef<{ from: string; to: string; promotion?: string } | null>(null);
  const executePremoveRef = useRef<
    ((move: { from: string; to: string; promotion?: string }) => boolean) | null
  >(null);
  const flipTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const peekIntervalRef = useRef<number | null>(null);
  const blindfoldNoticeTimerRef = useRef<number | null>(null);
  const botBubbleTimerRef = useRef<number | null>(null);
  const lastCommentedMistakePlyRef = useRef<number>(-1);
  const activeBotRef = useRef<BotProfile>(selectedBot);
  activeBotRef.current = selectedBot;

  const triggerBotSpeech = useCallback(
    (
      trigger: 'start' | 'capture' | 'check' | 'playerMistake' | 'win' | 'loss' | 'draw',
      bot: BotProfile = activeBotRef.current
    ) => {
      const text = pickBotSpeechLine(bot, trigger);
      if (!text) return '';
      if (botBubbleTimerRef.current !== null) {
        window.clearTimeout(botBubbleTimerRef.current);
      }
      setBotBubble({ text, key: Date.now() });
      botBubbleTimerRef.current = window.setTimeout(() => {
        setBotBubble(null);
        botBubbleTimerRef.current = null;
      }, 5200);
      return text;
    },
    []
  );

  const clearPeekTimers = useCallback(() => {
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    if (peekIntervalRef.current !== null) {
      window.clearInterval(peekIntervalRef.current);
      peekIntervalRef.current = null;
    }
    setPeekActive(false);
    setPeekSecondsLeft(0);
  }, []);

  const clearBlindfoldNotice = useCallback(() => {
    if (blindfoldNoticeTimerRef.current !== null) {
      window.clearTimeout(blindfoldNoticeTimerRef.current);
      blindfoldNoticeTimerRef.current = null;
    }
    setBlindfoldNotice('');
  }, []);

  const handlePeekStart = useCallback(() => {
    if (peekActive) return;
    clearPeekTimers();
    chessSounds.uiClick();
    setPeekActive(true);
    setPeekSecondsLeft(3);
    const endsAt = Date.now() + 3000;
    peekIntervalRef.current = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setPeekSecondsLeft(left);
    }, 150);
    peekTimerRef.current = window.setTimeout(() => {
      clearPeekTimers();
    }, 3000);
  }, [peekActive, clearPeekTimers]);

  const handleBlindfoldIllegalMove = useCallback((from: string, to: string) => {
    if (blindfoldNoticeTimerRef.current !== null) {
      window.clearTimeout(blindfoldNoticeTimerRef.current);
    }
    setBlindfoldNotice(`Ход ${from}–${to} невозможен`);
    blindfoldNoticeTimerRef.current = window.setTimeout(() => {
      setBlindfoldNotice('');
      blindfoldNoticeTimerRef.current = null;
    }, 2200);
  }, []);

  const clearPremove = useCallback(() => {
    premoveRef.current = null;
    setPremove(null);
  }, []);

  const handlePremoveChange = useCallback(
    (next: { from: string; to: string; promotion?: string } | null) => {
      if (isLocal || !premoveEnabledRef.current || phase !== 'playing') {
        premoveRef.current = null;
        setPremove(null);
        return;
      }
      premoveRef.current = next;
      setPremove(next);
    },
    [isLocal, phase]
  );

  const clearFlipTimer = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    whiteTimeRef.current = whiteTime;
  }, [whiteTime]);

  useEffect(() => {
    blackTimeRef.current = blackTime;
  }, [blackTime]);

  useEffect(() => {
    ponderEnabledRef.current = ponderEnabled;
    if (!ponderEnabled) {
      stockfishEngine.stopPonder();
    }
  }, [ponderEnabled]);

  useEffect(() => {
    premoveEnabledRef.current = premoveEnabled;
    if (!premoveEnabled || isLocal) {
      clearPremove();
    }
  }, [premoveEnabled, isLocal, clearPremove]);

  useEffect(() => {
    return () => {
      botMoveTokenRef.current += 1;
      clearPremove();
      clearFlipTimer();
      clearPeekTimers();
      clearBlindfoldNotice();
      if (botBubbleTimerRef.current !== null) {
        window.clearTimeout(botBubbleTimerRef.current);
      }
      stockfishEngine.stopPonder();
      analysisEngine.cancelAll();
    };
  }, [clearFlipTimer, clearPremove, clearPeekTimers, clearBlindfoldNotice]);

  useEffect(() => {
    if (!blindfoldMode || isLocal) {
      clearPeekTimers();
      clearBlindfoldNotice();
    }
  }, [blindfoldMode, isLocal, clearPeekTimers, clearBlindfoldNotice]);

  const endGame = useCallback(
    (result: string, reason: string, finalMoves: AnalyzedMove[], currentOpening?: string) => {
      if (savedEndRef.current) return;
      savedEndRef.current = true;
      botMoveTokenRef.current += 1;
      clearPremove();
      clearFlipTimer();
      clearPeekTimers();
      clearBlindfoldNotice();
      if (!isLocal) {
        stockfishEngine.stopPonder();
      }
      setPhase('ended');
      setBotThinking(false);
      setDrawConfirm(false);
      setResignConfirm(false);
      setResultText(result);
      setResultReason(reason);
      chessSounds.gameEnd();
      const g960 = chess960GameRef.current;
      const pgnText = g960
        ? g960.pgn(
            { Event: `Шахматы 960 #${fischerSetup.positionNumber}` },
            result
          )
        : gameRef.current.pgn();
      if (isLocal) {
        gameRef.current.header('Event', 'Партия вдвоём');
        gameRef.current.header('White', 'Белые');
        gameRef.current.header('Black', 'Чёрные');
        gameRef.current.header('Result', result);
      }
      if (!isLocal || finalMoves.length > 0) {
        if (!gameRecordIdRef.current) {
          gameRecordIdRef.current = `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        }
        setLastSavedGameId(gameRecordIdRef.current);
        onSaveGame({
          id: gameRecordIdRef.current,
          playerColor: isLocal ? 'w' : playerColor,
          botLevel: isLocal ? 0 : botLevel,
          result,
          resultReason: reason,
          pgn: pgnText,
          movesCount: Math.ceil(finalMoves.length / 2),
          openingName: isLocal
            ? currentOpening
              ? `Вдвоём · ${currentOpening}`
              : 'Партия вдвоём'
            : g960
            ? `Шахматы 960 #${fischerSetup.positionNumber}`
            : currentOpening,
        });
      } else {
        setLastSavedGameId('');
      }
      setGameOverIsCheckmate(g960 ? g960.isCheckmate() : gameRef.current.isCheckmate());
      if (!isLocal) {
        const activeBot = activeBotRef.current;
        const playerWon =
          (result === '1-0' && playerColor === 'w') ||
          (result === '0-1' && playerColor === 'b');
        const playerLost =
          (result === '1-0' && playerColor === 'b') ||
          (result === '0-1' && playerColor === 'w');

        const endLine = triggerBotSpeech(
          playerWon ? 'loss' : playerLost ? 'win' : 'draw',
          activeBot
        );
        setBotEndQuote(endLine);

        if (playerWon && !customStartFenRef.current) {
          const { defeatedIds, newlyUnlockedBot: unlocked } = markBotDefeated(activeBot.id);
          setDefeatedBotIds(defeatedIds);
          setNewlyUnlockedBot(unlocked);
        } else {
          setNewlyUnlockedBot(null);
        }
      } else {
        setBotEndQuote('');
        setNewlyUnlockedBot(null);
      }
      setGameOverModalOpen(true);
    },
    [playerColor, botLevel, onSaveGame, isLocal, fischerSetup.positionNumber, clearFlipTimer, clearPremove, clearPeekTimers, clearBlindfoldNotice, triggerBotSpeech]
  );

  // Chess clock timer
  useEffect(() => {
    if (phase !== 'playing' || timeControl.initialSeconds === 0) return;
    const interval = window.setInterval(() => {
      const turn = chess960GameRef.current ? chess960GameRef.current.turn() : gameRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            endGame('0-1', 'Время белых вышло', moves, openingName);
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            endGame('1-0', 'Время чёрных вышло', moves, openingName);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, timeControl.initialSeconds, moves, openingName, endGame]);

  const checkGameOver = useCallback(
    (updatedMoves: AnalyzedMove[], currentOpening?: string): boolean => {
      const g960 = chess960GameRef.current;
      if (g960) {
        if (!g960.isGameOver()) return false;
        if (g960.isCheckmate()) {
          const winnerColor: PieceColor = g960.turn() === 'w' ? 'b' : 'w';
          const winner = winnerColor === 'w' ? '1-0' : '0-1';
          const reason = winnerColor === 'w' ? 'Мат! Победили белые' : 'Мат! Победили чёрные';
          endGame(winner, reason, updatedMoves, currentOpening);
        } else if (g960.isStalemate()) {
          endGame('1/2-1/2', 'Пат — ничья', updatedMoves, currentOpening);
        } else if (g960.isThreefoldRepetition()) {
          endGame('1/2-1/2', 'Троекратное повторение позиции', updatedMoves, currentOpening);
        } else if (g960.isInsufficientMaterial()) {
          endGame('1/2-1/2', 'Недостаточно фигур для мата', updatedMoves, currentOpening);
        } else {
          endGame('1/2-1/2', 'Ничья по правилу 50 ходов', updatedMoves, currentOpening);
        }
        return true;
      }
      const g = gameRef.current;
      if (!g.isGameOver()) return false;
      if (g.isCheckmate()) {
        const winnerColor: PieceColor = g.turn() === 'w' ? 'b' : 'w';
        const winner = winnerColor === 'w' ? '1-0' : '0-1';
        const reason = winnerColor === 'w' ? 'Мат! Победили белые' : 'Мат! Победили чёрные';
        endGame(winner, reason, updatedMoves, currentOpening);
      } else if (g.isStalemate()) {
        endGame('1/2-1/2', 'Пат — ничья', updatedMoves, currentOpening);
      } else if (g.isThreefoldRepetition()) {
        endGame('1/2-1/2', 'Троекратное повторение позиции', updatedMoves, currentOpening);
      } else if (g.isInsufficientMaterial()) {
        endGame('1/2-1/2', 'Недостаточно фигур для мата', updatedMoves, currentOpening);
      } else {
        endGame('1/2-1/2', 'Ничья по правилу 50 ходов', updatedMoves, currentOpening);
      }
      return true;
    },
    [endGame]
  );

  const playMoveSound = (san: string, isCapture: boolean, isCastle: boolean, isPromo: boolean) => {
    if (san.includes('#')) chessSounds.checkmate();
    else if (san.includes('+')) chessSounds.check();
    else if (isPromo) chessSounds.promote();
    else if (isCastle) chessSounds.castle();
    else if (isCapture) chessSounds.capture();
    else chessSounds.move();
  };

  const evaluateMoveAsync = useCallback(
    (
      sessionId: number,
      ply: number,
      fenBefore: string,
      fenAfter: string,
      moveUci: string,
      moveSan: string,
      moverColor: PieceColor,
      isBookMove: boolean,
      hintLinesBefore?: EngineLine[]
    ) => {
      setEvaluating(true);
      analysisEngine.evaluateMoveTwoStage({
        ply,
        fenBefore,
        fenAfter,
        moveUci,
        moveSan,
        moverColor,
        isBookMove,
        hintLinesBefore,
        sessionId,
        isCurrentSession: () => sessionId === gameSessionIdRef.current,
        onUpdate: (stage, res) => {
          if (sessionId !== gameSessionIdRef.current) return;
          lastLinesBeforeRef.current = res.bestLinesBefore;
          lastEvalBeforeRef.current = res.evalAfter;

          setMoves((prev) =>
            prev.map((m) =>
              m.ply === ply && m.fenAfter === fenAfter
                ? {
                    ...m,
                    classification: res.classification,
                    evalBefore: res.evalBefore,
                    evalAfter: res.evalAfter,
                    winProbBefore: res.winProbBefore,
                    winProbAfter: res.winProbAfter,
                    winProbLoss: res.winProbLoss,
                    bestMoveUci: res.bestMoveUci ?? m.bestMoveUci,
                    bestMoveSan: res.bestMoveSan ?? m.bestMoveSan,
                    bestLinesBefore:
                      res.bestLinesBefore.length > 0 ? res.bestLinesBefore : m.bestLinesBefore,
                    isSacrifice: res.isSacrifice,
                    isEvaluating: false,
                  }
                : m
            )
          );

          if (
            !isLocal &&
            moverColor === playerColor &&
            (res.classification === 'mistake' || res.classification === 'blunder') &&
            lastCommentedMistakePlyRef.current !== ply
          ) {
            lastCommentedMistakePlyRef.current = ply;
            triggerBotSpeech('playerMistake');
          }

          if (stage !== 'deep' || sessionId === gameSessionIdRef.current) {
            setEvaluating(false);
          }
        },
      });
    },
    [isLocal, playerColor, triggerBotSpeech]
  );

  const tryStartPonder = useCallback(
    (sessionId: number, expectedFen: string, level: number, pvUci?: string[]) => {
      if (!ponderEnabledRef.current) return;
      if (customStartFenRef.current) return;
      if (!pvUci || pvUci.length < 2) return;
      if (sessionId !== gameSessionIdRef.current) return;
      const g = gameRef.current;
      if (g.isGameOver() || g.turn() !== playerColor || g.fen() !== expectedFen) return;

      const predictedMoveUci = pvUci[1];
      if (!predictedMoveUci || predictedMoveUci.length < 4) return;

      try {
        const cloned = new Chess(expectedFen);
        const moved = cloned.move({
          from: predictedMoveUci.slice(0, 2),
          to: predictedMoveUci.slice(2, 4),
          promotion: predictedMoveUci.length > 4 ? predictedMoveUci[4] : undefined,
        });
        if (!moved) return;

        const baseMovesUci = g
          .history({ verbose: true })
          .map((m) => `${m.from}${m.to}${m.promotion || ''}`);

        stockfishEngine.startPonder({
          predictedFen: cloned.fen(),
          predictedMoveUci,
          movesUci: [...baseMovesUci, predictedMoveUci],
          level1To20: level,
        });
      } catch {
        // Ignore invalid ponder prediction
      }
    },
    [playerColor]
  );

    const withTimeout = <T,>(promise: Promise<T>, ms: number, message: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error(message)), ms);
        promise.then(
          (value) => {
            window.clearTimeout(timer);
            resolve(value);
          },
          (err) => {
            window.clearTimeout(timer);
            reject(err);
          }
        );
      });

    const makeBotMove = useCallback(
    async (
      sessionId: number,
      level: number,
      lastUserMoveUci?: string,
      options?: { skipAutoPonder?: boolean }
    ): Promise<{
      fenBefore: string;
      fenAfter: string;
      ply: number;
      uci: string;
      san: string;
      color: PieceColor;
      isBook: boolean;
      pvUci?: string[];
    } | null> => {
      const g960 = chess960GameRef.current;
      const g = gameRef.current;
      if (g960 ? g960.isGameOver() : g.isGameOver()) return null;

      const requestedFen = g960 ? g960.fen() : g.fen();
      const token = ++botMoveTokenRef.current;
      const isStale = () =>
        sessionId !== gameSessionIdRef.current ||
        token !== botMoveTokenRef.current ||
        (g960
          ? chess960GameRef.current !== g960 || g960.fen() !== requestedFen
          : gameRef.current !== g || g.fen() !== requestedFen);

      setBotThinking(true);
      const startTime = Date.now();
      let fallbackNotice = '';
      let botRes: {
        uci: string;
        source: 'stockfish' | 'book' | 'cloud' | 'tablebase' | 'forced' | 'ponderhit' | 'idle';
        pvUci?: string[];
        bookLabel?: string;
      } | null = null;

      try {
        const isChess960Game = Boolean(g960);
        const movesUci = g960
          ? g960.historyVerbose().map((m) => m.uci)
          : g.history({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion || ''}`);
        const lastMoveWasCapture = g960
          ? Boolean(g960.historyVerbose().at(-1)?.captured)
          : Boolean(g.history({ verbose: true }).at(-1)?.captured);

        const botSide = g960 ? g960.turn() : g.turn();
        const remainingMs =
          timeControl.initialSeconds > 0
            ? (botSide === 'w' ? whiteTimeRef.current : blackTimeRef.current) * 1000
            : undefined;
        const incrementMs =
          timeControl.initialSeconds > 0 ? timeControl.incrementSeconds * 1000 : undefined;

        const isLegalInRequested = (candidateUci: string): boolean => {
          if (!candidateUci || candidateUci.length < 4) return false;
          if (isChess960Game) {
            return isChess960MoveLegal(requestedFen, candidateUci);
          }
          try {
            const check = new Chess(requestedFen);
            return Boolean(
              check.move({
                from: candidateUci.slice(0, 2),
                to: candidateUci.slice(2, 4),
                promotion: candidateUci.length > 4 ? candidateUci[4] : undefined,
              })
            );
          } catch {
            return false;
          }
        };

        const isCustomStart = Boolean(customStartFenRef.current) && !isChess960Game;
        const searchStartFen = isChess960Game ? g960!.initialFen : undefined;
        const searchMovesUci = isCustomStart ? undefined : movesUci;
        const activeBehavior =
          level === activeBotRef.current.stockfishLevel
            ? activeBotRef.current.behavior
            : undefined;

        // Attempt 1: normal search with strict 8s watchdog
        try {
          const res1 = await withTimeout(
            stockfishEngine.getBotMove(requestedFen, level, {
              startFen: searchStartFen,
              movesUci: searchMovesUci,
              lastMoveWasCapture,
              remainingMs,
              incrementMs,
              lastUserMoveUci,
              skipExternal: isCustomStart || isChess960Game,
              skipPonder: isCustomStart || isChess960Game,
              isChess960: isChess960Game,
              disableBotBook: isCustomStart || isChess960Game,
              watchdogMs: 8000,
              botBehavior: activeBehavior,
            }),
            8000,
            'Таймаут поиска бота (8 сек)'
          );
          if (isStale()) return null;
          if (!isLegalInRequested(res1.uci)) {
            throw new Error(`Нелегальный или пустой ход: ${res1.uci || '(пусто)'}`);
          }
          botRes = res1;
        } catch (err1) {
          if (isStale()) return null;
          console.error('[PlayMode] Ошибка или зависание Stockfish (попытка 1) — перезапуск worker:', err1);

          // Terminate stuck worker, reset search/queue/flags, restart engine and retry same position
          try {
            await withTimeout(
              stockfishEngine.resetAndRestartWorker('Таймаут поиска бота (8 сек)'),
              8000,
              'Таймаут перезапуска Stockfish'
            );
            if (isStale()) return null;

            const res2 = await withTimeout(
              stockfishEngine.getBotMove(requestedFen, level, {
                startFen: searchStartFen,
                movesUci: searchMovesUci,
                lastMoveWasCapture,
                remainingMs,
                incrementMs,
                skipExternal: true,
                skipPonder: true,
                forceMovetime: true,
                isChess960: isChess960Game,
                disableBotBook: isCustomStart || isChess960Game,
                watchdogMs: 8000,
                botBehavior: activeBehavior,
              }),
              8000,
              'Таймаут повторного поиска бота (8 сек)'
            );
            if (isStale()) return null;
            if (!isLegalInRequested(res2.uci)) {
              throw new Error(`Повторный поиск вернул нелегальный ход: ${res2.uci || '(пусто)'}`);
            }
            botRes = res2;
            fallbackNotice = 'Stockfish был перезапущен и выполнил ход.';
          } catch (err2) {
            if (isStale()) return null;
            console.error('[PlayMode] Повторный поиск Stockfish не удался — резервный ход:', err2);

            try {
              await stockfishEngine.resetAndRestartWorker('Резервный ход после сбоя');
            } catch (restartErr) {
              console.error('[PlayMode] Не удалось перезапустить Stockfish для резервного хода:', restartErr);
            }
            if (isStale()) return null;

            const fb = await stockfishEngine.getFallbackMove(requestedFen, level, {
              isChess960: isChess960Game,
            });
            if (isStale()) return null;
            if (!fb.uci || !isLegalInRequested(fb.uci)) {
              setDrawMessage('Не удалось получить ход от движка. Попробуйте отменить ход или начать новую партию.');
              return null;
            }
            botRes = { uci: fb.uci, source: 'stockfish' };
            fallbackNotice =
              fb.kind === 'low_depth'
                ? 'Движок долго отвечал — выполнен быстрый резервный ход.'
                : 'Движок не ответил — выполнен случайный легальный ход.';
          }
        }

        if (!botRes || isStale()) return null;
        const uci = botRes.uci;

        if (botRes.bookLabel) {
          setOpeningName(botRes.bookLabel);
        }

        // Play forced, cloud, and ponderhit replies immediately; gentle minimum only for book/tablebase
        const elapsed = Date.now() - startTime;
        if ((botRes.source === 'book' || botRes.source === 'tablebase') && elapsed < 160) {
          await new Promise((r) => window.setTimeout(r, 160 - elapsed));
        }
        if (isStale()) return null;

        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;

        let appliedColor: PieceColor;
        let appliedSan: string;
        let appliedUci: string;
        let appliedFrom: string;
        let appliedTo: string;
        let appliedCaptured = false;
        let appliedCastle = false;
        let appliedPromo = false;

        if (g960) {
          const moved960 = g960.move({ from, to, promotion });
          if (!moved960) {
            console.error('[PlayMode] Нелегальный ход бота 960 отклонен:', uci, 'FEN:', requestedFen);
            return null;
          }
          appliedColor = moved960.color;
          appliedSan = moved960.san;
          appliedUci = moved960.uci;
          appliedFrom = moved960.from;
          appliedTo = moved960.to;
          appliedCaptured = moved960.captured;
          appliedCastle = moved960.isCastle;
          appliedPromo = Boolean(moved960.promotion);
        } else {
          let moved = null;
          try {
            moved = g.move({ from, to, promotion });
          } catch (moveErr) {
            console.error('[PlayMode] Ошибка применения хода бота:', uci, moveErr);
            return null;
          }
          if (!moved) {
            console.error('[PlayMode] Нелегальный ход бота отклонен:', uci, 'FEN:', requestedFen);
            return null;
          }
          appliedColor = moved.color;
          appliedSan = moved.san;
          appliedUci = `${moved.from}${moved.to}${moved.promotion || ''}`;
          appliedFrom = moved.from;
          appliedTo = moved.to;
          appliedCaptured = Boolean(moved.captured);
          appliedCastle = moved.flags.includes('k') || moved.flags.includes('q');
          appliedPromo = Boolean(moved.promotion);
        }

        if (timeControl.incrementSeconds > 0) {
          if (appliedColor === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
          else setBlackTime((t) => t + timeControl.incrementSeconds);
        }

        const fenAfter = g960 ? g960.fen() : g.fen();
        const opening = g960 ? undefined : lookupOpeningByFen(fenAfter);
        if (opening) setOpeningName(`${opening.eco}: ${opening.name}`);
        const ply = g960 ? g960.historyLength() : g.history().length;

        playMoveSound(appliedSan, appliedCaptured, appliedCastle, appliedPromo);

        const isInstant = isChess960Game || Boolean(opening) || appliedSan.endsWith('#');
        const newRecord: AnalyzedMove = {
          ply,
          moveNumber: Math.ceil(ply / 2),
          color: appliedColor,
          san: appliedSan,
          uci: appliedUci,
          from: appliedFrom,
          to: appliedTo,
          fenBefore: requestedFen,
          fenAfter,
          classification: opening ? 'book' : 'good',
          evalBefore: isChess960Game ? { cp: 0, mate: null } : lastEvalBeforeRef.current,
          evalAfter: isChess960Game ? { cp: 0, mate: null } : lastEvalBeforeRef.current,
          winProbBefore: isChess960Game ? 50 : evalToMoverWinProb(lastEvalBeforeRef.current, appliedColor),
          winProbAfter: isChess960Game ? 50 : evalToMoverWinProb(lastEvalBeforeRef.current, appliedColor),
          winProbLoss: 0,
          bestLinesBefore: isChess960Game ? [] : lastLinesBeforeRef.current,
          openingName: opening ? `${opening.eco}: ${opening.name}` : openingName,
          ecoCode: opening?.eco,
          isEvaluating: !isInstant,
        };

        const isGameEnded = g960 ? g960.isGameOver() : g.isGameOver();
        setFen(fenAfter);
        setLastMove({ from: appliedFrom, to: appliedTo });
        setViewedPly(ply);
        setDrawMessage(fallbackNotice);

        const nextMoves = [...movesRef.current, newRecord];
        movesRef.current = nextMoves;
        setMoves(nextMoves);

        if (isGameEnded) {
          checkGameOver(nextMoves, newRecord.openingName);
        } else {
          if (appliedSan.includes('+')) {
            triggerBotSpeech('check');
          } else if (appliedCaptured) {
            triggerBotSpeech('capture');
          }
        }

        if (!isGameEnded && !isChess960Game) {
          // Separate analysis Worker runs in parallel — never blocks ponder or next move!
          evaluateMoveAsync(
            sessionId,
            ply,
            requestedFen,
            fenAfter,
            newRecord.uci,
            newRecord.san,
            appliedColor,
            Boolean(opening)
          );
          if (!options?.skipAutoPonder && !fallbackNotice) {
            tryStartPonder(sessionId, fenAfter, level, botRes.pvUci);
          }
        }

        return {
          fenBefore: requestedFen,
          fenAfter,
          ply,
          uci: newRecord.uci,
          san: newRecord.san,
          color: appliedColor,
          isBook: Boolean(opening),
          pvUci: botRes.pvUci,
        };
      } finally {
        if (sessionId === gameSessionIdRef.current && token === botMoveTokenRef.current) {
          setBotThinking(false);
        }
      }
    },
    [
      checkGameOver,
      evaluateMoveAsync,
      openingName,
      timeControl.incrementSeconds,
      timeControl.initialSeconds,
      tryStartPonder,
      triggerBotSpeech,
    ]
  );

  const startGame = () => {
    let customFenToUse: string | null = null;
    if (isPositionMode) {
      const validation = validatePositionForBot(editorBoard, editorTurn, editorMeta);
      if (!validation.ok) {
        setPositionStartError(validation.error);
        chessSounds.uiClick();
        return;
      }
      customFenToUse = validation.fen;
      setPositionStartError('');
    } else {
      setPositionStartError('');
    }

    botMoveTokenRef.current += 1;
    clearPremove();
    clearFlipTimer();
    clearPeekTimers();
    clearBlindfoldNotice();
    stockfishEngine.clearQueue();
    analysisEngine.cancelAll();
    const sessionId = ++gameSessionIdRef.current;
    gameRecordIdRef.current = `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    savedEndRef.current = false;

    const assigned: PieceColor = isLocal
      ? 'w'
      : colorChoice === 'random'
      ? Math.random() < 0.5
        ? 'w'
        : 'b'
      : colorChoice;

    if (!isLocal) {
      onBotLevelChange(botLevel);
    }

    if (isChess960Mode) {
      const start960 = fischerSetup.fen;
      chess960GameRef.current = new Chess960Game(start960);
      customStartFenRef.current = start960;
      setStartFen(start960);
      setIsActiveChess960(true);
      setOpeningName(`Шахматы 960 #${fischerSetup.positionNumber}`);
      gameRef.current = new Chess();
    } else if (customFenToUse) {
      chess960GameRef.current = null;
      setIsActiveChess960(false);
      customStartFenRef.current = customFenToUse;
      setStartFen(customFenToUse);
      gameRef.current = new Chess(customFenToUse);
      gameRef.current.header('Event', 'Партия с позиции');
      setOpeningName(undefined);
    } else {
      chess960GameRef.current = null;
      setIsActiveChess960(false);
      customStartFenRef.current = null;
      setStartFen(STANDARD_START_FEN);
      gameRef.current = new Chess();
      if (isLocal) {
        gameRef.current.header('Event', 'Партия вдвоём');
        gameRef.current.header('White', 'Белые');
        gameRef.current.header('Black', 'Чёрные');
      }
      setOpeningName(undefined);
    }

    lastLinesBeforeRef.current = [];
    lastEvalBeforeRef.current = { cp: 20, mate: null };

    setPlayerColor(assigned);
    setOrientation(assigned);
    setFen(chess960GameRef.current ? chess960GameRef.current.fen() : gameRef.current.fen());
    setMoves([]);
    setViewedPly(null);
    setLastMove(null);
    setResultText('');
    setResultReason('');
    setDrawMessage('');
    setDrawConfirm(false);
    setResignConfirm(false);
    setGameOverModalOpen(false);
    setGameOverIsCheckmate(false);
    setLastSavedGameId('');
    setExplainError('');
    setEvaluating(false);
    setBotThinking(false);
    setWhiteTime(timeControl.initialSeconds);
    setBlackTime(timeControl.initialSeconds);
    lastCommentedMistakePlyRef.current = -1;
    setBotEndQuote('');
    setNewlyUnlockedBot(null);
    setPhase('playing');

    if (!isLocal) {
      triggerBotSpeech('start');
      void stockfishEngine.newGame({ isChess960: isChess960Mode }).catch(() => {});

      const firstTurn = chess960GameRef.current ? chess960GameRef.current.turn() : gameRef.current.turn();
      if (firstTurn !== assigned) {
        void makeBotMove(sessionId, botLevel);
      }
    } else {
      setBotBubble(null);
    }
  };

  const handleUserMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
    const active960 = chess960GameRef.current;
    // Allow live move on initial board in mobile setup phase -> starts clockless game immediately
    const startingFromSetup = phase === 'setup' && isMobile && !isPositionMode && !isChess960Mode;
    if (!startingFromSetup && (phase !== 'playing' || (!isLocal && botThinking))) return false;

    if (!startingFromSetup && active960) {
      if (!isLocal && active960.turn() !== playerColor) return false;
      const moved960 = active960.move({ from, to, promotion });
      if (!moved960) return false;

      clearPremove();
      clearFlipTimer();

      if (timeControl.incrementSeconds > 0) {
        if (moved960.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
        else setBlackTime((t) => t + timeControl.incrementSeconds);
      }

      const ply = active960.historyLength();
      playMoveSound(moved960.san, moved960.captured, moved960.isCastle, Boolean(moved960.promotion));

      const newRecord: AnalyzedMove = {
        ply,
        moveNumber: Math.ceil(ply / 2),
        color: moved960.color,
        san: moved960.san,
        uci: moved960.uci,
        from: moved960.from,
        to: moved960.to,
        fenBefore: moved960.fenBefore,
        fenAfter: moved960.fenAfter,
        classification: 'good',
        evalBefore: { cp: 0, mate: null },
        evalAfter: { cp: 0, mate: null },
        winProbBefore: 50,
        winProbAfter: 50,
        winProbLoss: 0,
        bestLinesBefore: [],
        openingName: `Шахматы 960 #${fischerSetup.positionNumber}`,
        isEvaluating: false,
      };

      setFen(moved960.fenAfter);
      setLastMove({ from: moved960.from, to: moved960.to });
      setViewedPly(ply);
      setDrawMessage('');
      setDrawConfirm(false);
      setResignConfirm(false);
      setExplainError('');

      const nextMoves = [...moves, newRecord];
      setMoves(nextMoves);

      if (!checkGameOver(nextMoves, newRecord.openingName)) {
        void makeBotMove(gameSessionIdRef.current, botLevel, newRecord.uci);
      }
      return true;
    }

    const g = startingFromSetup ? new Chess() : gameRef.current;
    if (!startingFromSetup && !isLocal && g.turn() !== playerColor) return false;

    const fenBefore = g.fen();
    let moved = null;
    try {
      moved = g.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moved) return false;

    clearPremove();
    clearFlipTimer();

    let sessionId = gameSessionIdRef.current;
    if (startingFromSetup) {
      stockfishEngine.clearQueue();
      analysisEngine.cancelAll();
      sessionId = ++gameSessionIdRef.current;
      gameRecordIdRef.current = `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      savedEndRef.current = false;
      chess960GameRef.current = null;
      setIsActiveChess960(false);
      customStartFenRef.current = null;
      setStartFen(STANDARD_START_FEN);
      gameRef.current = g;
      if (isLocal) {
        gameRef.current.header('Event', 'Партия вдвоём');
        gameRef.current.header('White', 'Белые');
        gameRef.current.header('Black', 'Чёрные');
      }
      lastLinesBeforeRef.current = [];
      lastEvalBeforeRef.current = { cp: 20, mate: null };
      if (!isLocal) {
        onBotLevelChange(botLevel);
      }
      setPlayerColor('w');
      setOrientation('w');
      setTimeControl(TIME_CONTROLS[0]); // Без часов for instant board-move start
      setWhiteTime(0);
      setBlackTime(0);
      setOpeningName(undefined);
      setResultText('');
      setResultReason('');
      setDrawMessage('');
      setDrawConfirm(false);
      setResignConfirm(false);
      setGameOverModalOpen(false);
      setGameOverIsCheckmate(false);
      setLastSavedGameId('');
      setExplainError('');
      setEvaluating(false);
      setBotThinking(false);
      setPhase('playing');
      if (!isLocal) {
        void stockfishEngine.newGame({ isChess960: false }).catch(() => {});
      }
    } else if (timeControl.incrementSeconds > 0) {
      if (moved.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
      else setBlackTime((t) => t + timeControl.incrementSeconds);
    }

    const fenAfter = g.fen();
    const opening = lookupOpeningByFen(fenAfter);
    if (opening) setOpeningName(`${opening.eco}: ${opening.name}`);
    const ply = g.history().length;

    playMoveSound(
      moved.san,
      Boolean(moved.captured),
      moved.flags.includes('k') || moved.flags.includes('q'),
      Boolean(moved.promotion)
    );

    const isInstant = isLocal || Boolean(opening) || moved.san.endsWith('#');
    const newRecord: AnalyzedMove = {
      ply,
      moveNumber: Math.ceil(ply / 2),
      color: moved.color,
      san: moved.san,
      uci: `${moved.from}${moved.to}${moved.promotion || ''}`,
      from: moved.from,
      to: moved.to,
      fenBefore,
      fenAfter,
      classification: opening ? 'book' : 'good',
      evalBefore: isLocal ? { cp: 0, mate: null } : lastEvalBeforeRef.current,
      evalAfter: isLocal ? { cp: 0, mate: null } : lastEvalBeforeRef.current,
      winProbBefore: isLocal ? 50 : evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
      winProbAfter: isLocal ? 50 : evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
      winProbLoss: 0,
      bestLinesBefore: isLocal ? [] : lastLinesBeforeRef.current,
      openingName: opening ? `${opening.eco}: ${opening.name}` : openingName,
      ecoCode: opening?.eco,
      isEvaluating: !isInstant,
    };

    setFen(fenAfter);
    setLastMove({ from: moved.from, to: moved.to });
    setViewedPly(ply);
    setDrawMessage('');
    setDrawConfirm(false);
    setResignConfirm(false);
    setExplainError('');

    const nextMoves = startingFromSetup ? [newRecord] : [...moves, newRecord];
    setMoves(nextMoves);

    if (isLocal) {
      if (!checkGameOver(nextMoves, newRecord.openingName) && flipAfterMove) {
        const nextTurn = g.turn();
        flipTimerRef.current = window.setTimeout(() => {
          flipTimerRef.current = null;
          setOrientation(nextTurn);
        }, 320);
      }
      return true;
    }

    if (!checkGameOver(nextMoves, newRecord.openingName)) {
      // Dedicated analysis Worker evaluates player's move in parallel with the bot Worker!
      evaluateMoveAsync(
        sessionId,
        ply,
        fenBefore,
        fenAfter,
        newRecord.uci,
        newRecord.san,
        moved.color,
        Boolean(opening)
      );

      if (!stockfishEngine.hasPonderHit(newRecord.uci)) {
        stockfishEngine.stopPonder();
      }
      void makeBotMove(sessionId, botLevel, newRecord.uci);
    } else {
      stockfishEngine.stopPonder();
    }

    return true;
  };

  executePremoveRef.current = handleUserMove;

  // Auto-execute queued premove once the bot finishes moving; silently cancel if illegal
  useEffect(() => {
    if (isLocal || phase !== 'playing' || botThinking) return;
    if (!premoveRef.current) return;
    const g960 = chess960GameRef.current;
    const g = gameRef.current;
    if (g960 ? g960.isGameOver() || g960.turn() !== playerColor : g.isGameOver() || g.turn() !== playerColor) {
      return;
    }

    const queued = premoveRef.current;
    clearPremove();
    if (!premoveEnabledRef.current) return;

    try {
      if (g960) {
        const piece = g960.getPiece(queued.from);
        const isPromo =
          piece?.type === 'p' &&
          ((playerColor === 'w' && queued.to[1] === '8') ||
            (playerColor === 'b' && queued.to[1] === '1'));
        const promo = isPromo ? 'q' : undefined;
        if (!isChess960MoveLegal(g960.fen(), { from: queued.from, to: queued.to, promotion: promo })) {
          return;
        }
        executePremoveRef.current?.({
          from: queued.from,
          to: queued.to,
          promotion: promo,
        });
        return;
      }
      const check = new Chess(g.fen());
      const piece = check.get(queued.from as 'a1');
      const isPromo =
        piece?.type === 'p' &&
        ((playerColor === 'w' && queued.to[1] === '8') ||
          (playerColor === 'b' && queued.to[1] === '1'));
      const promo = isPromo ? 'q' : undefined;
      const legal = check.move({
        from: queued.from,
        to: queued.to,
        promotion: promo,
      });
      if (!legal) return;
      executePremoveRef.current?.({
        from: queued.from,
        to: queued.to,
        promotion: promo,
      });
    } catch {
      // Silently cancel illegal premove
    }
  }, [fen, botThinking, phase, isLocal, playerColor, clearPremove]);

  const handleUndo = () => {
    if (phase !== 'playing' || moves.length === 0) return;
    if (!isLocal && botThinking) return;

    clearPremove();
    clearFlipTimer();
    const g960 = chess960GameRef.current;
    const g = gameRef.current;

    if (isLocal) {
      const undone = g.undo();
      if (!undone) return;
      const hist = g.history({ verbose: true });
      setMoves((prev) => prev.slice(0, -1));
      setFen(g.fen());
      setLastMove(hist.length > 0 ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null);
      setViewedPly(hist.length > 0 ? hist.length : null);
      if (flipAfterMove) {
        setOrientation(g.turn());
      }
      setDrawConfirm(false);
      setResignConfirm(false);
      setDrawMessage('Ход отменён');
      return;
    }

    botMoveTokenRef.current += 1;
    setBotThinking(false);
    stockfishEngine.stopPonder();
    stockfishEngine.clearQueue();
    analysisEngine.cancelAll();

    if (g960) {
      if (g960.turn() === playerColor && moves.length >= 2) {
        g960.undo();
        g960.undo();
        setMoves((prev) => prev.slice(0, -2));
      } else if (g960.turn() !== playerColor && moves.length >= 1) {
        g960.undo();
        setMoves((prev) => prev.slice(0, -1));
      } else {
        return;
      }
      const hist960 = g960.historyVerbose();
      const last960 = hist960.at(-1);
      setFen(g960.fen());
      setLastMove(last960 ? { from: last960.from, to: last960.to } : null);
      setViewedPly(hist960.length > 0 ? hist960.length : null);
      lastLinesBeforeRef.current = [];
      setDrawMessage('Ход отменён');
      return;
    }

    // Undo bot move + player move so it's player's turn again
    if (g.turn() === playerColor && moves.length >= 2) {
      g.undo();
      g.undo();
      setMoves((prev) => prev.slice(0, -2));
    } else if (g.turn() !== playerColor && moves.length >= 1) {
      g.undo();
      setMoves((prev) => prev.slice(0, -1));
    } else {
      return;
    }

    const hist = g.history({ verbose: true });
    const newFen = g.fen();
    setFen(newFen);
    setLastMove(hist.length > 0 ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null);
    setViewedPly(hist.length > 0 ? hist.length : null);
    lastLinesBeforeRef.current = [];
    setDrawMessage('Ход отменён');
  };

  const handleOfferDraw = async () => {
    if (phase !== 'playing') return;
    if (isLocal) {
      setResignConfirm(false);
      if (!drawConfirm) {
        setDrawConfirm(true);
        setDrawMessage('');
        return;
      }
      endGame('1/2-1/2', 'Ничья по соглашению', moves, openingName);
      return;
    }
    if (botThinking) return;
    if (chess960GameRef.current) {
      if (moves.length < 8) {
        setDrawMessage('Рано предлагать ничью — сыграйте ещё несколько ходов.');
        return;
      }
      setDrawMessage('Бот отклонил ничью — продолжите партию.');
      return;
    }
    setDrawMessage('Бот оценивает предложение ничьей…');
    try {
      const res = await analysisEngine.analyzePosition(gameRef.current.fen(), {
        depth: 10,
        maxTimeMs: 500,
        multiPV: 1,
        useCacheMinDepth: 10,
      });
      const score = res?.score ?? { cp: 0, mate: null };
      const botProb = evalToMoverWinProb(score, playerColor === 'w' ? 'b' : 'w');
      if (botProb <= 53 && moves.length >= 8) {
        endGame('1/2-1/2', 'Бот принял предложение ничьей', moves, openingName);
      } else if (moves.length < 8) {
        setDrawMessage('Рано предлагать ничью — сыграйте ещё несколько ходов.');
      } else {
        setDrawMessage('Бот отклонил ничью — он считает свою позицию лучше.');
      }
    } catch {
      setDrawMessage('Бот отклонил ничью.');
    }
  };

  const handleResign = () => {
    if (phase !== 'playing') return;
    if (!resignConfirm) {
      setDrawConfirm(false);
      setResignConfirm(true);
      return;
    }
    if (isLocal) {
      const loser = gameRef.current.turn();
      const result = loser === 'w' ? '0-1' : '1-0';
      const reason = loser === 'w' ? 'Белые сдались' : 'Чёрные сдались';
      endGame(result, reason, moves, openingName);
      return;
    }
    const result = playerColor === 'w' ? '0-1' : '1-0';
    endGame(result, 'Вы сдались', moves, openingName);
  };

  const handleOpenReviewClick = useCallback(() => {
    onOpenReview({
      moves: isLocal ? [] : moves,
      pgn: gameRef.current.pgn(),
      playerColor: isLocal ? 'w' : playerColor,
      botLevel: isLocal ? 0 : botLevel,
      result: resultText,
      resultReason,
      openingName: isLocal
        ? openingName
          ? `Вдвоём · ${openingName}`
          : 'Партия вдвоём'
        : openingName,
    });
  }, [onOpenReview, isLocal, moves, playerColor, botLevel, resultText, resultReason, openingName]);

  const effectivePly = viewedPly === null ? moves.length : viewedPly;
  const activeViewedMove =
    effectivePly > 0 ? moves.find((m) => m.ply === effectivePly) ?? null : null;

  const displayedFen =
    effectivePly === 0 && moves.length > 0
      ? startFen
      : activeViewedMove
      ? activeViewedMove.fenAfter
      : fen;
  const liveLastHistory = chess960GameRef.current
    ? chess960GameRef.current.historyVerbose().at(-1)
    : gameRef.current.history({ verbose: true }).at(-1);
  const displayedLastMove =
    effectivePly === 0
      ? null
      : activeViewedMove
      ? { from: activeViewedMove.from, to: activeViewedMove.to }
      : liveLastHistory
      ? { from: liveLastHistory.from, to: liveLastHistory.to }
      : lastMove;

  const isViewingLatest = effectivePly === moves.length;

  const handleJumpToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(moves.length, ply));
      analysisEngine.stopActive();
      setViewedPly(clamped === moves.length ? null : clamped);
      setExplainError('');
    },
    [moves.length]
  );

  const handleExplainViewedMove = async () => {
    if (!activeViewedMove) return;
    setLoadingExplain(true);
    setExplainError('');
    try {
      const res = await callGemini({
        mode: 'move',
        fen: activeViewedMove.fenBefore,
        fenAfter: activeViewedMove.fenAfter,
        moveSan: activeViewedMove.san,
        moveUci: activeViewedMove.uci,
        turnColor: activeViewedMove.color,
        evalBefore: formatEval(activeViewedMove.evalBefore),
        evalAfter: formatEval(activeViewedMove.evalAfter),
        winProbBefore: activeViewedMove.winProbBefore,
        winProbAfter: activeViewedMove.winProbAfter,
        classification: MOVE_CLASSIFICATIONS[activeViewedMove.classification].label,
        bestMoveSan: activeViewedMove.bestMoveSan,
        bestLines: activeViewedMove.bestLinesBefore,
        openingName: activeViewedMove.openingName,
      });
      setMoves((prev) =>
        prev.map((m) => (m.ply === activeViewedMove.ply ? { ...m, explanation: res.text } : m))
      );
      if (res.notice) {
        setExplainError(
          res.notice === 'Объяснение без ИИ'
            ? res.notice
            : `${res.notice} Показан разбор Stockfish.`
        );
      }
    } finally {
      setLoadingExplain(false);
    }
  };

  const opponentColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const renderBlindfoldToggle = (idSuffix: string) => (
    <button
      id={`blindfold-mode-${idSuffix}`}
      type="button"
      role="switch"
      aria-checked={blindfoldMode}
      onClick={() => {
        chessSounds.uiClick();
        setBlindfoldMode((prev) => !prev);
      }}
      className="kn-subcard flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#312E2B] cursor-pointer"
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-[#FFFFFF] leading-snug">
        <EyeOff className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.85} />
        Слепая игра
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-150 ${
          blindfoldMode ? 'bg-[#81B64C]' : 'bg-[#3C3A37]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] rounded-full bg-[#FFFFFF] shadow transition-transform duration-150 ${
            blindfoldMode ? 'translate-x-[21px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );

  const renderFlipAfterMoveToggle = (idSuffix: string) => (
    <button
      id={`flip-after-move-${idSuffix}`}
      type="button"
      role="switch"
      aria-checked={flipAfterMove}
      onClick={() => {
        chessSounds.uiClick();
        setFlipAfterMove((prev) => !prev);
      }}
      className="kn-subcard flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#312E2B] cursor-pointer"
    >
      <span className="text-[13px] font-medium text-[#FFFFFF] leading-snug">
        Переворачивать доску после хода
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full transition-colors duration-150 ${
          flipAfterMove ? 'bg-[#81B64C]' : 'bg-[#3C3A37]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] rounded-full bg-[#FFFFFF] shadow transition-transform duration-150 ${
            flipAfterMove ? 'translate-x-[21px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );

  const editorFen = boardMapToFen(editorBoard, editorTurn, editorMeta);
  const editorValidation = validatePositionForBot(editorBoard, editorTurn, editorMeta);
  const displayedPositionError =
    positionStartError || (!editorValidation.ok ? editorValidation.error : null);

  const handleEditorBoardChange = (
    nextBoard: BoardMap,
    meta?: { turn?: SideColor; castling?: string; enPassant?: string; halfMove?: number; fullMove?: number }
  ) => {
    setEditorBoard(nextBoard);
    if (meta) {
      setEditorMeta({
        castling: meta.castling,
        enPassant: meta.enPassant,
        halfMove: meta.halfMove,
        fullMove: meta.fullMove,
      });
      if (meta.turn) {
        setEditorTurn(meta.turn);
      }
    } else {
      // Clear stale en passant square after manual piece edits
      setEditorMeta((prev) => ({
        ...prev,
        castling: undefined,
        enPassant: '-',
      }));
    }
    setPositionStartError('');
  };

  const handleEditorTurnChange = (nextTurn: SideColor) => {
    setEditorTurn(nextTurn);
    setEditorMeta((prev) => ({ ...prev, enPassant: '-' }));
    setPositionStartError('');
  };

  const renderOpponentSwitcher = (compact?: boolean) => (
    <div className="space-y-1.5">
      <div
        role="tablist"
        aria-label="Режим игры"
        className="grid grid-cols-2 gap-1 rounded-[8px] bg-[#262421] border border-[#3C3A37] p-1"
      >
        {([
          { id: 'bot', label: 'С ботом', icon: Bot },
          { id: 'local', label: 'Вдвоём', icon: Users },
          { id: 'position', label: 'С позиции', icon: LayoutGrid },
          { id: 'chess960', label: '960', icon: Dices },
        ] as const).map((opt) => {
          const Icon = opt.icon;
          const active = playOpponent === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                chessSounds.uiClick();
                setPlayOpponent(opt.id);
                setPositionStartError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-[6px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                compact ? 'h-[34px] px-1.5 text-[11.5px]' : 'h-[36px] px-2 text-[12px]'
              } ${
                active
                  ? 'bg-[#81B64C] text-[#FFFFFF]'
                  : 'text-[#BABABA] hover:text-[#FFFFFF]'
              }`}
              title={opt.id === 'chess960' ? 'Шахматы Фишера 960' : undefined}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
      {playOpponent === 'chess960' && (
        <div className="text-[11px] text-[#9A9690] px-0.5 truncate">
          Шахматы Фишера 960
        </div>
      )}
    </div>
  );

  const rerollChess960 = () => {
    chessSounds.uiClick();
    setFischerSetup(generateChess960Start());
  };

  const currentTurnColor: PieceColor = chess960GameRef.current
    ? chess960GameRef.current.turn()
    : gameRef.current.turn();
  const localTurnText = currentTurnColor === 'w' ? 'Ход белых' : 'Ход чёрных';
  const blindfoldActive = !isLocal && blindfoldMode && phase === 'playing';
  const blindfoldHidden = blindfoldActive && !peekActive;
  const lastBotMove = !isLocal
    ? [...moves].reverse().find((m) => m.color === opponentColor) ?? null
    : null;
  const lastBotMoveText = lastBotMove
    ? `${lastBotMove.moveNumber}${lastBotMove.color === 'b' ? '…' : '.'} ${lastBotMove.san}`
    : '—';

  const renderBlindfoldBar = (compact?: boolean) => (
    <div
      style={compact ? { width: `${boardSize}px` } : undefined}
      className={`rounded-[8px] bg-[#262421] border border-[#3C3A37] px-3 py-2 flex items-center justify-between gap-2 shrink-0 ${
        compact ? '' : 'w-full'
      }`}
    >
      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-[#9A9690] leading-tight">
          Последний ход бота
        </div>
        <div className="font-mono text-[14px] font-bold text-[#FFFFFF] leading-tight truncate mt-0.5">
          {lastBotMoveText}
        </div>
        {blindfoldNotice && (
          <div className="text-[11.5px] font-semibold text-[#E06C69] leading-tight mt-0.5">
            {blindfoldNotice}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={handlePeekStart}
        disabled={peekActive}
        className={`flex items-center justify-center gap-1.5 rounded-[7px] px-3 min-h-[36px] text-[12.5px] font-bold shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
          peekActive
            ? 'bg-[#81B64C]/20 border border-[#81B64C]/50 text-[#9AD15C]'
            : 'btn-chess-secondary text-[#FFFFFF]'
        }`}
      >
        <Eye className="w-3.5 h-3.5" strokeWidth={2} />
        {peekActive ? `${peekSecondsLeft || 1} с` : 'Подсмотреть'}
      </button>
    </div>
  );

  const activePremoveColor: PieceColor | null =
    !isLocal &&
    premoveEnabled &&
    phase === 'playing' &&
    isViewingLatest &&
    (botThinking || currentTurnColor !== playerColor)
      ? playerColor
      : null;

  const renderPlayerBar = (side: PieceColor) => {
    const isBot = !isLocal && side === opponentColor;
    const isTurn = phase === 'playing' && currentTurnColor === side;
    const clock = side === 'w' ? whiteTime : blackTime;
    const playerLabel = isLocal
      ? side === 'w'
        ? 'Белые'
        : 'Чёрные'
      : isBot
      ? selectedBot.name
      : displayName;

    return (
      <div className="py-1 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border overflow-hidden ${
                isTurn
                  ? 'bg-[#81B64C]/20 border-[#81B64C] text-[#81B64C]'
                  : 'bg-[#262421] border-[#3C3A37] text-[#BABABA]'
              }`}
            >
              {isBot ? (
                <BotAvatar bot={selectedBot} className="w-full h-full" />
              ) : isLocal ? (
                <PawnIcon color={side} />
              ) : (
                <User className="w-4 h-4" strokeWidth={1.75} />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#FFFFFF] leading-tight">
                <span className="truncate">{playerLabel}</span>
                {isBot && (
                  <span className="font-mono text-[11px] font-normal tabular-nums text-[#BABABA]">
                    ({selectedBot.rating})
                  </span>
                )}
                {isBot && botThinking && (
                  <span className="text-[11px] font-medium text-[#81B64C]">думает…</span>
                )}
                {isLocal && isTurn && (
                  <span className="text-[11px] font-semibold text-[#81B64C]">ходит</span>
                )}
              </div>
              <CapturedPieces fen={displayedFen} side={side} />
            </div>
          </div>

          {timeControl.initialSeconds > 0 && (
            <div
              className={`flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 font-mono text-[14px] font-bold tabular-nums shrink-0 transition-colors ${
                isTurn
                  ? 'bg-[#FFFFFF] text-[#262421]'
                  : 'bg-[#262421] border border-[#3C3A37] text-[#BABABA]'
              } ${clock < 20 && isTurn ? '!bg-[#CA3431] !text-white !border-[#CA3431]' : ''}`}
            >
              <Clock className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} />
              {formatClock(clock)}
            </div>
          )}
        </div>
        {isBot && (
          <div
            aria-hidden="true"
            className={`mt-1 h-[2px] w-full overflow-hidden rounded-full ${
              botThinking ? 'bg-[#3C3A37]' : 'bg-transparent'
            }`}
          >
            {botThinking && (
              <div className="h-full w-1/3 rounded-full bg-[#81B64C] animate-engine-bar" />
            )}
          </div>
        )}
      </div>
    );
  };

  const renderMobilePlayerBar = (side: PieceColor) => {
    const isBot = !isLocal && side === opponentColor;
    const isTurn = phase === 'playing' && currentTurnColor === side;
    const clock = side === 'w' ? whiteTime : blackTime;
    const playerLabel = isLocal
      ? side === 'w'
        ? 'Белые'
        : 'Чёрные'
      : isBot
      ? selectedBot.name
      : displayName;

    return (
      <div
        style={{ width: `${boardSize}px` }}
        className="relative flex h-[44px] shrink-0 items-center justify-between gap-2 px-0.5 overflow-hidden"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border overflow-hidden ${
              isTurn
                ? 'bg-[#81B64C]/20 border-[#81B64C] text-[#81B64C]'
                : 'bg-[#262421] border-[#3C3A37] text-[#BABABA]'
            }`}
          >
            {isBot ? (
              <BotAvatar bot={selectedBot} className="w-full h-full" />
            ) : isLocal ? (
              <PawnIcon color={side} />
            ) : (
              <User className="w-4 h-4" strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[#FFFFFF] leading-tight">
              <span className="truncate">{playerLabel}</span>
              {isBot && botThinking && (
                <span className="text-[12px] font-medium text-[#81B64C] shrink-0">думает…</span>
              )}
              {isLocal && isTurn && (
                <span className="text-[12px] font-semibold text-[#81B64C] shrink-0">ходит</span>
              )}
            </div>
            <div className="h-[16px] overflow-hidden flex items-center">
              <CapturedPieces fen={displayedFen} side={side} />
            </div>
          </div>
        </div>

        {timeControl.initialSeconds > 0 ? (
          <div
            className={`flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 font-mono text-[14px] font-bold tabular-nums shrink-0 transition-colors ${
              isTurn
                ? 'bg-[#FFFFFF] text-[#262421]'
                : 'bg-[#262421] border border-[#3C3A37] text-[#BABABA]'
            } ${clock < 20 && isTurn ? '!bg-[#CA3431] !text-white !border-[#CA3431]' : ''}`}
          >
            <Clock className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} />
            {formatClock(clock)}
          </div>
        ) : (
          <span className="font-mono text-[12px] text-[#BABABA] shrink-0">
            {isBot ? selectedBot.rating : ''}
          </span>
        )}

        {isBot && botThinking && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-full bg-[#3C3A37]"
          >
            <div className="h-full w-1/3 rounded-full bg-[#81B64C] animate-engine-bar" />
          </div>
        )}
      </div>
    );
  };

  if (isMobile) {
    const mobileStatusText = isLocal
      ? phase === 'ended'
        ? resultReason
        : localTurnText
      : evaluating
      ? 'Оценка хода…'
      : botThinking
      ? 'Соперник думает…'
      : phase === 'ended'
      ? resultReason
      : currentTurnColor === playerColor
      ? 'Ваш ход'
      : 'Ход бота';

    const colorLabel =
      colorChoice === 'w' ? 'Белые' : colorChoice === 'b' ? 'Чёрные' : 'Случайно';
    const setupClockLabel =
      timeControl.initialSeconds > 0 ? formatClock(timeControl.initialSeconds) : '∞';

    return (
      <div className="flex h-full w-full flex-col overflow-hidden">
        {phase === 'setup' ? (
          <>
          {playOpponent === 'bot' ? (
            <div className="flex h-full w-full flex-col overflow-hidden py-0.5">
              <BotSelector
                selectedBot={selectedBot}
                defeatedBotIds={defeatedBotIds}
                playOpponent={playOpponent}
                onChangePlayOpponent={(next) => {
                  setPlayOpponent(next);
                  setPositionStartError('');
                }}
                onSelectBot={handleSelectBot}
                timeControl={timeControl}
                timeControls={TIME_CONTROLS}
                onChangeTimeControl={setTimeControl}
                colorChoice={colorChoice}
                onChangeColorChoice={setColorChoice}
                blindfoldMode={blindfoldMode}
                onToggleBlindfold={() => setBlindfoldMode((prev) => !prev)}
                engineLoading={engineLoading}
                isMobile={true}
                onStartGame={startGame}
              />
            </div>
          ) : isPositionMode ? (
            <div
              ref={containerRef}
              className="flex h-full w-full flex-col items-center gap-2.5 overflow-y-auto pb-4 px-1"
            >
              <div className="w-full max-w-[380px] shrink-0">
                {renderOpponentSwitcher(true)}
              </div>

              <div className="shrink-0">
                <PositionEditorBoard
                  board={editorBoard}
                  orientation={editorOrientation}
                  selectedTool={editorTool}
                  onBoardChange={(next) => handleEditorBoardChange(next)}
                  size={Math.min(340, Math.max(250, boardSize))}
                />
              </div>

              <div className="w-full max-w-[380px] shrink-0 kn-subcard p-2.5 space-y-2.5">
                <PositionEditorControls
                  board={editorBoard}
                  turn={editorTurn}
                  orientation={editorOrientation}
                  selectedTool={editorTool}
                  fen={editorFen}
                  validationError={displayedPositionError}
                  onSelectTool={setEditorTool}
                  onBoardChange={handleEditorBoardChange}
                  onTurnChange={handleEditorTurnChange}
                  onOrientationChange={setEditorOrientation}
                  compact
                />

                {/* Time control horizontal chips */}
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {TIME_CONTROLS.map((tc) => {
                    const selected = timeControl.id === tc.id;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => {
                          chessSounds.uiClick();
                          setTimeControl(tc);
                        }}
                        className={`h-[34px] shrink-0 rounded-[8px] px-2.5 text-[12px] font-bold font-mono tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#81B64C] text-[#FFFFFF] border-b-2 border-[#45753C]'
                            : 'bg-[#262421] text-[#BABABA] border border-[#3C3A37]'
                        }`}
                      >
                        {tc.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={startGame}
                  className={`btn-chess-primary flex h-[48px] w-full items-center justify-center gap-2 rounded-[10px] border-b-[4px] border-[#45753C] text-[16px] font-bold transition-[transform,opacity] duration-150 active:scale-[0.97] cursor-pointer ${
                    !editorValidation.ok ? 'opacity-65' : ''
                  }`}
                >
                  {engineLoading ? (
                    <span
                      aria-label="Загрузка движка"
                      className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
                    />
                  ) : (
                    <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                  )}
                  Играть с позиции
                </button>

                <button
                  type="button"
                  onClick={() => {
                    chessSounds.uiClick();
                    setQuickSettingsOpen(true);
                  }}
                  className="flex h-[30px] w-full items-center justify-center gap-1.5 text-[12.5px] font-semibold text-[#BABABA] active:text-[#FFFFFF] cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" strokeWidth={1.8} />
                  <span>
                    Уровень {botLevel} · {colorLabel}
                    {blindfoldMode ? ' · Слепая' : ''}
                  </span>
                </button>
              </div>
            </div>
          ) : (
          <div
            ref={containerRef}
            className="flex h-full w-full flex-col items-center justify-between gap-1.5 overflow-hidden py-0.5"
          >
            {/* Opponent bar above live board */}
            <div
              style={{ width: `${boardSize}px` }}
              className="flex h-[44px] shrink-0 items-center justify-between gap-2 px-0.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#262421] border border-[#3C3A37] text-[#BABABA]">
                  {isLocal ? (
                    <PawnIcon color="b" />
                  ) : (
                    <Bot className="w-4 h-4" strokeWidth={1.8} />
                  )}
                </div>
                <div className="min-w-0 flex items-baseline gap-1.5">
                  <span className="text-[14px] font-bold text-[#FFFFFF] truncate">
                    {isLocal ? 'Чёрные' : `Stockfish · ${botLevel}`}
                  </span>
                  {!isLocal && (
                    <span className="font-mono text-[12px] text-[#BABABA] tabular-nums shrink-0">
                      {botLevel >= 20 ? 'макс.' : estimateBotElo(botLevel)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-[6px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1 font-mono text-[14px] font-bold text-[#BABABA] tabular-nums shrink-0">
                <Clock className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} />
                {setupClockLabel}
              </div>
            </div>

            {/* Live square board (touching & moving a White piece starts a clockless game) */}
            <InteractiveBoard
              boardId={isChess960Mode ? 'play-board-setup-960' : 'play-board-setup'}
              fen={isChess960Mode ? fischerSetup.fen : startFen}
              orientation="w"
              size={boardSize}
              lastMove={null}
              isChess960={isChess960Mode}
              canMoveColor={isChess960Mode ? 'none' : 'w'}
              onUserMove={isChess960Mode ? undefined : handleUserMove}
            />

            {/* Player bar below live board */}
            <div
              style={{ width: `${boardSize}px` }}
              className="flex h-[44px] shrink-0 items-center justify-between gap-2 px-0.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#81B64C]/20 border border-[#81B64C] text-[#81B64C]">
                  {isLocal ? (
                    <PawnIcon color="w" />
                  ) : (
                    <User className="w-4 h-4" strokeWidth={1.8} />
                  )}
                </div>
                <span className="text-[14px] font-bold text-[#FFFFFF]">
                  {isLocal ? 'Белые' : 'Вы'}
                </span>
              </div>
              <span className="text-[12px] font-semibold text-[#9B9892]">
                {isLocal ? 'На одном устройстве' : colorLabel}
              </span>
            </div>

            {/* Compact quick-select panel directly below board */}
            <div style={{ width: `${boardSize}px` }} className="shrink-0 space-y-2">
              {renderOpponentSwitcher(true)}
              {isChess960Mode && (
                <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#FFFFFF] truncate">
                      Позиция #{fischerSetup.positionNumber} ·{' '}
                      <span className="font-mono text-[#81B64C]">{fischerSetup.whiteBackRank}</span>
                    </div>
                    <div className="text-[10px] text-[#9A9690] truncate">
                      Рокировка: король на свою ладью
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={rerollChess960}
                    className="btn-chess-secondary shrink-0 inline-flex items-center gap-1 rounded-[6px] px-2.5 h-[30px] text-[11.5px] font-bold cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" strokeWidth={1.8} />
                    Перемешать
                  </button>
                </div>
              )}
              {/* Time control horizontal chips */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {TIME_CONTROLS.map((tc) => {
                  const selected = timeControl.id === tc.id;
                  return (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => {
                        chessSounds.uiClick();
                        setTimeControl(tc);
                      }}
                      className={`h-[36px] shrink-0 rounded-[8px] px-3 text-[13px] font-bold font-mono tabular-nums whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                        selected
                          ? 'bg-[#81B64C] text-[#FFFFFF] border-b-2 border-[#45753C]'
                          : 'bg-[#262421] text-[#BABABA] border border-[#3C3A37]'
                      }`}
                    >
                      {tc.label}
                    </button>
                  );
                })}
              </div>

              {/* Big tactile green "Играть" button (56px, non-blocking spinner while engine loads) */}
              <button
                type="button"
                onClick={startGame}
                className="btn-chess-primary flex h-[54px] w-full items-center justify-center gap-2 rounded-[10px] border-b-[4px] border-[#45753C] text-[18px] font-bold transition-[transform,opacity] duration-150 active:scale-[0.97] cursor-pointer"
              >
                {!isLocal && engineLoading ? (
                  <span
                    aria-label="Загрузка движка"
                    className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
                  />
                ) : (
                  <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                )}
                Играть
              </button>

              {/* Single link line opening 60% quick settings bottom sheet */}
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  setQuickSettingsOpen(true);
                }}
                className="flex h-[32px] w-full items-center justify-center gap-1.5 text-[13.5px] font-semibold text-[#BABABA] active:text-[#FFFFFF] transition-[color,transform] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Settings className="w-4 h-4" strokeWidth={1.8} />
                <span>
                  {isLocal
                    ? `Переворот: ${flipAfterMove ? 'вкл' : 'выкл'} · ${timeControl.label}`
                    : `Уровень ${botLevel} · ${colorLabel}${blindfoldMode ? ' · Слепая' : ''}`}
                </span>
              </button>
            </div>
          </div>
          )}

          {/* 60% height quick settings bottom sheet (swipe down to close) */}
          <MobileBottomSheet
              open={quickSettingsOpen}
              onOpenChange={setQuickSettingsOpen}
              hideCollapsedBar
              title="Параметры партии"
            >
              {isLocal ? (
                <div className="space-y-3">
                  {renderFlipAfterMoveToggle('mobile-setup')}
                </div>
              ) : (
                <>
                  {/* Block 1: Level slider */}
                  <div className="space-y-2 rounded-[10px] bg-[#312E2B] border border-[#3C3A37] p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="bot-level-sheet" className="text-[14px] font-bold text-[#FFFFFF]">
                        Уровень
                      </label>
                      <span className="font-mono text-[14px] font-bold tabular-nums text-[#81B64C]">
                        {botLevel} · {getMobileLevelTierLabel(botLevel)}
                        {botLevel < 20 ? ` (${estimateBotElo(botLevel)})` : ''}
                      </span>
                    </div>
                    <input
                      id="bot-level-sheet"
                      type="range"
                      min={1}
                      max={20}
                      value={botLevel}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setBotLevel(next);
                        onBotLevelChange(next);
                      }}
                      className="w-full accent-[#81B64C] cursor-pointer h-3 bg-[#262421] rounded-[4px]"
                    />
                    <div className="flex justify-between text-[11px] font-semibold text-[#9B9892]">
                      <span>Новичок</span>
                      <span>Средний</span>
                      <span>Сильный</span>
                      <span>Максимум</span>
                    </div>
                  </div>

                  {/* Block 2: Color choice with pawn icons */}
                  <div className="space-y-2">
                    <span className="block text-[14px] font-bold text-[#FFFFFF]">Цвет фигур</span>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { id: 'w', label: 'Белые', icon: <PawnIcon color="w" /> },
                        { id: 'random', label: 'Случайно', icon: <Shuffle className="w-5 h-5" strokeWidth={1.8} /> },
                        { id: 'b', label: 'Чёрные', icon: <PawnIcon color="b" /> },
                      ] as const).map((opt) => {
                        const active = colorChoice === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              chessSounds.uiClick();
                              setColorChoice(opt.id);
                            }}
                            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-[10px] text-[13px] font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                              active
                                ? 'bg-[#3C3A37] text-[#FFFFFF] ring-2 ring-inset ring-[#81B64C]'
                                : 'bg-[#312E2B] text-[#BABABA] border border-[#3C3A37]'
                            }`}
                          >
                            {opt.icon}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {renderBlindfoldToggle('mobile-setup')}
                </>
              )}

              {/* Block 3: Time control */}
              <div className="space-y-2">
                <span className="block text-[14px] font-bold text-[#FFFFFF]">Контроль времени</span>
                <div className="grid grid-cols-3 gap-2">
                  {TIME_CONTROLS.map((tc) => {
                    const active = timeControl.id === tc.id;
                    return (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => {
                          chessSounds.uiClick();
                          setTimeControl(tc);
                        }}
                        className={`min-h-[44px] rounded-[8px] px-2 text-[13px] font-bold font-mono tabular-nums transition-[background-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-[#81B64C] text-[#FFFFFF]'
                            : 'bg-[#312E2B] text-[#BABABA] border border-[#3C3A37]'
                        }`}
                      >
                        {tc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  savePlayPrefs({
                    botLevel,
                    colorChoice,
                    timeControlId: timeControl.id,
                    playOpponent,
                    flipAfterMove,
                    blindfoldMode,
                  });
                  if (!isLocal) {
                    onBotLevelChange(botLevel);
                  }
                  setQuickSettingsOpen(false);
                }}
                className="btn-chess-primary min-h-[48px] w-full rounded-[10px] border-b-[3px] border-[#45753C] text-[16px] font-bold transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                Готово
              </button>
            </MobileBottomSheet>
          </>
        ) : (
          <div ref={containerRef} className="relative flex h-full w-full flex-col items-center justify-between gap-1 overflow-hidden">
            {/* 1. Horizontal moves ribbon above board */}
            <MoveList
              variant="horizontal"
              moves={moves}
              activePly={effectivePly}
              onSelectPly={handleJumpToPly}
            />

            {/* 2. Opponent bar */}
            {renderMobilePlayerBar(topColor)}

            {/* Floating bot speech bubble right under opponent bar (never shrinks board) */}
            {!isLocal && botBubble && phase === 'playing' && (
              <button
                key={botBubble.key}
                type="button"
                onClick={() => setBotBubble(null)}
                style={{ maxWidth: `${Math.max(240, boardSize - 12)}px` }}
                className="pointer-events-auto absolute top-[72px] left-1/2 -translate-x-1/2 z-20 rounded-[10px] bg-[#F4F5E5] px-3 py-1.5 text-left text-[11.5px] font-semibold leading-snug text-[#1B241D] shadow-[0_6px_18px_rgba(0,0,0,0.45)] border border-[#81B64C]/50 animate-fade-slide cursor-pointer"
              >
                <span className="line-clamp-2">{botBubble.text}</span>
              </button>
            )}

            {/* 3. Fixed square board (zero resize when opening Analysis sheet) */}
            <InteractiveBoard
              boardId="play-board"
              fen={displayedFen}
              orientation={orientation}
              size={boardSize}
              lastMove={displayedLastMove}
              lastMoveClassification={isLocal ? null : activeViewedMove?.classification ?? null}
              classificationSquare={isLocal ? null : activeViewedMove?.to ?? null}
              classificationPending={isLocal ? false : Boolean(activeViewedMove?.isEvaluating)}
              isDrawPosition={phase === 'ended' && isViewingLatest && resultText === '1/2-1/2'}
              isChess960={isActiveChess960}
              canMoveColor={
                phase === 'playing' && isViewingLatest && (isLocal || !botThinking)
                  ? isLocal
                    ? currentTurnColor
                    : playerColor
                  : 'none'
              }
              premoveColor={activePremoveColor}
              premove={!isLocal && isViewingLatest ? premove : null}
              onPremoveChange={!isLocal ? handlePremoveChange : undefined}
              hidePieces={blindfoldHidden}
              onBlindfoldIllegalMove={handleBlindfoldIllegalMove}
              onUserMove={handleUserMove}
            />

            {/* Blindfold status & 3s peek button (bot mode only) */}
            {blindfoldActive && renderBlindfoldBar(true)}

            {/* 4. Player bar */}
            {renderMobilePlayerBar(bottomColor)}

            {/* 5. Single line with last move + eval / Analysis or Moves drawer trigger */}
            <div style={{ width: `${boardSize}px` }} className="shrink-0">
              <MobileBottomSheet
                open={mobileSheetOpen}
                onOpenChange={setMobileSheetOpen}
                title={openingName || (isLocal ? 'Партия вдвоём' : 'Анализ партии')}
                collapsedContent={
                  isLocal ? (
                    <>
                      {activeViewedMove && (
                        <span className="font-mono font-bold text-[#BABABA] shrink-0">
                          {activeViewedMove.moveNumber}
                          {activeViewedMove.color === 'b' ? '…' : '.'} {activeViewedMove.san}
                        </span>
                      )}
                      <span className="font-bold text-[#FFFFFF] truncate">
                        {phase === 'ended' ? resultText : localTurnText}
                      </span>
                      <span className="ml-auto text-[13px] font-bold text-[#81B64C] shrink-0">
                        Ходы
                      </span>
                    </>
                  ) : activeViewedMove ? (
                    <>
                      <ClassificationBadge classification={activeViewedMove.classification} size="xs" />
                      <span className="font-bold text-[#FFFFFF] truncate">
                        {activeViewedMove.moveNumber}
                        {activeViewedMove.color === 'b' ? '…' : '.'} {activeViewedMove.san}
                      </span>
                      <span className="font-mono text-[13px] text-[#BABABA] tabular-nums shrink-0">
                        {formatEval(activeViewedMove.evalAfter)}
                      </span>
                      <span className="ml-auto text-[13px] font-bold text-[#81B64C] shrink-0">
                        Анализ
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-bold text-[#FFFFFF] truncate">
                        {phase === 'ended' ? resultText : mobileStatusText}
                      </span>
                      <span className="ml-auto text-[13px] font-bold text-[#81B64C] shrink-0">
                        Анализ
                      </span>
                    </>
                  )
                }
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3C3A37]">
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-[#FFFFFF] truncate">
                      {openingName || (isLocal ? 'Партия вдвоём' : 'Партия со Stockfish')}
                    </div>
                    <div className="text-[13px] text-[#BABABA]">{mobileStatusText}</div>
                  </div>
                  {!isViewingLatest && (
                    <button
                      type="button"
                      onClick={() => setViewedPly(null)}
                      className="btn-chess-primary min-h-[40px] px-3 rounded-[8px] text-[13px] font-bold shrink-0 cursor-pointer"
                    >
                      В партию
                    </button>
                  )}
                </div>

                {phase === 'ended' && (
                  <div className="rounded-[8px] bg-[#312E2B] border border-[#81B64C]/70 p-3 text-center space-y-2.5">
                    <div className="font-mono text-xl font-bold text-[#FFFFFF] tabular-nums">
                      {resultText}
                    </div>
                    <p className="text-[14px] text-[#BABABA]">{resultReason}</p>
                    <div className={`grid ${isActiveChess960 ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                      {!isActiveChess960 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileSheetOpen(false);
                            handleOpenReviewClick();
                          }}
                          className="btn-chess-primary flex min-h-[48px] items-center justify-center gap-1.5 rounded-[8px] font-bold text-[14px] px-3 cursor-pointer"
                        >
                          <BarChart3 className="w-4 h-4" strokeWidth={1.75} />
                          Разбор
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          setPhase('setup');
                        }}
                        className="btn-chess-secondary flex min-h-[48px] items-center justify-center gap-1.5 rounded-[8px] font-bold text-[14px] px-3 cursor-pointer"
                      >
                        Новая партия
                      </button>
                    </div>
                  </div>
                )}

                {!isLocal && !isActiveChess960 && activeViewedMove && (
                  <ClassificationCard
                    moveSan={activeViewedMove.san}
                    classification={activeViewedMove.classification}
                    moverColor={activeViewedMove.color}
                    winProbBefore={activeViewedMove.winProbBefore}
                    winProbAfter={activeViewedMove.winProbAfter}
                    winProbLoss={activeViewedMove.winProbLoss}
                    bestMoveSan={activeViewedMove.bestMoveSan}
                    explanation={activeViewedMove.explanation}
                    loadingExplanation={loadingExplain}
                    explanationError={explainError}
                    onExplainClick={handleExplainViewedMove}
                  />
                )}

                {isLocal && phase === 'playing' && (
                  <div className="space-y-2">
                    {renderFlipAfterMoveToggle('mobile-play')}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetOpen(false);
                        handleUndo();
                      }}
                      disabled={moves.length === 0}
                      className="btn-chess-secondary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] text-[13.5px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4" strokeWidth={1.85} />
                      Отменить ход
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          setDrawConfirm(true);
                        }}
                        className="btn-chess-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] text-[13.5px] font-bold cursor-pointer"
                      >
                        <Handshake className="w-4 h-4" strokeWidth={1.85} />
                        Ничья
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          setResignConfirm(true);
                        }}
                        className="btn-chess-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] text-[13.5px] font-bold cursor-pointer"
                      >
                        <Flag className="w-4 h-4" strokeWidth={1.85} />
                        Сдаться
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleJumpToPly(effectivePly - 1)}
                    disabled={effectivePly <= 0}
                    className="btn-chess-secondary flex min-h-[42px] items-center justify-center gap-1 rounded-[8px] px-2 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                    Ход
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFlipTimer();
                      setOrientation((o) => (o === 'w' ? 'b' : 'w'));
                    }}
                    className="btn-chess-secondary flex min-h-[42px] items-center justify-center gap-1 rounded-[8px] px-2 text-[13px] font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" strokeWidth={1.8} />
                    Поворот
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpToPly(effectivePly + 1)}
                    disabled={effectivePly >= moves.length}
                    className="btn-chess-secondary flex min-h-[42px] items-center justify-center gap-1 rounded-[8px] px-2 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Ход
                    <ChevronRight className="w-4 h-4" strokeWidth={2} />
                  </button>
                </div>

                {drawMessage && (
                  <p className="text-[13px] text-[#FFFFFF] bg-[#312E2B] border border-[#3C3A37] rounded-[6px] px-3 py-2">
                    {drawMessage}
                  </p>
                )}

                <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col h-[184px] min-h-0 overflow-hidden">
                  <MoveList
                    moves={moves}
                    activePly={effectivePly}
                    onSelectPly={(p) => {
                      handleJumpToPly(p);
                      setMobileSheetOpen(false);
                    }}
                  />
                </div>
              </MobileBottomSheet>
            </div>

            {/* 6. Four large icon action buttons (>= 48px touch targets): Назад (отмена), Вперёд, Ничья, Сдаться */}
            <div style={{ width: `${boardSize}px` }} className="grid grid-cols-4 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (phase === 'playing' && isViewingLatest && moves.length > 0 && (isLocal || !botThinking)) {
                    handleUndo();
                  } else {
                    handleJumpToPly(effectivePly - 1);
                  }
                }}
                disabled={
                  phase === 'playing' && isViewingLatest
                    ? (!isLocal && botThinking) || moves.length === 0
                    : effectivePly <= 0
                }
                aria-label="Отменить ход"
                className="btn-chess-secondary flex h-[48px] items-center justify-center rounded-[8px] disabled:opacity-40 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                {phase === 'playing' && isViewingLatest ? (
                  <Undo2 className="w-6 h-6" strokeWidth={1.9} />
                ) : (
                  <ChevronLeft className="w-6 h-6" strokeWidth={2.2} />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleJumpToPly(effectivePly + 1)}
                disabled={effectivePly >= moves.length}
                aria-label="Вперёд"
                className="btn-chess-secondary flex h-[48px] items-center justify-center rounded-[8px] disabled:opacity-40 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isLocal) {
                    setResignConfirm(false);
                    setDrawConfirm(true);
                  } else {
                    void handleOfferDraw();
                  }
                }}
                disabled={phase !== 'playing' || (!isLocal && botThinking)}
                aria-label="Ничья"
                className="btn-chess-secondary flex h-[48px] items-center justify-center rounded-[8px] disabled:opacity-40 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Handshake className="w-6 h-6" strokeWidth={1.85} />
              </button>
              {phase === 'playing' ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawConfirm(false);
                    setResignConfirm(true);
                  }}
                  aria-label="Сдаться"
                  className="btn-chess-secondary flex h-[48px] items-center justify-center rounded-[8px] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Flag className="w-5 h-5" strokeWidth={1.9} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  aria-label="Новая партия"
                  className="btn-chess-primary flex h-[48px] items-center justify-center rounded-[8px] border-b-[3px] border-[#45753C] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" strokeWidth={1.9} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Fixed draw confirm dialog on mobile (local two-player mode) */}
        {isLocal && drawConfirm && phase === 'playing' && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            onClick={() => setDrawConfirm(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Согласиться на ничью?"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-4 text-center space-y-3 animate-fade-slide"
            >
              <h3 className="text-[16px] font-bold text-[#FFFFFF]">Согласиться на ничью?</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDrawConfirm(false)}
                  className="btn-chess-secondary min-h-[48px] rounded-[6px] text-[14px] font-bold cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawConfirm(false);
                    endGame('1/2-1/2', 'Ничья по соглашению', moves, openingName);
                  }}
                  className="btn-chess-primary min-h-[48px] rounded-[6px] text-[14px] font-bold cursor-pointer"
                >
                  Ничья
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fixed resign confirm dialog on mobile */}
        {resignConfirm && phase === 'playing' && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            onClick={() => setResignConfirm(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Сдаться?"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-4 text-center space-y-3 animate-fade-slide"
            >
              <h3 className="text-[16px] font-bold text-[#FFFFFF]">
                {isLocal
                  ? currentTurnColor === 'w'
                    ? 'Белые сдаются?'
                    : 'Чёрные сдаются?'
                  : 'Сдаться в этой партии?'}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setResignConfirm(false)}
                  className="btn-chess-secondary min-h-[48px] rounded-[6px] text-[14px] font-bold cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResignConfirm(false);
                    if (isLocal) {
                      const result = currentTurnColor === 'w' ? '0-1' : '1-0';
                      const reason = currentTurnColor === 'w' ? 'Белые сдались' : 'Чёрные сдались';
                      endGame(result, reason, moves, openingName);
                    } else {
                      const result = playerColor === 'w' ? '0-1' : '1-0';
                      endGame(result, 'Вы сдались', moves, openingName);
                    }
                  }}
                  className="min-h-[48px] rounded-[6px] bg-[#CA3431] border-b-[3px] border-[#8f2220] text-white text-[14px] font-bold cursor-pointer"
                >
                  Сдаться
                </button>
              </div>
            </div>
          </div>
        )}

        <GameOverModal
          open={gameOverModalOpen && phase === 'ended'}
          onClose={() => setGameOverModalOpen(false)}
          isLocal={isLocal}
          isChess960={isActiveChess960}
          hideReview={isActiveChess960}
          isCheckmate={gameOverIsCheckmate}
          result={resultText}
          resultReason={resultReason}
          playerColor={playerColor}
          playerDisplayName={displayName}
          botLevel={botLevel}
          botProfile={isLocal ? null : selectedBot}
          botEndQuote={isLocal ? undefined : botEndQuote}
          newlyUnlockedBot={isLocal ? null : newlyUnlockedBot}
          moves={moves}
          ratingEntry={
            lastSavedGameId
              ? ratingStats?.history.find((h) => h.gameId === lastSavedGameId) ?? null
              : null
          }
          currentRating={ratingStats?.rating ?? INITIAL_PLAYER_ELO}
          onReview={() => {
            setGameOverModalOpen(false);
            handleOpenReviewClick();
          }}
          onRematch={() => {
            setGameOverModalOpen(false);
            startGame();
          }}
          onNewBot={() => {
            setGameOverModalOpen(false);
            setPhase('setup');
          }}
        />
      </div>
    );
  }

  const isDesktopBotPicker = phase === 'setup' && playOpponent === 'bot';

  return (
    <div
      className={`grid grid-cols-1 gap-3 lg:gap-4 lg:h-full lg:grid-rows-[minmax(0,1fr)] lg:items-stretch lg:overflow-hidden items-start ${
        isDesktopBotPicker
          ? 'lg:grid-cols-[minmax(0,1fr)_480px]'
          : 'lg:grid-cols-[minmax(0,1fr)_360px]'
      }`}
    >
      {/* Left: Chessboard column */}
      <div ref={containerRef} className="flex flex-col items-center justify-center w-full lg:h-full min-h-0">
        {phase === 'setup' && isPositionMode ? (
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center justify-between w-full px-1 text-[12px] font-semibold text-[#BABABA]">
              <span>Редактор позиции</span>
              <span className="font-mono text-[11px]">
                {editorTurn === 'w' ? 'Ход белых' : 'Ход чёрных'}
              </span>
            </div>
            <PositionEditorBoard
              board={editorBoard}
              orientation={editorOrientation}
              selectedTool={editorTool}
              onBoardChange={(next) => handleEditorBoardChange(next)}
              size={boardSize}
            />
          </div>
        ) : (
          <div style={{ width: `${boardSize}px` }} className="max-w-full">
            {renderPlayerBar(topColor)}

            <InteractiveBoard
              boardId={phase === 'setup' && isChess960Mode ? 'play-board-setup-960' : 'play-board'}
              fen={phase === 'setup' && isChess960Mode ? fischerSetup.fen : displayedFen}
              orientation={phase === 'setup' && isChess960Mode ? 'w' : orientation}
              size={boardSize}
              lastMove={phase === 'setup' && isChess960Mode ? null : displayedLastMove}
              lastMoveClassification={
                isLocal || isActiveChess960 ? null : activeViewedMove?.classification ?? null
              }
              classificationSquare={
                isLocal || isActiveChess960 ? null : activeViewedMove?.to ?? null
              }
              classificationPending={
                isLocal || isActiveChess960 ? false : Boolean(activeViewedMove?.isEvaluating)
              }
              isDrawPosition={phase === 'ended' && isViewingLatest && resultText === '1/2-1/2'}
              isChess960={phase === 'setup' ? isChess960Mode : isActiveChess960}
              canMoveColor={
                phase === 'playing' && isViewingLatest && (isLocal || !botThinking)
                  ? isLocal
                    ? currentTurnColor
                    : playerColor
                  : 'none'
              }
              premoveColor={activePremoveColor}
              premove={!isLocal && isViewingLatest ? premove : null}
              onPremoveChange={!isLocal ? handlePremoveChange : undefined}
              hidePieces={blindfoldHidden}
              onBlindfoldIllegalMove={handleBlindfoldIllegalMove}
              onUserMove={handleUserMove}
            />

            {renderPlayerBar(bottomColor)}

            {phase !== 'setup' && (
              <div className="mt-1">
                <MoveNavBar
                  currentPly={effectivePly}
                  totalPlies={moves.length}
                  onJumpToPly={handleJumpToPly}
                  showReturnButton={!isViewingLatest}
                  onReturnToLive={() => setViewedPly(null)}
                  compact={true}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right panel */}
      {isDesktopBotPicker ? (
        <aside className="flex flex-col h-[calc(100dvh-140px)] min-h-[420px] lg:h-full lg:min-h-0 lg:max-h-full overflow-hidden">
          <BotSelector
            selectedBot={selectedBot}
            defeatedBotIds={defeatedBotIds}
            playOpponent={playOpponent}
            onChangePlayOpponent={(next) => {
              setPlayOpponent(next);
              setPositionStartError('');
            }}
            onSelectBot={handleSelectBot}
            timeControl={timeControl}
            timeControls={TIME_CONTROLS}
            onChangeTimeControl={setTimeControl}
            colorChoice={colorChoice}
            onChangeColorChoice={setColorChoice}
            blindfoldMode={blindfoldMode}
            onToggleBlindfold={() => setBlindfoldMode((prev) => !prev)}
            engineLoading={engineLoading}
            isMobile={false}
            onStartGame={startGame}
          />
        </aside>
      ) : (
      <aside className="kn-panel flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        <div
          className={`p-4 flex flex-col gap-3.5 flex-1 min-h-0 ${
            phase === 'setup' ? 'overflow-y-auto' : 'overflow-hidden'
          }`}
        >
          {phase === 'setup' ? (
            <>
              <div className="pb-3 border-b border-[#3C3A37] space-y-2.5 shrink-0">
                <div className="space-y-1">
                  <h2 className="text-[19px] font-bold tracking-tight text-[#FFFFFF] leading-tight">
                    Новая партия
                  </h2>
                  <p className="text-[12.5px] text-[#BABABA]">
                    {isLocal
                      ? 'Два игрока на одном устройстве без подсказок движка.'
                      : isPositionMode
                      ? 'Расставьте фигуры или вставьте FEN и сыграйте со Stockfish.'
                      : isChess960Mode
                      ? 'Случайная расстановка Фишера с полной поддержкой рокировки 960.'
                      : 'Игра со Stockfish — настройте уровень, цвет и время.'}
                  </p>
                </div>
                {renderOpponentSwitcher(false)}
              </div>

              {isChess960Mode && (
                <div className="kn-subcard p-3 space-y-2 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-[#FFFFFF]">
                        Позиция #{fischerSetup.positionNumber}
                      </div>
                      <div className="font-mono text-[12px] text-[#81B64C] tracking-wider">
                        {fischerSetup.whiteBackRank}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={rerollChess960}
                      className="btn-chess-secondary shrink-0 inline-flex items-center gap-1.5 rounded-[7px] px-3 h-[34px] text-[12px] font-bold cursor-pointer"
                    >
                      <Dices className="w-4 h-4" strokeWidth={1.85} />
                      Перемешать
                    </button>
                  </div>
                  <p className="text-[11px] text-[#9A9690] leading-snug">
                    Слоны на разноцветных полях, король между ладьями, у чёрных зеркально.
                    Для рокировки переведите короля на свою ладью.
                  </p>
                </div>
              )}

              {isPositionMode && (
                <div className="pb-3 border-b border-[#3C3A37] shrink-0">
                  <PositionEditorControls
                    board={editorBoard}
                    turn={editorTurn}
                    orientation={editorOrientation}
                    selectedTool={editorTool}
                    fen={editorFen}
                    validationError={displayedPositionError}
                    onSelectTool={setEditorTool}
                    onBoardChange={handleEditorBoardChange}
                    onTurnChange={handleEditorTurnChange}
                    onOrientationChange={setEditorOrientation}
                  />
                </div>
              )}

              {!isLocal ? (
                <>
                  {/* Skill level 1–20 */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="bot-level" className="text-[13px] font-semibold text-[#FFFFFF]">
                        Уровень соперника
                      </label>
                      <span className="font-mono text-[12px] font-bold tabular-nums text-[#81B64C]">
                        {botLevel}/20 · {botLevel < 20 ? estimateBotElo(botLevel) : 'макс.'}
                      </span>
                    </div>
                    <div className="kn-subcard px-3 py-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="flex items-center gap-2 font-semibold text-[#FFFFFF]">
                          <Bot className="w-4 h-4 text-[#81B64C]" strokeWidth={1.75} />
                          {getBotTitle(botLevel)}
                        </span>
                        <span className="font-mono text-[11px] text-[#9A9690] tabular-nums">
                          ур. {botLevel}
                        </span>
                      </div>
                      <input
                        id="bot-level"
                        type="range"
                        min={1}
                        max={20}
                        value={botLevel}
                        onChange={(e) => setBotLevel(Number(e.target.value))}
                        className="w-full accent-[#81B64C] cursor-pointer h-1.5 bg-[#262421] rounded-[3px]"
                      />
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#9A9690]">
                        <span>1 · 800</span>
                        <span>10 · 1800</span>
                        <span>20 · макс.</span>
                      </div>
                    </div>
                  </div>

                  {/* Color selector */}
                  <div className="space-y-2">
                    <span className="block text-[13px] font-semibold text-[#FFFFFF]">Цвет фигур</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: 'w', label: 'Белые', icon: <Circle className="w-3 h-3 fill-[#FFFFFF] text-[#FFFFFF]" strokeWidth={1.75} /> },
                        { id: 'random', label: 'Случайно', icon: <Shuffle className="w-3 h-3" strokeWidth={1.75} /> },
                        { id: 'b', label: 'Чёрные', icon: <Circle className="w-3 h-3 fill-[#262421] text-[#BABABA]" strokeWidth={1.75} /> },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setColorChoice(opt.id)}
                          className={`flex items-center justify-center gap-1.5 h-[40px] px-2 rounded-[8px] text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            colorChoice === opt.id
                              ? 'bg-[#363430] text-[#FFFFFF] ring-1 ring-inset ring-[#81B64C]'
                              : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                          }`}
                        >
                          {opt.icon}
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {renderBlindfoldToggle('desktop-setup')}
                </>
              ) : (
                <div className="space-y-2">
                  <span className="block text-[13px] font-semibold text-[#FFFFFF]">Доска</span>
                  {renderFlipAfterMoveToggle('desktop-setup')}
                </div>
              )}

              {/* Time control */}
              <div className="space-y-2">
                <span className="block text-[13px] font-semibold text-[#FFFFFF]">Контроль времени</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => setTimeControl(tc)}
                      className={`h-[40px] px-2 rounded-[8px] text-[12.5px] font-semibold font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                        timeControl.id === tc.id
                          ? 'bg-[#363430] text-[#FFFFFF] ring-1 ring-inset ring-[#81B64C]'
                          : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
              </div>

              {isPositionMode && !editorValidation.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/12 px-2.5 py-2 text-[11.5px] leading-snug text-rose-200 shrink-0"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                  <span>Запуск недоступен: {editorValidation.error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={startGame}
                className={`btn-chess-primary mt-auto shrink-0 flex items-center justify-center gap-2 w-full rounded-[8px] font-bold text-[17px] h-[52px] cursor-pointer ${
                  isPositionMode && !editorValidation.ok ? 'opacity-60' : ''
                }`}
              >
                <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                {isPositionMode
                  ? 'Играть с позиции'
                  : isChess960Mode
                  ? 'Играть в 960'
                  : 'Играть'}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3C3A37] shrink-0">
                <div className="min-w-0">
                  <h2 className="text-[14px] font-bold text-[#FFFFFF] truncate">
                    {openingName ||
                      (isLocal
                        ? 'Партия вдвоём'
                        : isActiveChess960
                        ? `Шахматы 960 #${fischerSetup.positionNumber}`
                        : `${selectedBot.name} (${selectedBot.rating})`)}
                  </h2>
                  <p className="text-[11.5px] text-[#BABABA] tabular-nums flex items-center gap-1.5 mt-0.5">
                    {phase === 'ended' ? (
                      resultReason
                    ) : isLocal ? (
                      <>
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2.5 w-2.5 rounded-full border shrink-0 ${
                            currentTurnColor === 'w'
                              ? 'bg-[#FFFFFF] border-[#BABABA]'
                              : 'bg-[#262421] border-[#BABABA]'
                          }`}
                        />
                        <span className="font-semibold text-[#FFFFFF]">{localTurnText}</span>
                      </>
                    ) : evaluating ? (
                      'Оценка хода…'
                    ) : botThinking ? (
                      'Соперник думает…'
                    ) : currentTurnColor === playerColor ? (
                      'Ваш ход'
                    ) : (
                      'Ход бота'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearFlipTimer();
                    setOrientation((o) => (o === 'w' ? 'b' : 'w'));
                  }}
                  className="btn-chess-secondary p-1.5 rounded-[5px] shrink-0 cursor-pointer"
                  title="Перевернуть доску"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              {!isLocal && botBubble && phase === 'playing' && (
                <div
                  key={botBubble.key}
                  className="flex items-start gap-2.5 rounded-[9px] bg-[#1A2D1F] border border-[#35543B] p-2 shrink-0 animate-fade-slide"
                >
                  <BotAvatar bot={selectedBot} className="w-9 h-9 rounded-[7px]" />
                  <div className="relative min-w-0 flex-1 rounded-[8px] bg-[#F4F5E5] px-2.5 py-1.5 text-[12px] font-medium leading-snug text-[#1B241D]">
                    <span
                      aria-hidden="true"
                      className="absolute -left-1.5 top-2.5 h-0 w-0 border-y-[4px] border-y-transparent border-r-[6px] border-r-[#F4F5E5]"
                    />
                    {botBubble.text}
                  </div>
                </div>
              )}

              {isActiveChess960 && phase === 'playing' && (
                <div className="rounded-[6px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1.5 text-[11px] text-[#BABABA] shrink-0">
                  Шахматы 960 · Рокировка: переведите короля на свою ладью.
                </div>
              )}

              {/* Blindfold status & 3s peek button (bot mode only) */}
              {blindfoldActive && renderBlindfoldBar(false)}

              {/* Game end banner */}
              {phase === 'ended' && (
                <div className="rounded-[6px] bg-[#312E2B] border border-[#81B64C]/70 p-2.5 text-center space-y-2 animate-fade-slide shrink-0">
                  <div className="font-mono text-xl font-bold text-[#FFFFFF] tabular-nums">
                    {resultText}
                  </div>
                  <p className="text-xs text-[#BABABA]">{resultReason}</p>
                  <div className={`grid grid-cols-1 ${isActiveChess960 ? '' : 'sm:grid-cols-2'} gap-1.5 pt-0.5`}>
                    {!isActiveChess960 && (
                      <button
                        type="button"
                        onClick={handleOpenReviewClick}
                        className="btn-chess-primary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2 px-3 whitespace-nowrap cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Разбор
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPhase('setup')}
                      className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2 px-3 whitespace-nowrap cursor-pointer"
                    >
                      Новая партия
                    </button>
                  </div>
                </div>
              )}

              {/* Classification card (bot mode only) */}
              {!isLocal && !isActiveChess960 && activeViewedMove && (
                <div className="shrink-0">
                  <ClassificationCard
                    moveSan={activeViewedMove.san}
                    classification={activeViewedMove.classification}
                    moverColor={activeViewedMove.color}
                    winProbBefore={activeViewedMove.winProbBefore}
                    winProbAfter={activeViewedMove.winProbAfter}
                    winProbLoss={activeViewedMove.winProbLoss}
                    bestMoveSan={activeViewedMove.bestMoveSan}
                    explanation={activeViewedMove.explanation}
                    loadingExplanation={loadingExplain}
                    explanationError={explainError}
                    onExplainClick={handleExplainViewedMove}
                  />
                </div>
              )}

              {/* Move list — internal scroll inside right panel */}
              <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col flex-1 min-h-0 overflow-hidden">
                <MoveList
                  moves={moves}
                  activePly={effectivePly}
                  onSelectPly={handleJumpToPly}
                />
              </div>

              {drawMessage && (
                <p className="text-xs text-[#FFFFFF] bg-[#312E2B] border border-[#3C3A37] rounded-[5px] px-2.5 py-1.5 shrink-0">
                  {drawMessage}
                </p>
              )}

              {/* Action controls */}
              {phase === 'playing' &&
                (isLocal ? (
                  <div className="space-y-2 pt-0.5 shrink-0">
                    {renderFlipAfterMoveToggle('desktop-play')}
                    {drawConfirm && (
                      <div className="rounded-[6px] bg-[#312E2B] border border-[#81B64C]/55 px-2.5 py-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#FFFFFF]">
                          Согласиться на ничью?
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDrawConfirm(false)}
                            className="btn-chess-secondary rounded-[5px] px-2.5 py-1 text-[11.5px] font-bold cursor-pointer"
                          >
                            Нет
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              endGame('1/2-1/2', 'Ничья по соглашению', moves, openingName)
                            }
                            className="btn-chess-primary rounded-[5px] px-2.5 py-1 text-[11.5px] font-bold cursor-pointer"
                          >
                            Да
                          </button>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={moves.length === 0}
                      className="btn-chess-secondary flex w-full items-center justify-center gap-1.5 rounded-[6px] py-2 px-3 text-xs font-bold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Отменить ход
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOfferDraw()}
                        className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        <Handshake className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Ничья
                      </button>
                      <button
                        type="button"
                        onClick={handleResign}
                        className={`flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          resignConfirm
                            ? 'bg-[#CA3431] hover:bg-[#d84340] border-b-[3px] border-[#8f2220] text-white'
                            : 'btn-chess-secondary'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {resignConfirm ? 'Точно?' : 'Сдаться'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 pt-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={botThinking || moves.length === 0}
                      className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Назад
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOfferDraw()}
                      disabled={botThinking}
                      className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      <Handshake className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Ничья
                    </button>
                    <button
                      type="button"
                      onClick={handleResign}
                      className={`flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        resignConfirm
                          ? 'bg-[#CA3431] hover:bg-[#d84340] border-b-[3px] border-[#8f2220] text-white'
                          : 'btn-chess-secondary'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {resignConfirm ? 'Точно?' : 'Сдаться'}
                    </button>
                  </div>
                ))}
            </>
          )}
        </div>
      </aside>
      )}

      <GameOverModal
        open={gameOverModalOpen && phase === 'ended'}
        onClose={() => setGameOverModalOpen(false)}
        isLocal={isLocal}
        isChess960={isActiveChess960}
        hideReview={isActiveChess960}
        isCheckmate={gameOverIsCheckmate}
        result={resultText}
        resultReason={resultReason}
        playerColor={playerColor}
        playerDisplayName={displayName}
        botLevel={botLevel}
        botProfile={isLocal ? null : selectedBot}
        botEndQuote={isLocal ? undefined : botEndQuote}
        newlyUnlockedBot={isLocal ? null : newlyUnlockedBot}
        moves={moves}
        ratingEntry={
          lastSavedGameId
            ? ratingStats?.history.find((h) => h.gameId === lastSavedGameId) ?? null
            : null
        }
        currentRating={ratingStats?.rating ?? INITIAL_PLAYER_ELO}
        onReview={() => {
          setGameOverModalOpen(false);
          handleOpenReviewClick();
        }}
        onRematch={() => {
          setGameOverModalOpen(false);
          startGame();
        }}
        onNewBot={() => {
          setGameOverModalOpen(false);
          setPhase('setup');
        }}
      />
    </div>
  );
};
