'use client';
import { ArrowRight, BookOpen, CalendarHeart, Feather, Heart, Images, Mail, Stars } from 'lucide-react';
import {
  countdown,
  dateISO,
  FIRST,
  photosOf,
  titleOf,
  isLocked,
  type Book,
  type Entry,
} from '../lib/book';
import { Cover } from './Atmosphere';
export default function DiaryRoom({
  book,
  current,
  now,
  read,
  write,
  album,
  note,
  anniversary,
}: {
  book: Book;
  current?: Entry;
  now: string;
  read: () => void;
  write: () => void;
  album: () => void;
  note: () => void;
  anniversary: () => void;
}) {
  const event = countdown(book.anniversary || dateISO(FIRST), now);
  const complete = book.entries.filter((e) => !e.draft);
  const photos = complete.filter((e) => !e.unlock || e.unlock <= now).flatMap((e) => photosOf(book, e));
  const count = book.entries.length - complete.length;
  return (
    <section className="room-home entrance">
      <div className="home-title">
        <div className="eyebrow">
          <Stars /> D ♡ B <Stars />
        </div>
        <h1>
          Our diary <em>room.</em>
        </h1>
      </div>
      <div className="paths">
        <button className="glass choice read-choice" onClick={read} aria-label="Reader mode">
          <span className="tag">
            <BookOpen /> Reader mode
          </span>
          <span className="diorama">
            <span className="tiny-orbit" />
            <span className="mini-volume">
              <Cover />
            </span>
            <span className="envelope">
              <Heart fill="currentColor" />
            </span>
          </span>
          <span className="choice-bottom">
            <span>
              <strong>Read our diary</strong>
              <small>
                {current
                  ? 'Continue · ' + (isLocked(current, now) ? 'Sealed letter' : titleOf(current))
                  : 'From the first letter'}{' '}
              </small>
            </span>
            <span className="round-arrow">
              <ArrowRight />
            </span>
          </span>
        </button>
        <button className="glass choice write-choice" onClick={write} aria-label="Creative workspace">
          <span className="tag">
            <Feather /> Creative workspace
          </span>
          <span className="diorama">
            <span className="paper-slip">
              <span>Dear love,</span>
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="print">
              <img src={photos.at(-1)?.src || '/twilight.webp'} alt="" />
              <span>Us ♡</span>
            </span>
            <span className="fountain-pen">
              <i />
            </span>
          </span>
          <span className="choice-bottom">
            <span>
              <strong>Make a memory</strong>
              <small>Write, add photos &amp; revisit drafts{count ? ' (' + count + ')' : ''}</small>
            </span>
            <span className="round-arrow">
              <ArrowRight />
            </span>
          </span>
        </button>
      </div>
      <div className="home-links glass">
        <button onClick={anniversary}>
          <CalendarHeart />
          <span>
            {event.days === 0
              ? 'Our anniversary'
              : event.days + ' day' + (event.days === 1 ? '' : 's') + ' to go'}
            <small>{event.days === 0 ? 'Today!' : 'Anniversary'}</small>
          </span>
        </button>
        <button onClick={album}>
          <Images />
          <span>
            Gallery<small>{photos.length + (book.dedicationPhoto ? 1 : 0)} photos</small>
          </span>
        </button>
        <button aria-label="Love note" onClick={note}>
          <Mail />
          <span>
            Love note<small>{book.love ? 'Open note' : 'Write one'}</small>
          </span>
        </button>
      </div>
    </section>
  );
}
