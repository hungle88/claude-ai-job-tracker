/**
 * An in-memory BroadcastChannel: like the real one, a message reaches every other open channel
 * with the same name (never the sender), asynchronously.
 */
export class FakeBroadcastChannel {
  static open: FakeBroadcastChannel[] = [];
  private listeners = new Set<(event: MessageEvent) => void>();

  constructor(public readonly name: string) {
    FakeBroadcastChannel.open.push(this);
  }

  postMessage(data: unknown): void {
    for (const channel of FakeBroadcastChannel.open) {
      if (channel !== this && channel.name === this.name) {
        queueMicrotask(() => {
          for (const listener of channel.listeners) listener(new MessageEvent("message", { data }));
        });
      }
    }
  }

  addEventListener(_type: "message", listener: (event: MessageEvent) => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: "message", listener: (event: MessageEvent) => void): void {
    this.listeners.delete(listener);
  }

  close(): void {
    FakeBroadcastChannel.open = FakeBroadcastChannel.open.filter((c) => c !== this);
  }

  static reset(): void {
    FakeBroadcastChannel.open = [];
  }
}
