'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { speak, cancelSpeech, playUiCue } from '@/utils/speech';
import { EXPEDITION_THEMES } from '@/game/expeditions';
import { resolveExpeditionSeed } from '@/utils/expeditionSeed';
import { coord, routesFrom } from '@/game/player/routes';
import type { Position } from '@/types/game';
import { EventBridge } from '@/game/EventBridge';
import { TILE } from '@/data/tilesets';
import { useModalFocus } from './useModalFocus';
import '@/styles/chart.css';

function bearing(a: Position, b: Position) {
  const x = b.x - a.x,
    y = b.y - a.y;
  if (!x && !y) return 'Here';
  return ['East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest', 'North', 'Northeast'][
    (Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8
  ];
}

export default function MapOverlay() {
  const open = useGameStore((s) => s.session.gamePhase === 'viewing-map' && s.session.hasAreaMap);
  return open ? <Chart /> : null;
}

function Chart() {
  const {
    mapRooms: rooms,
    mapWalls: walls,
    currentZoneId,
    activeThemeId,
    activeExpeditionId,
    landmarks,
    exploredTiles,
    visitedRooms,
    vaultOpened,
  } = useGameStore((s) => s.session);
  const player = useGameStore((s) => s.player.position);
  const closeMap = useGameStore((s) => s.actions.closeMap);
  const close = useCallback(() => {
    cancelSpeech();
    playUiCue('close');
    closeMap();
  }, [closeMap]);
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(true, dialog, close);
  const [selection, select] = useState(0);
  const seed = resolveExpeditionSeed(activeExpeditionId, activeThemeId);
  const title = activeThemeId ? EXPEDITION_THEMES[activeThemeId].title : 'Expedition';
  const location = rooms.find((r) => r.id === currentZoneId)?.name ?? 'a passage';
  const explored = useMemo(() => new Set(exploredTiles), [exploredTiles]);
  const routes = useMemo(() => routesFrom(player, walls, landmarks), [player, walls, landmarks]);
  const points = landmarks.flatMap((i) => {
    const point = { x: i.gridX, y: i.gridY };
    if (i.type === 'map' || (i.type !== 'transporter' && !explored.has(coord(point)))) return [];
    const label = i.type === 'transporter' ? 'Transporter pad' : i.label || i.type;
    return [
      {
        name: label,
        point,
        path: routes.landmark(i),
        detail: {
          book: 'Fragment',
          npc: 'Survivor',
          transporter: 'Return to ship',
          vault: vaultOpened ? 'Opened' : 'Vault',
          journal: 'Manuscript',
        }[i.type],
      },
    ];
  });
  const stops = [
    ...points,
    ...rooms.map((r) => {
      const path = routes.room(r);
      return {
        name: r.name,
        point: path?.at(-1) ?? (path ? player : { x: r.centerX, y: r.centerY }),
        path,
        detail:
          r.id === currentZoneId
            ? 'Current room'
            : visitedRooms.includes(r.x1 + ',' + r.y1)
              ? 'Visited'
              : 'Unvisited',
      };
    }),
  ];
  const current = stops[selection] ?? stops[0];
  const floor = walls.flatMap((row, y) => row.flatMap((cell, x) => (cell === TILE.EMPTY ? [{ x, y }] : [])));
  const left = Math.min(...floor.map((p) => p.x)) - 2,
    top = Math.min(...floor.map((p) => p.y)) - 2;
  const width = Math.max(...floor.map((p) => p.x)) - left + 3,
    height = Math.max(...floor.map((p) => p.y)) - top + 3;
  const route = [player, ...(current?.path ?? [])].map((p) => p.x + ',' + p.y).join(' ');
  // Leave breathing room around discovered markers and the highlighted route.
  const avoid = [player, ...points.map((i) => i.point)];
  const labels = rooms.map((room) => {
    const center = { x: room.centerX, y: room.centerY };
    const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
    let best = center,
      cost = Infinity;
    for (const p of room.tiles) {
      const crowd = avoid.reduce((n, q) => n + Math.max(0, 2.6 - distance(p, q)), 0);
      const overlap = current?.path?.some((q) => distance(p, q) < 1.55);
      const weight = distance(p, center) + crowd * 12 + (overlap ? 3.5 : 0);
      if (weight < cost) {
        cost = weight;
        best = p;
      }
    }
    avoid.push(best);
    return best;
  });
  const walk = (index: number) => {
    const stop = stops[index];
    if (!stop?.path) return;
    close();
    EventBridge.emit('walk-to', { point: stop.path.at(-1) ?? player, label: stop.name });
  };
  useEffect(() => {
    playUiCue('page-turn-2');
    speak(
      'Map of ' +
        title +
        '. You are in ' +
        location +
        '. Arrows preview routes. Enter walks there. Escape closes the map.',
    );
    return () => cancelSpeech();
  }, [title, location]);
  const aim = (index: number) =>
    dialog.current?.querySelector<HTMLButtonElement>('[data-stop="' + index + '"]')?.focus();
  return (
    <div
      className="chart"
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="area-map-title"
      aria-describedby="area-map-summary"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const increment = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
        const step =
          e.target instanceof HTMLElement && e.target.dataset.stop ? selection + increment : selection;
        if (stops.length) aim((step + stops.length) % stops.length);
      }}
    >
      <div className="chart-sheet">
        <header>
          <div>
            <span className="chart-kicker" id="area-map-title">
              Area Map
            </span>
            <h2>{title}</h2>
          </div>
          <button className="chart-close" aria-label="Close area map" onClick={close} data-autofocus>
            Close <kbd aria-hidden="true">Esc</kbd>
          </button>
        </header>
        <div className="chart-columns">
          <div className="chart-survey" aria-hidden="true">
            <div className="chart-rose">
              N
              <svg viewBox="-20 -24 40 48">
                <path fill="#ffdf9e" d="M0-22 5-5 18 0 5 5 0 22-5 5-18 0-5-5Z" />
                <path fill="#a67635" d="M0-22 0 0 18 0 5 5 0 22 0 0-18 0-5-5Z" />
              </svg>
            </div>
            <svg className="chart-plan" viewBox={[left, top, width, height].join(' ')}>
              <defs>
                <pattern
                  id="hatch"
                  width=".6"
                  height=".6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width=".6" height=".6" fill="#3f5673" />
                  <path d="M0 0V.6" stroke="#647fa1" strokeWidth=".17" />
                </pattern>
                <path
                  id="outline"
                  d={floor.map((p) => 'M' + (p.x - 0.5) + ' ' + (p.y - 0.5) + 'h1v1h-1Z').join(' ')}
                />
              </defs>
              <use href="#outline" stroke="#030918" strokeWidth=".7" strokeLinejoin="round" />
              <use
                href="#outline"
                stroke="#b1c7da"
                strokeWidth=".2"
                strokeLinejoin="round"
                fill="url(#hatch)"
              />
              <use href="#outline" fill="url(#hatch)" />
              <path
                d={floor
                  .filter((p) => explored.has(coord(p)))
                  .map((p) => 'M' + (p.x - 0.5) + ' ' + (p.y - 0.5) + 'h1v1h-1Z')
                  .join(' ')}
                fill="#3e959a"
                stroke="#3e959a"
                strokeWidth=".06"
              />
              <polyline
                points={route}
                fill="none"
                stroke="#132036"
                strokeWidth=".72"
                strokeLinejoin="round"
              />
              <polyline
                points={route}
                fill="none"
                stroke="#ffda83"
                strokeWidth=".38"
                strokeDasharray=".55 .21"
                strokeLinejoin="round"
              />
              {labels.map((p, i) => (
                <g
                  key={i}
                  transform={'translate(' + p.x + ' ' + p.y + ')'}
                  onClick={() => aim(points.length + i)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle r="1.12" fill="#121f38" stroke="#e2d3af" strokeWidth=".1" />
                  <text y=".5" fontWeight="bold" textAnchor="middle" fill="#fff3ce" fontSize="1.55">
                    {i + 1}
                  </text>
                </g>
              ))}
              {points.map(({ point: p }, i) => (
                <path
                  key={i}
                  transform={'translate(' + p.x + ' ' + p.y + ')'}
                  d="M0-1 1 0 0 1-1 0Z"
                  fill="#ffdd89"
                  stroke="#1f142a"
                  strokeWidth=".18"
                  onClick={() => aim(i)}
                  style={{ cursor: 'pointer' }}
                />
              ))}
              {current && (
                <circle
                  cx={current.point.x}
                  cy={current.point.y}
                  r="1.6"
                  stroke="#ffdc84"
                  strokeWidth=".25"
                  fill="none"
                />
              )}
              <circle cx={player.x} cy={player.y} r=".95" fill="#70fff1" stroke="#050f22" strokeWidth=".32" />
              <circle cx={player.x} cy={player.y} r=".38" fill="#050f22" />
            </svg>
            <div className="chart-key">
              <span>◉ You</span>
              <span>◆ Landmarks</span>
              <span>▨ Unseen</span>
            </div>
          </div>
          <section className="chart-places" aria-label="Text map" tabIndex={0}>
            <p id="area-map-summary">
              You’re in <strong>{location}</strong>. Select a place to walk there. Use the arrow keys to
              preview routes and walking distance.
            </p>
            {activeThemeId === 'harbor' && (
              <p>Facing north from the landing, the ferry is tied up on the left. Water laps against the hull and falls back from the stone sea wall under the lighthouse on the right. Its beam passes above five school windows across the water. The last light goes down the steps and back.</p>
            )}
            {activeThemeId === 'cathedral' && (
              <p>The runner ends at a wet stone sill. Beyond it, washing hangs in an attic above a drowned street. Rain strikes a copper basin in B-flat.</p>
            )}
            <ol>
              {stops.map((s, i) => (
                <li key={s.name + i}>
                  <button
                    type="button"
                    data-stop={i}
                    aria-disabled={!s.path}
                    data-preview={s === current}
                    onFocus={() => {
                      select(i);
                      const steps = s.path
                        ? s.path.length + (s.path.length === 1 ? ' step away' : ' steps away')
                        : 'No route';
                      speak([s.name, s.detail, bearing(player, s.point), steps].join('. '));
                    }}
                    onClick={() => walk(i)}
                  >
                    <span aria-hidden="true">{i < points.length ? '◆' : i + 1 - points.length}</span>
                    <span>
                      <b>{s.name}</b>
                      <small>
                        {s.detail} · {bearing(player, s.point)}
                      </small>
                    </span>
                    <span>
                      {s.path
                        ? s.path.length + (s.path.length === 1 ? ' step away' : ' steps away')
                        : 'No route'}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <footer>
          <span>
            <kbd>Enter</kbd> Walk here &nbsp; <kbd>Esc</kbd> Stop walking
          </span>
          <span>
            Seed &nbsp;<code>{seed}</code>
          </span>
        </footer>
      </div>
    </div>
  );
}
