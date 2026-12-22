'use client';
import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Plus,
  BookOpen,
  CalendarDays,
  Check,
  Copy,
  Eye,
  Feather,
  Heart,
  History,
  ImagePlus,
  LockKeyhole,
  Music2,
  Trash2,
  X,
} from 'lucide-react';
import {
  dateISO,
  FIRST,
  moods,
  photosOf,
  pretty,
  snapshot,
  titleOf,
  validDate,
  weather,
  withPhotos,
  type Book,
  type Entry,
  type Revision,
} from '../lib/book';
import type { Session } from '../lib/session';
import { attachment } from '../lib/media';
import { Modal } from './Pieces';
import Letter from './Letter';
const Writer = dynamic(() => import('./Writer'), {
  ssr: false,
  loading: () => <p>Preparing your paper…</p>,
});
type Props = {
  session: Session;
  entry?: Entry;
  now: string;
  close: () => void;
  add: () => void;
  duplicate: () => void;
  remove: () => void;
  zoom: (pos: number) => void;
  reading: () => void;
  loading: boolean;
  busy: (b: boolean) => void;
  notify: (msg: string) => void;
};
export default function Desk({
  session: s,
  entry: e,
  now,
  close,
  add,
  duplicate,
  remove,
  zoom,
  reading,
  loading,
  busy,
  notify,
}: Props) {
  const b = s.book;
  const photos = photosOf(b, e);
  const [preview, setPreview] = useState(false),
    [history, versions] = useState(false),
    [editorId, restart] = useState(0);
  const [deleting, confirm] = useState<number | 'audio' | 'page' | null>(null);
  const [dating, setDating] = useState(!!e?.unlock);
  const firstEdit = useRef(true);
  const image = useRef<HTMLInputElement>(null),
    audio = useRef<HTMLInputElement>(null);
  const text = e ? e.text : b.dedication,
    rich = e ? e.rich : b.letter;
  const list = (e ? e.history : b.dedicationHistory) || [];
  function update(patch: Partial<Entry>, words = false, force = false) {
    const current = s.book;
    if (e) {
      const row = current.entries.find((x) => x.id === e.id);
      if (!row) return;
      const history = words ? snapshot(row, firstEdit.current || force) : row.history;
      s.change({
        ...current,
        entries: current.entries.map((x) => (x === row ? { ...x, ...patch, history } : x)),
      });
    } else {
      const history = words
        ? snapshot(
            { text: current.dedication, rich: current.letter, history: current.dedicationHistory },
            firstEdit.current || force,
          )
        : current.dedicationHistory;
      s.change({
        ...current,
        dedicationHistory: history,
        ...('text' in patch ? { dedication: patch.text!, letter: patch.rich } : {}),
        ...('image' in patch ? { dedicationPhoto: patch.image!, dedicationCaption: patch.caption } : {}),
      });
    }
    if (words) firstEdit.current = false;
  }
  function recover(r: Revision) {
    update({ text: r.text, title: r.title, rich: r.rich }, true, true);
    restart((n) => n + 1);
    versions(false);
    notify('Earlier text restored.');
  }
  async function attach(files: File[], kind: 'image' | 'audio') {
    if (loading || !files.length) return;
    busy(true);
    const version = s.remoteVersion;
    try {
      const values = [];
      for (const f of files) values.push(await attachment(f, kind));
      if (version !== s.remoteVersion) throw Error('The page changed. Select the files again.');
      if (kind === 'audio') update({ audio: values[0] });
      else {
        const existing = e
          ? photosOf(
              s.book,
              s.book.entries.find((x) => x.id === e.id),
            )
          : [];
        update(withPhotos([...existing, ...values.map((src) => ({ src, caption: '' }))]));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to attach that file.');
    } finally {
      busy(false);
    }
  }
  function erase() {
    if (deleting === 'page') {
      remove();
      return;
    }
    if (deleting === 'audio') update({ audio: '' });
    else update(withPhotos(photos.filter((_, idx) => idx !== deleting)));
    confirm(null);
  }
  function publish() {
    if (!e) return;
    if (!e.text.trim() && !photos.length && !e.audio)
      return notify('Add a photo, a recording or a few words first.');
    if (dating && !e.unlock) return notify('Choose an opening date for the letter.');
    update({ draft: false });
    void s.save();
    notify(
      e.unlock && e.unlock > now ? 'Letter sealed until its opening date.' : 'Added to the reader.',
    );
    close();
  }
  const dirtyDate = dating && !e?.unlock;
  return (
    <section className="desk-panel entrance">
      <div className="desk-tools">
        <button className="glass pill" disabled={loading} onClick={add}>
          <Plus />
          New page
        </button>
        <div className="tools">
          <button
            aria-label="Text history"
            title="Text history"
            className="glass circle"
            onClick={() => versions(true)}
          >
            <History />
          </button>
          <button className="glass pill" onClick={() => setPreview(!preview)}>
            {preview ? (
              <>
                <Feather />
                Edit
              </>
            ) : (
              <>
                <Eye />
                Preview
              </>
            )}
          </button>
          {e?.draft ? (
            <button className="primary" disabled={loading || dirtyDate} onClick={publish}>
              <Check />
              {e.unlock && e.unlock > now ? 'Seal letter' : 'Finish page'}
            </button>
          ) : (
            <button className="primary" aria-label="Read page" disabled={loading} onClick={reading}>
              <BookOpen />
              Read
            </button>
          )}
        </div>
      </div>
      <div className="desk-paper">
        <div className="writing">
          {e && !preview ? (
            <div className="date-row">
              <label>
                <CalendarDays />
                <input
                  aria-label="Memory date"
                  type="date"
                  value={dateISO(e.date)}
                  onChange={(event) => {
                    const date = event.target.value.split('-').reverse().join('.');
                    if (validDate(date)) update({ date });
                  }}
                />
              </label>
              <button
                className="circle"
                title="Change mood"
                aria-label="Change mood"
                onClick={() => update({ mood: moods[(moods.indexOf(e.mood) + 1) % moods.length] })}
              >
                {e.mood}
              </button>
              <button
                className="circle"
                title="Change weather"
                aria-label="Change weather"
                onClick={() =>
                  update({ weather: weather[(weather.indexOf(e.weather) + 1) % weather.length] })
                }
              >
                {e.weather}
              </button>
              <button
                className="circle"
                title="Favourite"
                aria-label="Favourite"
                aria-pressed={!!e.favourite}
                onClick={() => update({ favourite: !e.favourite })}
              >
                <Heart fill={e.favourite ? 'currentColor' : 'none'} />
              </button>
            </div>
          ) : (
            <div className="eyebrow">{e ? pretty(e.date) : 'The first letter · ' + pretty(FIRST)}</div>
          )}
          {e && !preview ? (
            <input
              className="title-input"
              placeholder={titleOf({ ...e, title: '' })}
              aria-label="Page title"
              maxLength={140}
              value={e.title || ''}
              onChange={(ev) => update({ title: ev.target.value }, true)}
            />
          ) : (
            <h1>{titleOf(e)}</h1>
          )}
          {preview ? (
            <Letter text={text} rich={rich} />
          ) : (
            <Writer
              key={editorId}
              letter={!e}
              text={text}
              rich={rich}
              onChange={(value, fmt) => update({ text: value, rich: fmt }, true)}
            />
          )}
          <div className="word-count">
            {text.trim() ? text.trim().split(/\s+/).length : 0} words ·{' '}
            {e?.draft ? 'Draft' : 'In the diary'}
          </div>
        </div>
        <aside
          className="extras"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!preview)
              void attach(Array.from(event.dataTransfer.files).slice(0, e ? undefined : 1), 'image');
          }}
        >
          <div className="eyebrow">{e ? 'Keepsakes' : 'Letter photo'}</div>
          <div className="attached">
            {photos.map((photo, i) => (
              <div key={i} className="photo-slot">
                <button aria-label={'View whole photo ' + (i + 1)} onClick={() => zoom(i)}>
                  <img src={photo.src} alt={photo.caption} loading="lazy" />
                </button>
                {preview ? (
                  <small>{photo.caption}</small>
                ) : (
                  <>
                    <button
                      className="circle remove-media"
                      aria-label={'Remove photo ' + (i + 1)}
                      disabled={loading}
                      onClick={() => confirm(i)}
                    >
                      <X />
                    </button>
                    <input
                      aria-label={'Caption ' + (i + 1)}
                      placeholder="Write a caption…"
                      value={photo.caption}
                      maxLength={300}
                      onChange={(ev) =>
                        update(
                          withPhotos(
                            photos.map((p, j) => (i === j ? { ...p, caption: ev.target.value } : p)),
                          ),
                        )
                      }
                    />
                  </>
                )}
              </div>
            ))}
          </div>
          {e?.audio && (
            <div>
              <audio src={e.audio} controls preload="metadata" />
              {!preview && (
                <button className="danger" onClick={() => confirm('audio')}>
                  Remove audio
                </button>
              )}
            </div>
          )}
          {!preview && (
            <>
              <button className="drop" disabled={loading} onClick={() => image.current?.click()}>
                <ImagePlus />
                {loading
                  ? 'Preparing…'
                  : e
                    ? 'Add photos'
                    : photos.length
                      ? 'Replace photo'
                      : 'Add photo'}
              </button>
              <input
                type="file"
                accept="image/*"
                multiple={!!e}
                hidden
                ref={image}
                onChange={(event) => {
                  void attach(Array.from(event.target.files || []), 'image');
                  event.target.value = '';
                }}
              />
              {e && (
                <>
                  <input
                    type="file"
                    accept="audio/*"
                    hidden
                    ref={audio}
                    onChange={(event) => {
                      void attach(Array.from(event.target.files || []), 'audio');
                      event.target.value = '';
                    }}
                  />
                  <button
                    className="soft full"
                    disabled={loading}
                    onClick={() => audio.current?.click()}
                  >
                    <Music2 />
                    {e.audio ? 'Replace audio' : 'Add audio'}
                  </button>
                  {e.draft ? (
                    <div className="surprise">
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={dating}
                          onChange={(ev) => {
                            setDating(ev.target.checked);
                            if (!ev.target.checked) update({ unlock: undefined });
                          }}
                        />
                        <LockKeyhole />
                        Surprise letter
                      </label>
                      {dating && (
                        <>
                          <label className="field">
                            Open on (India time)
                            <input
                              type="date"
                              aria-label="Open on"
                              min={now}
                              value={e.unlock || ''}
                              onChange={(ev) => {
                                const unlock = ev.target.value;
                                if (!unlock || validDate(unlock.split('-').reverse().join('.')))
                                  update({ unlock: unlock || undefined });
                              }}
                            />
                          </label>
                          <small>
                            Hidden from the reader until this date. Both key holders can access drafts
                            and backups.
                          </small>
                        </>
                      )}
                    </div>
                  ) : (
                    <button
                      className="soft full"
                      onClick={() => {
                        update({ draft: true });
                        notify('Moved out of the reader.');
                      }}
                    >
                      Move to drafts
                    </button>
                  )}
                  <div className="page-actions">
                    <button disabled={loading} onClick={duplicate}>
                      <Copy />
                      Duplicate
                    </button>
                    <button disabled={loading} className="danger" onClick={() => confirm('page')}>
                      <Trash2 />
                      Delete page
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </aside>
      </div>
      {history && (
        <Modal title="Text history" close={() => versions(false)}>
          <p>
            Up to 15 earlier versions of the writing on this page. Photos and recordings stay as they
            are.
          </p>
          {!list.length ? (
            <p>No earlier writing yet.</p>
          ) : (
            list.map((r, i) => (
              <section className="revision" key={i}>
                <small>{new Date(r.at).toLocaleString()}</small>
                <strong>{r.title}</strong>
                <p>{r.text}</p>
                <button className="soft" onClick={() => recover(r)}>
                  Restore this text
                </button>
              </section>
            ))
          )}
        </Modal>
      )}
      {deleting !== null && (
        <Modal
          title={deleting === 'page' ? 'Delete this page?' : 'Remove this attachment?'}
          close={() => confirm(null)}
        >
          <p>
            {deleting === 'page'
              ? 'This also removes the page’s history, photos and audio.'
              : 'The other keepsakes will stay on this page.'}
          </p>
          <div className="buttons">
            <button className="soft" onClick={() => confirm(null)}>
              {deleting === 'page' ? 'Keep page' : 'Cancel'}
            </button>
            <button className="primary" onClick={erase}>
              {deleting === 'page' ? 'Remove page' : 'Remove'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
