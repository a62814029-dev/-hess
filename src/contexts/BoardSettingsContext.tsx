import React, { createContext, useContext } from 'react';
import type { BoardThemeId } from '../types/chess';

export interface BoardThemeSpec {
  id: BoardThemeId;
  label: string;
  light: string;
  dark: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeSpec> = {
  knightly: {
    id: 'knightly',
    label: 'Knightly',
    light: '#EBECD0',
    dark: '#739552',
  },
  olive: {
    id: 'olive',
    label: 'Олива',
    light: '#EEEED2',
    dark: '#6F8F54',
  },
  walnut: {
    id: 'walnut',
    label: 'Орех',
    light: '#F0D9B5',
    dark: '#9E734B',
  },
  slate: {
    id: 'slate',
    label: 'Графит',
    light: '#DEE3E6',
    dark: '#6C7D8C',
  },
};

interface BoardSettingsContextValue {
  highlightLastMove: boolean;
  setHighlightLastMove: (enabled: boolean) => void;
  boardTheme: BoardThemeId;
  setBoardTheme: (theme: BoardThemeId) => void;
  showCoordinates: boolean;
  setShowCoordinates: (enabled: boolean) => void;
  playerDisplayName: string;
}

const BoardSettingsContext = createContext<BoardSettingsContextValue>({
  highlightLastMove: true,
  setHighlightLastMove: () => {},
  boardTheme: 'knightly',
  setBoardTheme: () => {},
  showCoordinates: true,
  setShowCoordinates: () => {},
  playerDisplayName: '',
});

export const BoardSettingsProvider: React.FC<{
  value: BoardSettingsContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <BoardSettingsContext.Provider value={value}>{children}</BoardSettingsContext.Provider>
);

export function useBoardSettings(): BoardSettingsContextValue {
  return useContext(BoardSettingsContext);
}
