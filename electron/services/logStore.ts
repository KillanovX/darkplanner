export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
}

export class LogStore {
  private entries: LogEntry[] = [];
  private readonly maxEntries = 300;
  private onChange?: (entries: LogEntry[]) => void;

  setListener(cb: (entries: LogEntry[]) => void): void {
    this.onChange = cb;
  }

  add(level: LogLevel, source: string, message: string): void {
    this.entries.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
    });
    if (this.entries.length > this.maxEntries) {
      this.entries.length = this.maxEntries;
    }
    this.onChange?.([...this.entries]);
  }

  list(): LogEntry[] {
    return [...this.entries];
  }

  clear(): LogEntry[] {
    this.entries = [];
    this.onChange?.([]);
    return [];
  }
}
