'use client';

import Image from 'next/image';
import { flushSync } from 'react-dom';
import { getGameloopCacheSync } from '@/utils/contentLoaderSync';
import { bookplate } from '@/game/lamplight/bookplates';
import { felixNote } from '@/game/lamplight/keeper';
import { cabinetFor } from '@/game/lamplight/keepsakes';
import { EXPEDITION_THEMES } from '@/game/expeditions/themes';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useGameStore } from '@/store/gameStore';
import { getBookCatalogSync } from '@/data/books';
import { getAllArtifacts } from '@/data/artifacts';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { describeShip, shipBayCount, shipBayFill, SHIP_BAY_SIZE, SHIP_CENTER } from '@/game/lamplight/ship';
import type { DialogueLine } from '@/types/store';
import type { BookFragment } from '@/types/books';
import { speak } from '@/utils/speech';
import { useDeckHints, useGuidedArrival } from './useDeckHints';
import { availableStop, shipStop } from '@/game/lamplight/shipStops';
import { useModalFocus } from './useModalFocus';
import Bench from './Bench';
import styles from './LibraryShelf.module.css';

const paths = {
  deck: 'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14M5 9q2-1 4 0m6 0q2-1 4 0',
  star: 'M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z',
  reset: 'M4 4v6h6M4 10a8 8 0 1 1 1 7',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  flight: 'M3 8Q5 5 12 5T21 8L12 20ZM3 8q10 5 18 0M12 11v9M12 1v4',
  gem: 'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z',
  close: 'M5 5l14 14M5 19 19 5',
  read: 'M5 12h14m-7-7 7 7-7 7',
  play: 'M6 4v16l13-8Z',
  stop: 'M5 5h14v14H5Z',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function resetGame() {
  if (!window.confirm('Start a new game? This will erase your current progress and replace any existing save in this browser. Your options will be kept.')) return;
  if (useGameStore.getState().actions.resetGame()) {
    window.location.reload();
  } else {
    window.alert('New Game failed. Your current game is still open and no save was erased.');
  }
}

/** Positions are in acquisition order, just like the physical shelf. */
function ShelfSelector({ count }: { count: number }) {
  const bays = shipBayCount(count);
  const [bay, setBay] = useState(bays - 1);
  if (bays === 1) return null;
  return (
    <select
      aria-label="Shelf on display"
      value={bay}
      onChange={(event) => {
        const index = Number(event.target.value);
        setBay(index);
        EventBridge.emit('ship-bay', { index });
      }}
    >
      {Array.from({ length: bays }, (_, index) => (
        <option key={index} value={index}>
          Shelf {index + 1} · {shipBayFill(count, index)}/{SHIP_BAY_SIZE}
        </option>
      ))}
    </select>
  );
}

type Station = EventBridgeEvents['deck-station']['station'];

function DeckHint({ station }: { station: Station }) {
  const find = useGameStore((s) => s.inventory.thimble);
  if (!station)
    return (
      <>
        <kbd>WASD</kbd> or arrows to walk
      </>
    );
  const { name, actions, prompt } = availableStop(station, find);
  return (
    <button
      type="button"
      aria-label={[name, actions.map((a) => a.label).join(' or '), 'Press E'].join('. ')}
      className={styles.useStation}
      aria-keyshortcuts="E"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        EventBridge.emit('input-action', { action: 'interact' });
      }}
    >
      <kbd aria-hidden="true">E</kbd> {prompt}
    </button>
  );
}

/** Manual activation keeps arrow navigation within the tab strip until Enter. */
function moveTab(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const index = tabs.findIndex((tab) => tab === event.target);
  if (index < 0) return;
  if (
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight' ||
    event.key === 'Home' ||
    event.key === 'End'
  ) {
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + (event.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
    tabs[next].focus();
  }
}

export default function LibraryShelf({ transporting }: { transporting: boolean }) {
  const count = useGameStore((s) => s.library.length);
  const phase = useGameStore((s) => s.session.gamePhase);
  const ready = useGameStore((s) => s.session.contentReady);
  const archive = useGameStore((s) => s.session.activeUtility === 'archive');
  const actions = useGameStore((s) => s.actions);
  const [{ station, deferHint, walking }, setStation] = useState<EventBridgeEvents['deck-station']>({ station: null });
  const [description, setDescription] = useState<string>();
  const [dismissed, setDismissed] = useState(false);
  const firstTrip = useGameStore((s) => !s.previousThemeId && s.exploration.visitedMaps.length === 0);
  const suggest = firstTrip && !dismissed && !count && !station && !walking && !transporting;
  useEffect(() => EventBridge.subscribe('deck-view', (event) => setDescription(event.description)), []);
  const stopWalk = useRef<HTMLButtonElement>(null);
  useEffect(() => EventBridge.subscribe('deck-station', (next) => {
    // A walk can end or be cancelled while the temporary button has focus.
    // Return control before React removes that button from the document.
    if (!next.walking && stopWalk.current && document.activeElement === stopWalk.current) {
      document.getElementById('game-controls')?.focus({ preventScroll: true });
    }
    setStation(next);
  }), []);
  // A picker or reader can cover the ship without changing the displayed shelf.
  const aboard = useGameStore((s) => s.player.currentMapId === 'ship' || s.player.currentMapId === 'default');
  useGuidedArrival();
  useDeckHints(station, !aboard || transporting || Boolean(deferHint));
  if (!aboard || !ready) return null;
  const total = getBookCatalogSync().reduce((sum, book) => sum + book.fragments.length, 0);
  const complete = total > 0 && count >= total;
  return (
    <section role="region" aria-label="Library Collection" className={styles.dock} hidden={phase !== 'ship'}>
      <div role="tablist" aria-label="Library deck" onKeyDown={moveTab} className={styles.tabs}>
        <button
          id="deck-tab"
          aria-describedby="deck-description"
          type="button"
          role="tab"
          aria-selected={!archive}
          aria-controls="deck-panel"
          onClick={() => document.getElementById('game-controls')?.focus()}
        >
          <Icon name="deck" /> Deck
        </button>
        <button
          type="button"
          role="tab"
          id="library-tab"
          aria-selected={archive}
          aria-controls="library-panel"
          tabIndex={-1}
          aria-haspopup="dialog"
          aria-keyshortcuts="L"
          onClick={actions.openArchive}
        >
          <Icon name="book" /> Library{' '}
          <span>
            {count}/{total}
          </span>
          <kbd aria-hidden="true">L</kbd>
        </button>
      </div>
      <div className={styles.crew} role="group" aria-label="Visit the crew">
        {([
          ['visitKit', 'Kit Finch', 'bookbinder', 'K'],
          ['visitFelix', 'Felix Moss', 'archive keeper', 'F'],
        ] as const).map(
          ([action, name, role, key]) => (
            <button
              key={action}
              type="button"
              aria-label={`Visit ${name}, ${role}`}
              aria-keyshortcuts={key}
              onClick={() => {
                document.getElementById('game-controls')?.focus({ preventScroll: true });
                EventBridge.emit('input-action', { action });
              }}
            >
              Visit {name} <kbd aria-hidden="true">{key}</kbd>
            </button>
          ),
        )}
      </div>
      <div role="tabpanel" id="deck-panel" aria-labelledby="deck-tab" className={styles.hint}>
        <span className="accessible-log" id="deck-description">
          {description ?? describeShip(count)} From the game controls press M for directions, I for inventory, K to visit Kit or F to visit Felix.
        </span>
        {complete && (
          <button
            type="button"
            onClick={() => EventBridge.emit('show-victory')}
            title="Read the ending again"
            aria-label="Mission Complete · Epilogue"
          >
            <span className={styles.mission}>Mission Complete ·</span> Epilogue
          </button>
        )}
        <span role="status" aria-atomic="true"
          data-prompt-side={station && shipStop(station).approach.x < SHIP_CENTER.x ? 'right' : 'left'}
          className={station || walking ? styles.station : complete ? styles.optional : undefined}>
          {walking ? (
            <button
              ref={stopWalk}
              type="button"
              aria-keyshortcuts="Escape"
              onClick={() => EventBridge.emit('cancel-walk')}
            >
              Stop walk <kbd aria-hidden="true">Esc</kbd>
            </button>
          ) : <DeckHint station={station} />}
        </span>
      </div>
      <ShelfSelector count={count} />
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.depart}
          aria-describedby={suggest ? 'first-trip-tip' : undefined}
          onClick={actions.openMissionPicker}
          aria-label={complete ? 'New expedition. Enter to revisit Earth.' : 'New expedition. Enter to choose a site on Earth.'}
        >
          <Icon name="flight" /> New expedition <kbd>Enter</kbd>
        </button>
        <button
          type="button"
          className={styles.reset}
          onClick={resetGame}
          aria-label="Start a new game from the beginning"
          title="Start a new game from the beginning"
        >
          <Icon name="reset" />
        </button>
      </div>
      {suggest && (
        <div className={styles.tip}>
          <span id="first-trip-tip">
            Choose <strong>New expedition</strong> and try East Branch Public Library. The pages are out in the open.
          </span>
          <button type="button" aria-label="Dismiss tip" onClick={() => {
            setDismissed(true);
            document.getElementById('game-controls')?.focus({ preventScroll: true });
          }}>Dismiss</button>
        </div>
      )}
    </section>
  );
}

type Section = 'library' | 'curiosities';
type Filter = 'all' | 'recovered' | 'missing';

// Search with ordinary keyboard spellings while keeping the printed title intact.
function searchKey(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function indexLibrary(library: BookFragment[]) {
  const recovered = new Map(library.map((fragment, index) => [fragment.id, { fragment, index }]));
  const works = getBookCatalogSync().map((book, order) => {
    const pages = book.fragments.map((page) => recovered.get(page.id)).filter((item) => item !== undefined);
    const latest = pages.reduce((last, page) => Math.max(last, page.index), -1);
    const search = searchKey([book.title, book.author, ...book.fragments.map((page) => page.label)].join(' '));
    return { book, order, count: pages.length, latest, search };
  });
  works.sort((a, b) => b.latest - a.latest);
  return { works, recovered, total: works.reduce((sum, entry) => sum + entry.book.fragments.length, 0) };
}

type Archive = ReturnType<typeof indexLibrary>;
type Work = Archive['works'][number];

/** Browsing stays quiet. Only the recording started by this button stops
 * when the selection changes or a book or conversation covers the archive. */
function ArchiveRecording({ voiceLineId, text, label }: { voiceLineId: string; text: string; label: string }) {
  const onDeck = useGameStore((s) => s.session.gamePhase === 'ship');
  const cancel = useRef<(() => void) | null>(null);
  const [state, setState] = useState<'idle' | 'playing' | 'error'>('idle');

  useEffect(() => {
    if (onDeck) return () => cancel.current?.();
  }, [onDeck]);

  function toggle() {
    if (cancel.current) return cancel.current();
    const finish = () => {
      cancel.current = null;
      setState('idle');
    };
    setState('playing');
    cancel.current = speak(text, {
      voiceLineId,
      manualPlayback: true,
      onEnd: finish,
      onCancel: finish,
      onError: () => {
        cancel.current = null;
        setState('error');
      },
    });
  }

  const playing = state === 'playing';
  return (
    <>
      <button type="button" onClick={toggle}>
        <Icon name={playing ? 'stop' : 'play'} />
        {playing ? 'Stop' : 'Play'} {label}
      </button>
      {state === 'error' && <span role="status">Audio unavailable. Try again.</span>}
    </>
  );
}

function CatalogPage({
  work,
  recovered,
  onRead,
  onAsk,
  lastRead,
}: {
  work: Work;
  recovered: Archive['recovered'];
  onRead: (page: BookFragment) => void;
  onAsk: (note: DialogueLine) => void;
  lastRead: string | null;
}) {
  const { book, count } = work;
  const note = count ? felixNote(book.id) : undefined;
  return (
    <article className={styles.page} aria-labelledby="archive-work-title" id="archive-work" tabIndex={0}>
      <div className={styles.frontispiece}>
        <span className={styles.volume} aria-hidden="true" data-color={work.order % 5} data-bound={count > 0}>
          <Image unoptimized alt="" width={320} height={400} src={bookplate(book.id)} />
        </span>
        <div className={styles.imprint}>
          <div className={styles.rule} aria-hidden="true">
            <Icon name="star" />
          </div>
          <h3 id="archive-work-title">{book.title}</h3>
          {!book.title.includes(book.author) && <p className={styles.author}>{book.author}</p>}
          <h4>
            {book.fragments.length === 1
              ? count
                ? '1 fragment recovered'
                : '1 fragment missing'
              : `${count} of ${book.fragments.length} fragments recovered`}
          </h4>
          <div className={styles.progress} aria-hidden="true">
            <span style={{ width: `${(100 * count) / Math.max(1, book.fragments.length)}%` }} />
          </div>
        </div>
      </div>
      <ul role="list">
        {book.fragments.map((page) => {
          const match = recovered.get(page.id);
          const locationId = recovered.size > SHIP_BAY_SIZE ? 'shelf-' + page.id : undefined;
          return (
            <li key={page.id}>
              {match ? (
                <button
                  type="button"
                  onClick={() => onRead(match.fragment)}
                  aria-label={'Read ' + page.label}
                  aria-describedby={locationId}
                  data-autofocus={lastRead === page.id || undefined}
                >
                  <Icon name="book" />
                  <span>
                    {page.label}
                    {locationId && (
                      <small id={locationId}>
                        Shelf {Math.floor(match.index / SHIP_BAY_SIZE) + 1} · Volume{' '}
                        {(match.index % SHIP_BAY_SIZE) + 1}
                      </small>
                    )}
                  </span>
                  <Icon name="read" />
                </button>
              ) : (
                <div className={styles.missing}>
                  <span>{page.label}</span>
                  <strong>Missing</strong>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {count > 0 ? (
        <aside>
          <h4>Archivist’s note</h4>
          <p>{book.archivistNote}</p>
          <ArchiveRecording
            voiceLineId={'story.archive.' + book.id}
            text={book.archivistNote}
            label="archivist’s note"
          />
          {note && (
            <button
              type="button"
              data-autofocus={lastRead === 'felix' || undefined}
              onClick={() => onAsk(note)}
            >
              <Image unoptimized alt="" width={42} height={42} src="/lamplight/cast/felix.png" />
              Ask Felix about this book
              <Icon name="read" />
            </button>
          )}
        </aside>
      ) : (
        <p className={styles.message}>Bring a fragment back from Earth to open this volume.</p>
      )}
    </article>
  );
}

function Catalog({ archive }: { archive: Archive }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string>();
  const [lastRead, setLastRead] = useState<string | null>(null);
  const openLibraryBook = useGameStore((s) => s.actions.openLibraryBook);
  const term = searchKey(query);
  const matches = archive.works.filter(
    ({ book, count, search }) =>
      search.includes(term) &&
      (filter === 'all' || (filter === 'missing' ? count < book.fragments.length : count > 0)),
  );
  const work = matches.find((item) => item.book.id === selected) ?? matches[0];

  function openWork(id: string) {
    // The keyed article is replaced on selection. Focus its new DOM node
    // during activation, before another action can open or close a fragment.
    flushSync(() => setSelected(id));
    document.getElementById('archive-work')?.focus();
  }

  function moveSelection(event: KeyboardEvent<HTMLDivElement>) {
    const current = matches.indexOf(work);
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? matches.length - 1
          : event.key === 'ArrowDown'
            ? Math.min(matches.length - 1, current + 1)
            : event.key === 'ArrowUp'
              ? Math.max(0, current - 1)
              : null;
    if (index === null) return;
    event.preventDefault();
    setSelected(matches[index].book.id);
    event.currentTarget.querySelectorAll('button')[index]?.focus();
  }

  return (
    <div id="books-panel" className={styles.catalog} role="tabpanel" aria-labelledby="books-tab">
      <div className={styles.index}>
        <div className={styles.controls}>
          <label className={styles.search}>
            <Icon name="search" />
            <input
              type="search"
              placeholder="Title, author or fragment"
              aria-label="Search by title, author or fragment"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className={styles.filters}>
            <select
              aria-label="Filter books"
              value={filter}
              onChange={(event) => setFilter(event.target.value as Filter)}
            >
              <option value="all">All titles</option>
              <option value="recovered">On the shelf</option>
              <option value="missing">Still missing pieces</option>
            </select>
            <span role="status">
              {matches.length} {matches.length === 1 ? 'work' : 'works'}
            </span>
          </div>
        </div>
        {work && (
          <div
            role="toolbar"
            aria-orientation="vertical"
            aria-label="Book collection"
            className={styles.works}
            key={filter + ':' + term}
            onKeyDown={moveSelection}
          >
            {matches.map(({ book, order, count }) => {
              const active = book.id === work.book.id;
              return (
                <button
                  type="button"
                  key={book.id}
                  tabIndex={active ? 0 : -1}
                  aria-pressed={active}
                  onClick={() => openWork(book.id)}
                  aria-controls="archive-work"
                >
                  <span
                    aria-hidden="true"
                    className={styles.binding}
                    data-color={order % 5}
                    data-bound={count > 0}
                  >
                    <Image unoptimized alt="" width={40} height={50} src={bookplate(book.id)} />
                  </span>
                  <span>
                    {book.title}
                    <small>{book.author}</small>
                  </span>
                  <b>
                    {count}/{book.fragments.length}
                  </b>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {work ? (
        <CatalogPage
          key={work.book.id}
          work={work}
          recovered={archive.recovered}
          lastRead={lastRead}
          onAsk={(note) => {
            setLastRead('felix');
            useGameStore.getState().actions.openDialogue([note]);
          }}
          onRead={(page) => {
            setLastRead(page.id);
            openLibraryBook(page);
          }}
        />
      ) : (
        <p className={styles.noResults}>No matching titles. Try another name or choose all titles.</p>
      )}
    </div>
  );
}

function ArchiveDialog({ visible }: { visible: boolean }) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useGameStore((s) => s.actions.closeUtility);
  const [view, setView] = useState<Section>('library');
  const library = useGameStore((s) => s.library);
  const artifacts = useGameStore((s) => s.exploration.collectedArtifacts);
  const archive = useMemo(() => indexLibrary(library), [library]);
  const all = getAllArtifacts();
  const treasures = all.filter((item) => artifacts.includes(item.id));
  const emptyHint = getGameloopCacheSync().archive.emptyCuriosities;
  const [examining, setExamining] = useState<string>();
  const selected = treasures.find((item) => item.id === examining);
  const back = useCallback(() => {
    setExamining(undefined);
    requestAnimationFrame(() => document.getElementById('examine-' + examining)?.focus());
  }, [examining]);
  useModalFocus(visible, dialog, selected ? back : close);

  // Zoom can switch the archive from two scrolling panes to one tall page.
  // Keep keyboard focus in view as its scroll container changes.
  useEffect(() => {
    if (!visible) return;
    const revealFocus = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && dialog.current?.contains(active)) {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    window.addEventListener('resize', revealFocus);
    return () => window.removeEventListener('resize', revealFocus);
  }, [visible]);

  return (
    <div className={styles.veil} hidden={!visible}>
      <div
        className={styles.dialog}
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-title"
        tabIndex={-1}
      >
        <header>
          <h2 id="archive-title">
            <Image unoptimized alt="" width={64} height={64} src="/lamplight/emblem.svg" />
            The Alexandria Archives
          </h2>
          <button type="button" aria-label="Close archives" onClick={close}>
            <Icon name="close" />
          </button>
        </header>
        <div className={styles.sections} role="tablist" aria-label="Archive sections" onKeyDown={moveTab}>
          <button
            type="button"
            role="tab"
            id="books-tab"
            aria-selected={view === 'library'}
            tabIndex={view === 'library' ? 0 : -1}
            aria-controls={view === 'library' ? 'books-panel' : undefined}
            onClick={() => { setExamining(undefined); setView('library'); }}
          >
            <Icon name="book" /> Library{' '}
            <span>
              {library.length}/{archive.total}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id="curiosities-tab"
            aria-selected={view === 'curiosities'}
            tabIndex={view === 'curiosities' ? 0 : -1}
            aria-controls={view === 'curiosities' ? 'curiosities-panel' : undefined}
            onClick={() => { setExamining(undefined); setView('curiosities'); }}
          >
            <Icon name="gem" /> Curiosities{' '}
            <span>
              {treasures.length}/{all.length}
            </span>
          </button>
        </div>
        {view === 'library' ? (
          <Catalog archive={archive} />
        ) : selected ? (
          <Bench item={selected} onBack={back} />
        ) : (
          <section
            id="curiosities-panel"
            role="tabpanel"
            aria-labelledby="curiosities-tab"
            className={styles.curiosities}
            tabIndex={0}
          >
            {treasures.length === 0 && (
              <div>
                <p>{emptyHint}</p>
                <ArchiveRecording voiceLineId="story.archive.empty" text={emptyHint} label="keepsake hint" />
              </div>
            )}
            {treasures.map((item) => {
              const site = cabinetFor(item.id);
              return (
                <article key={item.id}>
                  {site && (
                    <Image
                      unoptimized
                      alt=""
                      width={156}
                      height={156}
                      src={'/lamplight/keepsakes/' + item.id + '.svg'}
                    />
                  )}
                  <h3>{item.name}</h3>
                  {site && <strong>{EXPEDITION_THEMES[site].title}</strong>}
                  <p>{item.description}</p>
                  {site && (
                    <button type="button" id={'examine-' + item.id} className={styles.examine}
                      aria-label={'Examine ' + item.name} onClick={() => setExamining(item.id)}>
                      Examine <Icon name="read" />
                    </button>
                  )}
                  <ArchiveRecording
                    voiceLineId={'story.' + item.id}
                    text={item.name + '. ' + item.description}
                    label={'description of ' + item.name}
                  />
                </article>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}

/** Keep the current book, filters and scroll position while its reader has focus. */
export function ArchiveModal() {
  const archive = useGameStore((s) => s.session.activeUtility === 'archive');
  const onDeck = useGameStore((s) => s.session.gamePhase === 'ship');
  return (
    <div id="library-panel" role="tabpanel" aria-labelledby="library-tab" hidden={!archive || !onDeck}>
      {archive && <ArchiveDialog visible={onDeck} />}
    </div>
  );
}
