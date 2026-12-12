import { logError } from '../log';
/** Runs jobs one at a time, in order. A failing job never stops the queue. */
export class JobQueue {
  private pending: string[] = [];
  private running = false;
  private idleWaiters: (() => void)[] = [];

  constructor(private readonly handler: (id: string) => Promise<void>) {}

  enqueue(id: string): void {
    if (this.pending.includes(id)) return;
    this.pending.push(id);
    void this.drain();
  }

  /** Resolves when nothing is queued or running. */
  idle(): Promise<void> {
    if (!this.running && this.pending.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (let id = this.pending.shift(); id; id = this.pending.shift()) {
        try {
          await this.handler(id);
        } catch (error) {
          logError('Ingestion job crashed', error);
        }
      }
    } finally {
      this.running = false;
      this.idleWaiters.splice(0).forEach((resolve) => resolve());
    }
  }
}
