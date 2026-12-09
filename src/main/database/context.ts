import type Database from 'better-sqlite3';
import { openDatabase, type OpenDatabaseOptions } from './connection';

export interface DatabaseProvider {
  readonly db: Database.Database;
}

export type DatabaseSource = Database.Database | DatabaseProvider;

export function resolveDb(source: DatabaseSource): Database.Database {
  return 'db' in source ? source.db : source;
}

export class DatabaseContext implements DatabaseProvider {
  private instance: Database.Database | null = null;

  constructor(
    readonly dbPath: string,
    readonly options: OpenDatabaseOptions = {},
  ) {
    this.reopen();
  }

  get db(): Database.Database {
    if (!this.instance || !this.instance.open) {
      throw new Error('Database connection is closed');
    }
    return this.instance;
  }

  get isOpen(): boolean {
    return Boolean(this.instance && this.instance.open);
  }

  reopen(): Database.Database {
    if (this.instance && this.instance.open) {
      this.instance.close();
    }
    this.instance = openDatabase(this.dbPath, this.options);
    return this.instance;
  }

  close(): void {
    if (this.instance) {
      try {
        if (this.instance.open) {
          this.instance.close();
        }
      } finally {
        this.instance = null;
      }
    }
  }
}
