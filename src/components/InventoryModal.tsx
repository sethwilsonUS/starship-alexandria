'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import items from '../../public/content/inventory.json';
import { useGameStore } from '@/store/gameStore';
import { inventoryAnnouncement } from '@/game/audio/inventoryNarration';
import LineNarration from './LineNarration';
import { playUiCue } from '@/utils/speech';
import { useModalFocus } from './useModalFocus';
import styles from './InventoryModal.module.css';

function Satchel() {
  return (
    <svg className={styles.satchel} viewBox="0 0 64 64" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M22 15v-4q0-6 10-6t10 6v4M26 15v-3q0-3 6-3t6 3v3" />
      <rect x="6" y="15" width="52" height="41" rx="7" fill="#583934" />
      <path d="M6 22q0-7 7-7h38q7 0 7 7v9l-26 9-26-9Z" fill="#895439" />
      <path d="M11 27v-5q0-2 3-2h36q3 0 3 2v5M11 39v9q0 3 4 3h34q4 0 4-3v-9" strokeDasharray="3 4" />
      <path d="M25 33h14v10a7 7 0 0 1-14 0Z" fill="#132939" />
      <path d="m32 36 1.5 4 3.5 1.5-3.5 1.5-1.5 4-1.5-4-3.5-1.5 3.5-1.5Z" fill="#ffdf91" stroke="none" />
    </svg>
  );
}

function Item({ item }: { item: { name: string; effect: string } }) {
  return (
    <>
      <strong>{item.name}</strong>
      <span className={styles.effect}>{item.effect}</span>
    </>
  );
}

export default function InventoryModal() {
  const dialog = useRef<HTMLDivElement>(null);
  const open = useGameStore((s) => s.session.activeUtility === 'inventory');
  const inventory = useGameStore((s) => s.inventory);
  const automatic = useGameStore((s) => s.settings.narrationEnabled);
  const announcement = useMemo(() => inventoryAnnouncement(inventory), [inventory]);
  const closeUtility = useGameStore((s) => s.actions.closeUtility);
  const close = useCallback(() => {
    playUiCue('close');
    closeUtility();
  }, [closeUtility]);

  useModalFocus(open, dialog, close);
  useEffect(() => {
    if (open) playUiCue('select');
  }, [open]);

  if (!open) return null;

  const { pack, equipped, thimble } = inventory;
  const occupied = pack.filter(Boolean).length;
  const find = thimble === 'found' || thimble === 'identified' ? items.finds[thimble] : null;

  return (
    <div className="utility-modal">
      <div ref={dialog} className={`utility-modal__panel ${styles.panel}`}
        role="dialog" aria-modal="true" aria-labelledby="inventory-title" tabIndex={-1}>
        <header className={styles.header}>
          <Satchel />
          <h2 id="inventory-title">Inventory</h2>
          <div className={styles.playback}>
            <LineNarration {...announcement} automatic={automatic} />
          </div>
          <button className="archive-button" type="button" onClick={close}
            aria-label="Close inventory" aria-keyshortcuts="Escape">
            Close
          </button>
        </header>
        <div className={styles.contents} tabIndex={0} data-autofocus role="region"
          aria-label="Pack, equipment and story finds">
          <section aria-labelledby="inventory-pack" className={styles.pack}>
            <h3 id="inventory-pack">Pack</h3>
            <p>
              {occupied} of {pack.length} supply slots filled.{' '}
              {occupied ? 'Swap meals at the pantry.' : 'Pack a meal at the pantry.'}
            </p>
            <ol role="list">
              {pack.map((slot, index) => (
                <li key={index}>
                  <span className={styles.slot}>
                    Slot {index + 1}
                    {slot && <span>Quantity {slot.quantity}</span>}
                  </span>
                  {slot ? <Item item={items.supplies[slot.id]} /> : 'Empty'}
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="inventory-gear">
            <h3 id="inventory-gear">Equipment</h3>
            <p>{equipped.charm ? 'Change charms at the armory.' : 'Choose a charm at the armory.'}</p>
            <dl>
              <div><dt>Weapon</dt><dd>Empty</dd></div>
              <div><dt>Armor</dt><dd>Empty</dd></div>
              <div>
                <dt>Charm</dt>
                <dd>{equipped.charm ? <Item item={items.charms[equipped.charm]} /> : 'Empty'}</dd>
              </div>
            </dl>
          </section>
          <section aria-labelledby="inventory-finds">
            <h3 id="inventory-finds">Story finds</h3>
            {find ? <Item item={find} /> : <p>{items.lines.emptyFinds}</p>}
            <p>{items.lines.finds}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
