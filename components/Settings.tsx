'use client';
import { useRef, useState } from 'react';
import { Check, Download, FileJson, KeyRound, Printer, Upload, MonitorSmartphone } from 'lucide-react';
import {
  backup,
  countdown,
  dateISO,
  FIRST,
  mergePages,
  pretty,
  type Book,
  type Theme,
  validDate,
  validate,
} from '../lib/book';
import { derive, protectBook, readBook } from '../lib/secure';
import { legacy, openLocal } from '../lib/storage';
import type { Session } from '../lib/session';
import { Modal } from './Pieces';
type Action = 'export' | 'plain' | 'import' | 'device' | 'legacy' | 'restore' | null;
export default function Settings({
  session: s,
  now,
  close,
  reset,
  print,
}: {
  session: Session;
  now: string;
  close: () => void;
  reset: () => void;
  print: () => void;
}) {
  const [action, change] = useState<Action>(null);
  const [message, set] = useState(''),
    [busy, working] = useState(false);
  const [candidate, prepare] = useState<Book | null>(null);
  const [password, pass] = useState(''),
    [confirm, repeat] = useState('');
  const source = useRef<HTMLInputElement>(null);
  const book = s.book;
  const event = countdown(book.anniversary || dateISO(FIRST), now);
  const [hasLegacy] = useState(() => {
    try {
      return !!localStorage.getItem(legacy);
    } catch {
      return false;
    }
  });
  function select(op: Action) {
    pass('');
    repeat('');
    set('');
    change(op);
  }
  async function run() {
    working(true);
    set('');
    try {
      if (action === 'export') {
        if (password.length < 10 || password !== confirm)
          return set('Enter at least 10 characters and match both passphrases.');
        const key = await derive(password);
        const box = await protectBook(key, book);
        await readBook(key, box);
        backup(JSON.stringify(box));
        select(null);
      } else if (action === 'plain') {
        backup(book);
        select(null);
      } else if (action === 'device') {
        const local = await openLocal(password, false);
        prepare(local.book);
        select('restore');
      } else {
        const file = source.current?.files?.[0];
        if (!file && action !== 'legacy') return set('Choose a backup first.');
        const raw = JSON.parse(
          action === 'legacy' ? localStorage.getItem(legacy) || '' : await file!.text(),
        );
        const value =
          raw?.format === 'deka:sealed:v1'
            ? await readBook(await derive(password, raw.salt), raw)
            : validate(raw);
        prepare(value);
        select('restore');
      }
    } catch {
      set(
        action === 'device'
          ? 'Couldn’t unlock a device diary. Protect it from the sign-in screen first.'
          : 'Invalid backup or passphrase. The diary is unchanged.',
      );
    } finally {
      working(false);
    }
  }
  function apply(merge: boolean) {
    if (!candidate) return;
    s.remoteVersion++;
    s.change(merge ? mergePages(s.book, candidate) : candidate);
    reset();
  }
  return (
    <Modal
      title={action === 'restore' ? 'Review backup' : action ? 'Backup & recovery' : 'Diary settings'}
      close={() => {
        if (!busy) action ? select(null) : close();
      }}
    >
      {action === null ? (
        <div className="preferences">
          <h3>Diary theme</h3>
          <div className="swatches">
            {(['rose', 'lagoon', 'violet'] as Theme[]).map((t) => (
              <button
                key={t}
                data-swatch={t}
                aria-pressed={(book.theme || 'rose') === t}
                onClick={() => s.change({ ...book, theme: t })}
              >
                <i>{(book.theme || 'rose') === t && <Check />}</i>
                {t}
              </button>
            ))}
          </div>
          <label className="field">
            Anniversary
            <input
              type="date"
              value={book.anniversary || dateISO(FIRST)}
              onChange={(e) => {
                const anniversary = e.target.value;
                if (validDate(anniversary.split('-').reverse().join('.')))
                  s.change({ ...book, anniversary });
              }}
            />
          </label>
          <small>
            {pretty(event.day.split('-').reverse().join('.'))} ·{' '}
            {event.days === 0 ? 'Today!' : event.days + ' days away'}. Our first day stays 25 June 2026.
          </small>
          <h3>Backup & recovery</h3>
          <p>
            {s.vault
              ? 'Shared entries and photos are encrypted before upload.'
              : 'This encrypted diary is saved in this browser only. Clearing site data removes it.'}
          </p>
          <button className="primary full" onClick={() => select('export')}>
            <Download />
            Encrypted backup
          </button>
          <button className="soft full" onClick={() => select('import')}>
            <Upload />
            Import backup
          </button>
          {s.vault && (
            <button className="soft full" onClick={() => select('device')}>
              <MonitorSmartphone />
              Bring in device pages
            </button>
          )}
          {hasLegacy && (
            <>
              <p className="alert">
                This browser still contains a different, unencrypted legacy copy. Review it before
                clearing old storage.
              </p>
              <button className="soft full" onClick={() => select('legacy')}>
                Review legacy pages
              </button>
            </>
          )}
          <div className="buttons">
            <button className="text-action" onClick={() => select('plain')}>
              <FileJson />
              Readable JSON
            </button>
            <button className="text-action" onClick={print}>
              <Printer />
              Print diary
            </button>
          </div>
        </div>
      ) : action === 'restore' && candidate ? (
        <>
          <p>
            Found {candidate.entries.length} entries and a dedication. Merge keeps the current settings
            and preserves different page versions. Replace overwrites the current book.
          </p>
          <button className="primary full" onClick={() => apply(true)}>
            Merge pages
          </button>
          <details>
            <summary>Replace the entire diary</summary>
            <p>Save a backup of this diary first. You cannot undo a replacement here.</p>
            <button className="danger" onClick={() => apply(false)}>
              Confirm replacement
            </button>
          </details>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          {action === 'plain' ? (
            <p>
              This includes all photos, drafts, history and sealed letters. Anyone with the file can read
              it.
            </p>
          ) : action === 'legacy' ? (
            <p>
              Check the older copy saved in this browser. This won’t change your diary until you confirm.
            </p>
          ) : (
            <>
              <p>
                {action === 'export'
                  ? 'Protect your backup with a separate passphrase. Keep it safe. It cannot be reset.'
                  : action === 'device'
                    ? 'Unlock this browser’s protected copy. You can review the import before merging it.'
                    : 'Choose an encrypted backup or an older readable JSON export. For readable JSON, leave the passphrase empty.'}
              </p>
              {action === 'import' && (
                <input
                  aria-label="Choose backup"
                  type="file"
                  accept=".json,application/json"
                  ref={source}
                />
              )}
              <label className="field">
                {action === 'device' ? 'Device passphrase' : 'Backup passphrase'}
                <input
                  type="password"
                  required={action !== 'import'}
                  autoComplete="off"
                  value={password}
                  onChange={(e) => pass(e.target.value)}
                />
              </label>
              {action === 'export' && (
                <label className="field">
                  Repeat passphrase
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => repeat(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          {message && (
            <p className="alert" role="alert">
              {message}
            </p>
          )}
          <button className="primary full" disabled={busy}>
            {action === 'plain' || action === 'export' ? (
              <>
                <Download />
                Export backup
              </>
            ) : (
              <>
                <KeyRound />
                Review pages
              </>
            )}
          </button>
        </form>
      )}
      {action && (
        <button className="soft full" disabled={busy} onClick={() => select(null)}>
          Back to settings
        </button>
      )}
    </Modal>
  );
}
