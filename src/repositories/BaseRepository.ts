import { getDb } from "@/database/db";
import * as SQLite from "expo-sqlite";

export abstract class BaseRepository {
  protected getDatabase(): Promise<SQLite.SQLiteDatabase> {
    return getDb();
  }
}
