/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameProvider, useGame } from './context/GameContext';
import { TitleScreen } from './components/TitleScreen';
import { GameArena } from './components/GameArena';

function GameRouter() {
  const { gamePhase } = useGame();
  if (gamePhase === 'TITLE_MENU') {
    return <TitleScreen />;
  }
  return <GameArena />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameProvider>
        <GameRouter />
      </GameProvider>
    </ErrorBoundary>
  );
}
