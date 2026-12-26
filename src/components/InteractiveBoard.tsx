import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import type {
  Arrow,
  PieceDropHandlerArgs,
  PieceHandlerArgs,
  SquareHandlerArgs,
  SquareRenderer,
} from 'react-chessboard';
import type { MoveClassificationId, PieceColor } from '../types/chess';
import { CheckmateBadge, ClassificationBadge, DrawBadge } from './ClassificationUI';
import { BOARD_THEMES, useBoardSettings } from '../contexts/BoardSettingsContext';
import { analysisEngine } from '../engine/analysisEngine';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { createChess960BoardHelper } from '../utils/chess960';

const LAST_MOVE_YELLOW = 'rgba(255, 235, 59, 0.5)';
const SELECTED_YELLOW = 'rgba(255, 255, 50, 0.5)';
const PREMOVE_RED_FROM = 'rgba(235, 64, 52, 0.48)';
const PREMOVE_RED_TO = 'rgba(235, 64, 52, 0.62)';
const HINT_DARK = 'rgba(0, 0, 0, 0.14)';

export interface InteractiveBoardProps {
  fen: string;
  orientation: PieceColor;
  size?: number;
  lastMove?: { from: string; to: string } | null;
  lastMoveClassification?: MoveClassificationId | null;
  classificationSquare?: string | null;
  classificationPending?: boolean;
  highlightLastMove?: boolean;
  isDrawPosition?: boolean;
  arrows?: Arrow[];
  customSquareStyles?: Record<string, React.CSSProperties>;
  canMoveColor?: PieceColor | 'both' | 'none';
  onUserMove?: (move: { from: string; to: string; promotion?: string }) => boolean;
  premoveColor?: PieceColor | null;
  premove?: { from: string; to: string; promotion?: string } | null;
  onPremoveChange?: (move: { from: string; to: string; promotion?: string } | null) => void;
  hidePieces?: boolean;
  onBlindfoldIllegalMove?: (from: string, to: string) => void;
  isChess960?: boolean;
  boardId?: string;
}

function getPseudoPremoveTargets(game: Chess, from: string, color: PieceColor): Set<string> {
  const targets = new Set<string>();
  const piece = game.get(from as Square);
  if (!piece || piece.color !== color) return targets;

  const fileIdx = from.charCodeAt(0) - 97; // 0..7
  const rankIdx = Number(from[1]) - 1; // 0..7
  const addIfValid = (f: number, r: number) => {
    if (f < 0 || f > 7 || r < 0 || r > 7) return;
    if (f === fileIdx && r === rankIdx) return;
    targets.add(`${String.fromCharCode(97 + f)}${r + 1}`);
  };

  switch (piece.type) {
    case 'p': {
      const dir = color === 'w' ? 1 : -1;
      const startRank = color === 'w' ? 1 : 6;
      addIfValid(fileIdx, rankIdx + dir);
      if (rankIdx === startRank) {
        addIfValid(fileIdx, rankIdx + 2 * dir);
      }
      addIfValid(fileIdx - 1, rankIdx + dir);
      addIfValid(fileIdx + 1, rankIdx + dir);
      break;
    }
    case 'n': {
      const jumps = [
        [1, 2], [2, 1], [2, -1], [1, -2],
        [-1, -2], [-2, -1], [-2, 1], [-1, 2],
      ];
      for (const [df, dr] of jumps) addIfValid(fileIdx + df, rankIdx + dr);
      break;
    }
    case 'b':
    case 'r':
    case 'q': {
      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const df = Math.abs(f - fileIdx);
          const dr = Math.abs(r - rankIdx);
          const isDiag = df === dr && df > 0;
          const isLine = (df === 0) !== (dr === 0);
          if (
            (piece.type === 'b' && isDiag) ||
            (piece.type === 'r' && isLine) ||
            (piece.type === 'q' && (isDiag || isLine))
          ) {
            addIfValid(f, r);
          }
        }
      }
      break;
    }
    case 'k': {
      for (let df = -1; df <= 1; df++) {
        for (let dr = -1; dr <= 1; dr++) {
          addIfValid(fileIdx + df, rankIdx + dr);
        }
      }
      // Allow castling premoves from the king's home square
      if (color === 'w' && from === 'e1') {
        targets.add('g1');
        targets.add('c1');
      } else if (color === 'b' && from === 'e8') {
        targets.add('g8');
        targets.add('c8');
      }
      break;
    }
  }

  return targets;
}

const EMPTY_ARROWS: Arrow[] = [];
const EMPTY_STYLES: Record<string, React.CSSProperties> = {};

function PromoPieceIcon({ piece, color }: { piece: 'q' | 'r' | 'b' | 'n'; color: PieceColor }) {
  const fill = color === 'w' ? '#FFFFFF' : '#262421';
  const stroke = color === 'w' ? '#262421' : '#FFFFFF';
  return (
    <svg viewBox="0 0 45 45" className="w-8 h-8" aria-hidden="true">
      {piece === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M9 36h27v3H9zM11 33h23l3-15-8 7-6.5-13L16 25l-8-7z" />
          <circle cx="7" cy="15" r="2.2" />
          <circle cx="15" cy="11" r="2.2" />
          <circle cx="22.5" cy="9" r="2.2" />
          <circle cx="30" cy="11" r="2.2" />
          <circle cx="38" cy="15" r="2.2" />
        </g>
      )}
      {piece === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M9 39h27v-3H9v3zm3-6h21v-3H12v3zm1-18h19v15H13V15zm-2-5h4v3h5v-3h5v3h5v-3h4v6H11v-6z" />
        </g>
      )}
      {piece === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <circle cx="22.5" cy="9" r="2.6" />
          <path d="M22.5 12c-5 4-7.5 8.5-7.5 13 0 3.2 2.2 5.4 5 6h5c2.8-.6 5-2.8 5-6 0-4.5-2.5-9-7.5-13z" />
          <path d="M12 37c2.5-1.6 6.2-2.2 10.5-2.2s8 .6 10.5 2.2v2H12v-2z" />
        </g>
      )}
      {piece === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 39h22v-3c0-5-2-9-3-14 0-5-3-11-9-12l-2-3-2 4c-3 2-5 6-5 9l4 2 3-2-3 6c-3 3-3 7-3 10v3z" />
          <circle cx="19" cy="16" r="1.4" fill={stroke} stroke="none" />
        </g>
      )}
    </svg>
  );
}

function squareToGridPosition(sq: string, orientation: PieceColor): { leftPct: number; topPct: number } {
  const fileIdx = sq.charCodeAt(0) - 97; // a=0..h=7
  const rankIdx = Number(sq[1]) - 1; // 1=0..8=7
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? 7 - rankIdx : rankIdx;
  return {
    leftPct: col * 12.5,
    topPct: row * 12.5,
  };
}

const InteractiveBoardInner: React.FC<InteractiveBoardProps> = ({
  fen,
  orientation,
  size,
  lastMove = null,
  lastMoveClassification = null,
  classificationSquare = null,
  classificationPending = false,
  highlightLastMove: highlightLastMoveProp,
  isDrawPosition = false,
  arrows = EMPTY_ARROWS,
  customSquareStyles = EMPTY_STYLES,
  canMoveColor = 'both',
  onUserMove,
  premoveColor = null,
  premove = null,
  onPremoveChange,
  hidePieces = false,
  onBlindfoldIllegalMove,
  isChess960 = false,
  boardId = 'main-board',
}) => {
  const boardSettings = useBoardSettings();
  const { isMobile } = useIsMobileViewport();
  const boardWrapperRef = useRef<HTMLDivElement | null>(null);
  const [isTouchInput, setIsTouchInput] = useState(false);
  const shouldHighlightLastMove =
    !hidePieces &&
    (highlightLastMoveProp ?? boardSettings.highlightLastMove) &&
    Boolean(lastMove && lastMove.from && lastMove.to);

  useEffect(() => {
    analysisEngine.setLastMoveDebug(lastMove?.from ?? null, lastMove?.to ?? null);
  }, [lastMove?.from, lastMove?.to]);

  // Prevent browser scroll/pull-to-refresh while touching/dragging inside the board
  useEffect(() => {
    const el = boardWrapperRef.current;
    if (!el) return;
    const onTouchStart = () => setIsTouchInput(true);
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
    };
    const onMouseDown = () => setIsTouchInput(false);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('mousedown', onMouseDown, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [hoveredSquare, setHoveredSquare] = useState<string | null>(null);
  const [promotionPending, setPromotionPending] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  // Clear selection/hints whenever position changes or interaction is locked (e.g. reviewing past moves)
  useEffect(() => {
    setSelectedSquare(null);
    setHoveredSquare(null);
    setPromotionPending(null);
  }, [fen, canMoveColor]);

  const game = useMemo(() => {
    if (isChess960) return new Chess();
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen, isChess960]);

  const helper960 = useMemo(() => {
    if (!isChess960) return null;
    return createChess960BoardHelper(fen, isDrawPosition);
  }, [fen, isChess960, isDrawPosition]);

  const activeTurn: PieceColor = helper960 ? helper960.turn : game.turn();

  const getBoardPiece = useCallback(
    (sq: string): { color: PieceColor; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' } | null => {
      if (helper960) return helper960.getPiece(sq);
      try {
        const p = game.get(sq as Square);
        return p ? { color: p.color, type: p.type } : null;
      } catch {
        return null;
      }
    },
    [helper960, game]
  );

  const isColorAllowed = useCallback(
    (color: PieceColor) => {
      if (canMoveColor === 'none' || !onUserMove) return false;
      if (canMoveColor === 'both') return true;
      return color === canMoveColor;
    },
    [canMoveColor, onUserMove]
  );

  const canInteractNow = useMemo(() => {
    if (canMoveColor === 'none' || !onUserMove) return false;
    return isColorAllowed(activeTurn);
  }, [canMoveColor, onUserMove, isColorAllowed, activeTurn]);

  const isPremoveMode = useMemo(() => {
    if (!premoveColor || !onPremoveChange) return false;
    return !canInteractNow && activeTurn !== premoveColor;
  }, [premoveColor, onPremoveChange, canInteractNow, activeTurn]);

  // Compute legal destination squares strictly from chess.js (or chessops in Chess960)
  const legalTargets = useMemo(() => {
    if (!selectedSquare || !canInteractNow) return new Map<string, boolean>();
    if (helper960) {
      const piece = helper960.getPiece(selectedSquare);
      if (!piece || piece.color !== helper960.turn || !isColorAllowed(piece.color)) {
        return new Map<string, boolean>();
      }
      return helper960.getLegalTargetsFrom(selectedSquare);
    }
    const map = new Map<string, boolean>();
    try {
      const piece = game.get(selectedSquare as Square);
      if (!piece || piece.color !== game.turn() || !isColorAllowed(piece.color)) return map;
      const moves = game.moves({ square: selectedSquare as Square, verbose: true });
      for (const m of moves) {
        const isCapture = Boolean(m.captured) || m.flags.includes('e');
        map.set(m.to, isCapture);
      }
    } catch {
      // ignore invalid square lookup
    }
    return map;
  }, [helper960, game, selectedSquare, canInteractNow, isColorAllowed]);

  // Pseudo-legal destination squares for premove (ignores blockers so recaptures work)
  const premoveTargets = useMemo(() => {
    if (!selectedSquare || !isPremoveMode || !premoveColor) return new Set<string>();
    if (helper960) {
      return helper960.getPseudoPremoveTargets(selectedSquare, premoveColor);
    }
    return getPseudoPremoveTargets(game, selectedSquare, premoveColor);
  }, [helper960, game, selectedSquare, isPremoveMode, premoveColor]);

  const checkNeedsPromotion = useCallback(
    (from: string, to: string): boolean => {
      const piece = getBoardPiece(from);
      if (!piece || piece.type !== 'p') return false;
      return (piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1');
    },
    [getBoardPiece]
  );

  const tryMove = useCallback(
    (from: string, to: string, promotion?: string): boolean => {
      if (!onUserMove) return false;
      const piece = getBoardPiece(from);
      if (!piece || piece.color !== activeTurn || !isColorAllowed(piece.color)) return false;

      if (helper960) {
        if (!helper960.isMoveLegal(from, to, promotion ?? 'q')) return false;
      } else {
        const testGame = new Chess(fen);
        let legal = null;
        try {
          legal = testGame.move({ from, to, promotion: promotion ?? 'q' });
        } catch {
          return false;
        }
        if (!legal) return false;
      }

      if (!promotion && checkNeedsPromotion(from, to)) {
        setPromotionPending({ from, to, color: piece.color });
        setSelectedSquare(null);
        setHoveredSquare(null);
        return false;
      }

      const accepted = onUserMove({ from, to, promotion });
      setSelectedSquare(null);
      setHoveredSquare(null);
      return accepted;
    },
    [onUserMove, getBoardPiece, activeTurn, isColorAllowed, helper960, fen, checkNeedsPromotion]
  );

  const trySetPremove = useCallback(
    (from: string, to: string): boolean => {
      if (!isPremoveMode || !premoveColor || !onPremoveChange || from === to) return false;
      const piece = getBoardPiece(from);
      if (!piece || piece.color !== premoveColor) return false;
      const allowed = helper960
        ? helper960.getPseudoPremoveTargets(from, premoveColor)
        : getPseudoPremoveTargets(game, from, premoveColor);
      if (!allowed.has(to)) return false;
      const isPromo =
        piece.type === 'p' &&
        ((premoveColor === 'w' && to[1] === '8') || (premoveColor === 'b' && to[1] === '1'));
      onPremoveChange({ from, to, promotion: isPromo ? 'q' : undefined });
      setSelectedSquare(null);
      setHoveredSquare(null);
      return true;
    },
    [isPremoveMode, premoveColor, onPremoveChange, getBoardPiece, helper960, game]
  );

  const handlePieceDrag = useCallback(
    ({ square }: PieceHandlerArgs) => {
      if (!square) return;
      const piece = getBoardPiece(square);
      if (!piece) return;
      if (canInteractNow && piece.color === activeTurn && isColorAllowed(piece.color)) {
        setSelectedSquare(square);
      } else if (isPremoveMode && premoveColor && piece.color === premoveColor) {
        setSelectedSquare(square);
      }
    },
    [canInteractNow, isPremoveMode, premoveColor, getBoardPiece, activeTurn, isColorAllowed]
  );

  const handlePieceDragCancel = useCallback(() => {
    setHoveredSquare(null);
  }, []);

  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
      setHoveredSquare(null);
      if (!targetSquare || sourceSquare === targetSquare) {
        return false;
      }
      if (isPremoveMode) {
        trySetPremove(sourceSquare, targetSquare);
        setSelectedSquare(null);
        // Never move the piece visually before the bot has played
        return false;
      }
      const moved = tryMove(sourceSquare, targetSquare);
      if (!moved) {
        setSelectedSquare(null);
      }
      return moved;
    },
    [isPremoveMode, trySetPremove, tryMove]
  );

  const handleSquareClick = useCallback(
    ({ square }: SquareHandlerArgs) => {
      if (promotionPending) {
        setPromotionPending(null);
        return;
      }

      if (isPremoveMode && premoveColor && onPremoveChange) {
        // Clicking the same selected piece clears selection
        if (selectedSquare && selectedSquare === square) {
          setSelectedSquare(null);
          return;
        }
        // In blindfold mode, allow tapping any two squares for premove without leaking pieces
        if (hidePieces) {
          if (selectedSquare) {
            const setOk = trySetPremove(selectedSquare, square);
            if (!setOk) setSelectedSquare(square);
            return;
          }
          if (premove && premove.from === square) {
            onPremoveChange(null);
            setSelectedSquare(null);
            return;
          }
          setSelectedSquare(square);
          return;
        }
        // Clicking a valid premove target sets/replaces the premove
        if (selectedSquare && premoveTargets.has(square)) {
          trySetPremove(selectedSquare, square);
          return;
        }
        // Clicking the origin piece of the active premove cancels it
        if (premove && premove.from === square) {
          onPremoveChange(null);
          setSelectedSquare(null);
          return;
        }
        // Clicking another own piece selects it for a new premove
        const piece = getBoardPiece(square);
        if (piece && piece.color === premoveColor) {
          setSelectedSquare(square);
        } else {
          setSelectedSquare(null);
        }
        return;
      }

      if (!canInteractNow) {
        setSelectedSquare(null);
        return;
      }

      // Clicking the same selected square clears selection
      if (selectedSquare && selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      // Blindfold mode: moves are entered strictly by clicking/tapping two squares
      if (hidePieces) {
        if (!selectedSquare) {
          setSelectedSquare(square);
          return;
        }
        const from = selectedSquare;
        const fromPiece = getBoardPiece(from);
        if (fromPiece && fromPiece.color === activeTurn && isColorAllowed(fromPiece.color)) {
          let isLegalMove = false;
          if (helper960) {
            isLegalMove = helper960.isMoveLegal(from, square, 'q');
          } else {
            const testGame = new Chess(fen);
            try {
              isLegalMove = Boolean(testGame.move({ from, to: square, promotion: 'q' }));
            } catch {
              isLegalMove = false;
            }
          }
          if (isLegalMove) {
            tryMove(from, square);
            return;
          }
        }
        onBlindfoldIllegalMove?.(from, square);
        setSelectedSquare(null);
        return;
      }

      // Clicking a legal target moves there
      if (selectedSquare && legalTargets.has(square)) {
        tryMove(selectedSquare, square);
        return;
      }

      // Clicking another own piece switches selection; clicking anywhere else clears it
      const piece = getBoardPiece(square);
      if (piece && piece.color === activeTurn && isColorAllowed(piece.color)) {
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    },
    [
      promotionPending,
      isPremoveMode,
      premoveColor,
      onPremoveChange,
      hidePieces,
      onBlindfoldIllegalMove,
      fen,
      premoveTargets,
      trySetPremove,
      premove,
      canInteractNow,
      selectedSquare,
      legalTargets,
      tryMove,
      getBoardPiece,
      activeTurn,
      helper960,
      isColorAllowed,
    ]
  );

  const handleSquareRightClick = useCallback(() => {
    if (premove && onPremoveChange) {
      onPremoveChange(null);
      setSelectedSquare(null);
    }
  }, [premove, onPremoveChange]);

  const handleMouseOverSquare = useCallback(({ square }: SquareHandlerArgs) => {
    setHoveredSquare(square);
  }, []);

  const handleMouseOutSquare = useCallback(() => {
    setHoveredSquare(null);
  }, []);

  const gameOutcome = useMemo(() => {
    if (helper960) {
      return {
        isMate: helper960.isMate,
        isDraw: helper960.isDraw,
        matedKingSq: helper960.matedKingSq,
        inCheckKingSq: helper960.inCheckKingSq,
        whiteKingSq: helper960.whiteKingSq,
        blackKingSq: helper960.blackKingSq,
      };
    }
    const board = game.board();
    let whiteKingSq: string | null = null;
    let blackKingSq: string | null = null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k') {
          if (piece.color === 'w') whiteKingSq = piece.square;
          else blackKingSq = piece.square;
        }
      }
    }

    const isMate = game.isCheckmate();
    const isStaleOrDraw =
      !isMate &&
      (isDrawPosition ||
        game.isStalemate() ||
        game.isInsufficientMaterial() ||
        game.isDraw());

    const matedKingSq = isMate ? (game.turn() === 'w' ? whiteKingSq : blackKingSq) : null;
    const inCheckKingSq =
      !isMate && game.inCheck() ? (game.turn() === 'w' ? whiteKingSq : blackKingSq) : null;

    return { isMate, isDraw: isStaleOrDraw, matedKingSq, inCheckKingSq, whiteKingSq, blackKingSq };
  }, [helper960, game, isDrawPosition]);

  // Merge customSquareStyles via spread so nothing ever overwrites another layer
  const mergedSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    for (const [sq, css] of Object.entries(customSquareStyles)) {
      styles[sq] = { ...(styles[sq] ?? {}), ...css };
    }
    return styles;
  }, [customSquareStyles]);

  const badgeTargetSquare = classificationSquare || lastMove?.to || null;

  const squareRenderer: SquareRenderer = useMemo(() => {
    const Renderer: SquareRenderer = ({ square, children }) => {
      const isLastMoveFrom = shouldHighlightLastMove && lastMove?.from === square;
      const isLastMoveTo = shouldHighlightLastMove && lastMove?.to === square;
      const isPremoveFrom = Boolean(premove && premove.from === square);
      const isPremoveTo = Boolean(premove && premove.to === square);
      const isSelected = (canInteractNow || isPremoveMode) && selectedSquare === square;
      const isLegalTarget = !hidePieces && canInteractNow && legalTargets.has(square);
      const isPremoveTarget = !hidePieces && isPremoveMode && premoveTargets.has(square);
      const targetPieceForCastle =
        isChess960 && isLegalTarget && selectedSquare ? getBoardPiece(square) : null;
      const selectedPieceForCastle =
        isChess960 && isLegalTarget && selectedSquare ? getBoardPiece(selectedSquare) : null;
      const isCastleRookTarget = Boolean(
        selectedPieceForCastle?.type === 'k' &&
          targetPieceForCastle?.type === 'r' &&
          targetPieceForCastle.color === selectedPieceForCastle.color
      );
      const isLegalCapture =
        isLegalTarget && (legalTargets.get(square) === true || isCastleRookTarget);
      const isHoveredLegal = (isLegalTarget || isPremoveTarget) && hoveredSquare === square;
      const isInCheck = !hidePieces && !gameOutcome.isMate && gameOutcome.inCheckKingSq === square;
      const isMatedKing = !hidePieces && gameOutcome.isMate && gameOutcome.matedKingSq === square;
      const isDrawKing =
        !hidePieces &&
        gameOutcome.isDraw &&
        (gameOutcome.whiteKingSq === square || gameOutcome.blackKingSq === square);
      const isMateMoveSquare = !hidePieces && gameOutcome.isMate && lastMove?.to === square;
      const showPendingBadge =
        !hidePieces &&
        classificationPending &&
        badgeTargetSquare === square &&
        !isMatedKing &&
        !isDrawKing &&
        !isMateMoveSquare;
      const showMoveBadge =
        !hidePieces &&
        !showPendingBadge &&
        lastMoveClassification &&
        badgeTargetSquare === square &&
        !isMatedKing &&
        !isDrawKing &&
        !isMateMoveSquare;

      return (
        <div className="relative w-full h-full">
          {/* Last move origin square: dedicated instant overlay beneath pieces so redraws never clear it */}
          {isLastMoveFrom && lastMove && (
            <div
              key={`last-from-${lastMove.from}-${lastMove.to}`}
              className="pointer-events-none absolute inset-0 z-[1]"
              style={{ backgroundColor: LAST_MOVE_YELLOW }}
            />
          )}

          {/* Last move destination square: chess.com yellow overlay with smooth 150ms fade-in */}
          {isLastMoveTo && lastMove && (
            <div
              key={`last-to-${lastMove.from}-${lastMove.to}-${fen}`}
              className="animate-last-move-to pointer-events-none absolute inset-0 z-[1]"
              style={{ backgroundColor: LAST_MOVE_YELLOW }}
            />
          )}

          {/* Premove origin & destination red highlight */}
          {(isPremoveFrom || isPremoveTo) && (
            <div
              className="pointer-events-none absolute inset-0 z-[2]"
              style={{
                backgroundColor: isPremoveTo ? PREMOVE_RED_TO : PREMOVE_RED_FROM,
              }}
            />
          )}

          {/* Selected own piece highlight: rgba(255, 255, 50, 0.5) layered above last move */}
          {isSelected && (
            <div
              className="pointer-events-none absolute inset-0 z-[3]"
              style={{ backgroundColor: SELECTED_YELLOW }}
            />
          )}

          {/* Hover light border on a legal destination square */}
          {isHoveredLegal && (
            <div
              className="pointer-events-none absolute inset-0 z-[4]"
              style={{ boxShadow: 'inset 0 0 0 3px rgba(255, 255, 255, 0.65)' }}
            />
          )}

          {/* Red radial glow on king in check */}
          {isInCheck && (
            <div
              className="pointer-events-none absolute inset-0 z-[5]"
              style={{
                background:
                  'radial-gradient(circle, rgba(235, 64, 52, 0.88) 0%, rgba(202, 52, 49, 0.38) 60%, transparent 100%)',
              }}
            />
          )}

          {/* Bright red radial glow on checkmated king (2 pulses) */}
          {isMatedKing && (
            <div
              key={`mate-glow-${fen}-${square}`}
              className="animate-mate-pulse pointer-events-none absolute inset-0 z-[5]"
              style={{
                background:
                  'radial-gradient(circle, #FF4B4B 0%, rgba(255, 75, 75, 0.65) 42%, rgba(255, 75, 75, 0.15) 75%, transparent 100%)',
              }}
            />
          )}

          {/* Quiet legal / premove target dot: 30% diameter circle centered */}
          {((isLegalTarget && !isLegalCapture) ||
            (isPremoveTarget && !isPremoveFrom && !isPremoveTo)) && (
            <div className="pointer-events-none absolute inset-0 z-[15] flex items-center justify-center">
              <span
                className="block rounded-full"
                style={{
                  width: '30%',
                  height: '30%',
                  backgroundColor: HINT_DARK,
                }}
              />
            </div>
          )}

          {/* Capture (including en passant) legal move ring: ~10% edge ring */}
          {isLegalTarget && isLegalCapture && (
            <div
              className="pointer-events-none absolute inset-0 z-[15]"
              style={{
                background: `radial-gradient(circle, transparent 0%, transparent 60%, ${HINT_DARK} 62%, ${HINT_DARK} 72%, transparent 74%)`,
              }}
            />
          )}

          <div className={`relative z-10 w-full h-full ${hidePieces ? 'opacity-0' : ''}`}>
            {children}
          </div>

          {/* Checkmate # sticker */}
          {isMatedKing && (
            <div
              key={`mate-badge-${fen}-${square}`}
              className="animate-badge-pop pointer-events-none absolute top-[2px] right-[2px] z-20 flex h-[36%] w-[36%] min-h-[19px] min-w-[19px] max-h-[30px] max-w-[30px] items-center justify-center"
            >
              <CheckmateBadge size="board" />
            </div>
          )}

          {/* Draw = sticker on both kings (no red glow) */}
          {isDrawKing && (
            <div
              key={`draw-badge-${fen}-${square}`}
              className="animate-badge-pop pointer-events-none absolute top-[2px] right-[2px] z-20 flex h-[34%] w-[34%] min-h-[18px] min-w-[18px] max-h-[28px] max-w-[28px] items-center justify-center"
            >
              <DrawBadge size="board" />
            </div>
          )}

          {/* Neutral pending indicator while move classification is being computed */}
          {showPendingBadge && (
            <div
              key={`pending-${square}`}
              className="pointer-events-none absolute top-[2px] right-[2px] z-20 flex h-[34%] w-[34%] min-h-[18px] min-w-[18px] max-h-[28px] max-w-[28px] items-center justify-center"
              aria-label="Оценка хода…"
            >
              <svg
                viewBox="0 0 32 32"
                className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                aria-hidden="true"
              >
                <circle cx="16" cy="16" r="14.5" fill="#5A5855" />
                <circle
                  cx="16"
                  cy="16"
                  r="8"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.32"
                  strokeWidth="3"
                />
                <path
                  d="M16 8a8 8 0 0 1 8 8"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="origin-center animate-spin"
                />
              </svg>
            </div>
          )}

          {/* Normal move classification sticker */}
          {showMoveBadge && lastMoveClassification && (
            <div
              key={`${square}-${lastMoveClassification}`}
              className="animate-badge-pop pointer-events-none absolute top-[2px] right-[2px] z-20 flex h-[34%] w-[34%] min-h-[18px] min-w-[18px] max-h-[28px] max-w-[28px] items-center justify-center"
            >
              <ClassificationBadge classification={lastMoveClassification} size="board" />
            </div>
          )}
        </div>
      );
    };
    return Renderer;
  }, [
    shouldHighlightLastMove,
    lastMove,
    premove,
    canInteractNow,
    isPremoveMode,
    hidePieces,
    selectedSquare,
    legalTargets,
    premoveTargets,
    hoveredSquare,
    gameOutcome,
    fen,
    lastMoveClassification,
    classificationPending,
    badgeTargetSquare,
  ]);

  const handleChoosePromotion = (piece: 'q' | 'r' | 'b' | 'n') => {
    if (!promotionPending) return;
    const { from, to } = promotionPending;
    setPromotionPending(null);
    onUserMove?.({ from, to, promotion: piece });
  };

  const canDragPiece = useCallback(
    ({ piece }: { piece: { pieceType: string } }) => {
      if (hidePieces) return false;
      const pColor: PieceColor = piece.pieceType.startsWith('w') ? 'w' : 'b';
      if (canInteractNow && pColor === game.turn() && isColorAllowed(pColor)) return true;
      if (isPremoveMode && premoveColor && pColor === premoveColor) return true;
      return false;
    },
    [hidePieces, game, canInteractNow, isColorAllowed, isPremoveMode, premoveColor]
  );

  const activeTheme = BOARD_THEMES[boardSettings.boardTheme] ?? BOARD_THEMES.knightly;
  const chessboardOptions = useMemo(
    () => ({
      id: boardId,
      position: fen,
      boardOrientation: (orientation === 'w' ? 'white' : 'black') as 'white' | 'black',
      arrows,
      squareStyles: mergedSquareStyles,
      dropSquareStyle: { boxShadow: 'inset 0 0 0 3px rgba(255, 255, 255, 0.65)' },
      darkSquareStyle: { backgroundColor: activeTheme.dark },
      lightSquareStyle: { backgroundColor: activeTheme.light },
      darkSquareNotationStyle: {
        color: activeTheme.light,
        fontWeight: 700,
        fontSize: '11px',
        fontFamily: '"Noto Sans", "Roboto", sans-serif',
      },
      lightSquareNotationStyle: {
        color: activeTheme.dark,
        fontWeight: 700,
        fontSize: '11px',
        fontFamily: '"Noto Sans", "Roboto", sans-serif',
      },
      boardStyle: {
        borderRadius: '4px',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      } as React.CSSProperties,
      draggingPieceStyle: isTouchInput
        ? ({ transform: 'translateY(-38px) scale(1.18)' } as React.CSSProperties)
        : undefined,
      animationDurationInMs: 180,
      showAnimations: true,
      showNotation: boardSettings.showCoordinates !== false,
      allowDragging: !hidePieces && (canInteractNow || isPremoveMode),
      allowDrawingArrows: true,
      clearArrowsOnPositionChange: false,
      canDragPiece,
      onPieceDrag: handlePieceDrag,
      onPieceDragCancel: handlePieceDragCancel,
      onPieceDrop: handlePieceDrop,
      onSquareClick: handleSquareClick,
      onSquareRightClick: handleSquareRightClick,
      onMouseOverSquare: handleMouseOverSquare,
      onMouseOutSquare: handleMouseOutSquare,
      squareRenderer,
    }),
    [
      boardId,
      fen,
      orientation,
      arrows,
      mergedSquareStyles,
      isTouchInput,
      hidePieces,
      canInteractNow,
      isPremoveMode,
      canDragPiece,
      handlePieceDrag,
      handlePieceDragCancel,
      handlePieceDrop,
      handleSquareClick,
      handleSquareRightClick,
      handleMouseOverSquare,
      handleMouseOutSquare,
      squareRenderer,
      activeTheme.dark,
      activeTheme.light,
      boardSettings.showCoordinates,
    ]
  );

  // Compute promotion popup position anchored over target square (desktop)
  const promoPos = useMemo(() => {
    if (!promotionPending) return null;
    const { leftPct, topPct } = squareToGridPosition(promotionPending.to, orientation);
    const isNearTop = topPct < 50;
    return {
      left: `${Math.max(0, Math.min(87.5, leftPct))}%`,
      top: isNearTop ? `${topPct}%` : undefined,
      bottom: isNearTop ? undefined : `${100 - topPct - 12.5}%`,
    };
  }, [promotionPending, orientation]);

  return (
    <div
      ref={boardWrapperRef}
      onPointerDown={(e) => setIsTouchInput(e.pointerType === 'touch')}
      style={{
        ...(size ? { width: `${size}px`, height: `${size}px` } : {}),
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className={`relative select-none rounded-[4px] overflow-hidden shrink-0 ${
        size ? '' : 'w-full aspect-square'
      }`}
    >
      <Chessboard options={chessboardOptions} />

      {promotionPending && promoPos && (
        isMobile ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setPromotionPending(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Превращение пешки"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[280px] rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-3 space-y-2.5 animate-fade-slide"
            >
              <div className="text-center text-[14px] font-bold text-[#FFFFFF]">
                Выберите фигуру
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['q', 'r', 'b', 'n'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleChoosePromotion(p)}
                    title={p === 'q' ? 'Ферзь' : p === 'r' ? 'Ладья' : p === 'b' ? 'Слон' : 'Конь'}
                    className="flex min-h-[56px] w-full items-center justify-center rounded-[6px] bg-[#312E2B] border border-[#3C3A37] active:bg-[#3C3A37] cursor-pointer"
                  >
                    <PromoPieceIcon piece={p} color={promotionPending.color} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div
            className="absolute inset-0 z-30 bg-black/30"
            onClick={() => setPromotionPending(null)}
          >
            <div
              style={{
                left: promoPos.left,
                top: promoPos.top,
                bottom: promoPos.bottom,
                width: '12.5%',
              }}
              className="absolute flex flex-col rounded-[6px] bg-[#262421] border border-[#3C3A37] shadow-[0_10px_28px_rgba(0,0,0,0.6)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleChoosePromotion(p)}
                  title={p === 'q' ? 'Ферзь' : p === 'r' ? 'Ладья' : p === 'b' ? 'Слон' : 'Конь'}
                  className="flex aspect-square w-full items-center justify-center hover:bg-[#3C3A37] transition-colors cursor-pointer"
                >
                  <PromoPieceIcon piece={p} color={promotionPending.color} />
                </button>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
};

export const InteractiveBoard = React.memo(InteractiveBoardInner);
InteractiveBoard.displayName = 'InteractiveBoard';
