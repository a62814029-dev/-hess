import React, { createContext, useContext } from 'react';

interface BoardSettingsContextValue {
  highlightLastMove: boolean;
  setHighlightLastMove: (enabled: boolean) => void;
}

const BoardSettingsContext = createContext<BoardSettingsContextValue>({
  highlightLastMove: true,
  setHighlightLastMove: () => {},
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
