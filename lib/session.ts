import { Book, mergePages } from './book';
import { Conflict, Copy, localBook, openLocal, writeLocal, read, write } from './storage';
import { dec, openBox, seal, type Secret } from './secure';
import { Expired, unlock, Vault } from './vault';

export type Status = 'expired' | 'saved' | 'saving' | 'offline' | 'failed' | 'conflict' | 'checking';
export class Session {
  status: Status = 'saved';
  notify = () => {};
  dirty = false;
  busy = false;
  private timer?: number;
  private draftTimer?: number;
  private queue = Promise.resolve();
  private lastDraft?: Book;
  remoteVersion = 0;
  position = '';
  recovered = false;
  staged = false;
  private progressQueue = Promise.resolve();
  constructor(
    public book: Book,
    private rev: string,
    public vault?: Vault,
    private secret?: Secret,
  ) {}
  private get placeKey() {
    return 'place:' + (this.vault?.id || 'device');
  }
  private async restorePlace() {
    try {
      const raw = await read<string>(this.placeKey);
      if (raw)
        this.position = this.vault
          ? await this.vault.readPosition(raw)
          : dec.decode(await openBox(this.secret!.key, raw, this.placeKey));
    } catch {}
    return this;
  }
  remember(id: string) {
    this.position = id;
    this.progressQueue = this.progressQueue
      .then(async () => {
        if (id !== this.position) return;
        const value = this.vault
          ? await this.vault.sealPosition(id)
          : await seal(this.secret!.key, id, this.placeKey);
        await write(this.placeKey, value);
      })
      .catch(() => {});
  }
  static async device(password: string, create: boolean) {
    const { book, rev, secret } = await openLocal(password, create);
    return new Session(book, rev, undefined, secret).restorePlace();
  }
  static async start(code: string) {
    const vault = await unlock(code);
    const remote = await vault.load().catch((e) => {
      void vault.logout();
      throw e;
    });
    if (!remote) throw Error('Couldn’t open the notebook.');
    const session = new Session(remote.book, remote.rev, vault);
    const draft = await read<string>(vault.draftKey).catch(() => undefined);
    if (draft) {
      const copy = await vault.recover(draft);
      if (JSON.stringify(copy.book) !== JSON.stringify(remote.book)) {
        session.book = copy.book;
        session.dirty = true;
        session.staged = true;
        session.recovered = true;
        session.status = copy.rev === remote.rev ? 'saving' : 'conflict';
      } else await write(vault.draftKey, undefined).catch(() => {});
    }
    return session.restorePlace();
  }
  private later(ms: number) {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.save(), ms);
  }
  private stage(copy?: Copy) {
    const vault = this.vault;
    if (!vault) return;
    this.queue = this.queue
      .then(async () => {
        if (copy && copy.book !== this.book) return;
        const data = copy ? await vault.protect(copy) : undefined;
        await write(vault.draftKey, data);
        this.lastDraft = copy?.book;
        this.staged = !!copy && this.book === copy.book;
        this.notify();
      })
      .catch(() => {
        this.lastDraft = undefined;
        this.staged = false;
        this.notify();
      });
  }
  async lock() {
    clearTimeout(this.timer);
    clearTimeout(this.draftTimer);
    if (this.dirty && this.vault && !this.staged) this.stage({ book: this.book, rev: this.rev });
    await this.queue;
    if (this.dirty && !this.staged) return false;
    if (this.vault) void this.vault.logout();
    return true;
  }
  change(book: Book) {
    this.staged = false;
    this.book = book;
    this.dirty = true;
    if (this.vault) {
      clearTimeout(this.draftTimer);
      this.draftTimer = window.setTimeout(() => {
        if (this.dirty) this.stage({ book: this.book, rev: this.rev });
      }, 240);
    }
    if (this.status !== 'conflict' && this.status !== 'expired') {
      this.status = 'saving';
      this.later(this.vault ? 1350 : 320);
    }
    this.notify();
  }
  async save() {
    if (!this.dirty || this.busy || this.status === 'conflict') return;
    clearTimeout(this.timer);
    this.busy = true;
    this.status = 'saving';
    this.notify();
    const copy = { book: this.book, rev: this.rev };
    if (this.vault && this.lastDraft !== copy.book) this.stage(copy);
    try {
      if (this.vault) this.rev = await this.vault.save(copy);
      else this.rev = await writeLocal(this.secret!, copy);
      this.dirty = this.book !== copy.book;
      if (!this.dirty) {
        this.status = 'saved';
        this.stage();
      } else {
        this.stage({ book: this.book, rev: this.rev });
        this.later(500);
      }
    } catch (e) {
      this.status =
        e instanceof Expired
          ? 'expired'
          : e instanceof Conflict
            ? 'conflict'
            : navigator.onLine
              ? 'failed'
              : 'offline';
    } finally {
      this.busy = false;
      this.notify();
    }
  }
  async refresh(force = false) {
    if (this.busy || this.status === 'conflict') return;
    if (this.dirty) {
      await this.save();
      return;
    }
    this.busy = true;
    if (force) {
      this.status = 'checking';
      this.notify();
    }
    try {
      const next = this.vault ? await this.vault.load(this.rev) : await localBook(this.secret!);
      if (next && next.rev !== this.rev) {
        if (this.dirty) this.status = 'conflict';
        else {
          this.rev = next.rev;
          this.book = next.book;
          this.remoteVersion++;
        }
      }
      if (!this.dirty) this.status = 'saved';
    } catch (e) {
      if (!this.dirty) this.status = e instanceof Expired ? 'expired' : 'offline';
    } finally {
      this.busy = false;
      if (this.dirty && this.status === 'saving') this.later(200);
      this.notify();
    }
  }
  async resolve(keepBoth: boolean) {
    if (this.busy) return;
    this.busy = true;
    try {
      const current = this.vault ? await this.vault.load() : await localBook(this.secret!);
      if (!current) throw Error('No version available');
      clearTimeout(this.draftTimer);
      this.rev = current.rev;
      this.status = 'saved';
      this.remoteVersion++;
      if (keepBoth) this.change(mergePages(current.book, this.book));
      else {
        this.book = current.book;
        this.dirty = false;
        this.stage();
      }
    } finally {
      this.busy = false;
      this.notify();
    }
  }
  connect(notify: () => void) {
    this.notify = notify;
    if (this.dirty && this.status === 'saving') this.later(200);
    const resume = () => {
      if (!document.hidden) void this.refresh();
      else if (this.dirty) void this.save();
    };
    const prevent = (event: BeforeUnloadEvent) => {
      if (this.dirty) {
        void this.save();
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const disconnected = () => {
      if (this.vault && this.status !== 'conflict' && this.status !== 'expired') {
        this.status = 'offline';
        this.notify();
      }
    };
    window.addEventListener('offline', disconnected);
    window.addEventListener('beforeunload', prevent);
    window.addEventListener('online', resume);
    window.addEventListener('pagehide', resume);
    document.addEventListener('visibilitychange', resume);
    const poll = setInterval(() => {
      if (
        !document.hidden &&
        this.status !== 'expired' &&
        (!this.dirty || this.status === 'offline' || this.status === 'failed')
      )
        void this.refresh();
    }, 30000);
    return () => {
      this.notify = () => {};
      clearInterval(poll);
      clearTimeout(this.timer);
      clearTimeout(this.draftTimer);
      window.removeEventListener('beforeunload', prevent);
      window.removeEventListener('offline', disconnected);
      window.removeEventListener('online', resume);
      window.removeEventListener('pagehide', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }
}
