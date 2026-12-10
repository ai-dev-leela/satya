import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'lost_found.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      report_type TEXT NOT NULL CHECK (report_type IN ('lost', 'found')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      location TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      image_path TEXT DEFAULT NULL,
      image_hash TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'verification', 'resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER NOT NULL,
      confidence REAL NOT NULL,
      score_breakdown_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested', 'verification', 'confirmed', 'rejected')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(lost_item_id, found_item_id),
      FOREIGN KEY (lost_item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS verification_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL,
      question TEXT NOT NULL,
      expected_keywords_json TEXT NOT NULL,
      asked_to_user_id INTEGER NOT NULL,
      answer TEXT DEFAULT NULL,
      is_correct INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (asked_to_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      related_item_id INTEGER DEFAULT NULL,
      related_match_id INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER DEFAULT NULL,
      agent_name TEXT NOT NULL,
      action TEXT NOT NULL,
      reasoning TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );
  `);
}

initDatabase();

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface ItemRow {
  id: number;
  user_id: number;
  report_type: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  location: string;
  occurred_at: string;
  image_path: string | null;
  image_hash: string | null;
  status: 'open' | 'matched' | 'verification' | 'resolved';
  created_at: string;
}

export interface MatchRow {
  id: number;
  lost_item_id: number;
  found_item_id: number;
  confidence: number;
  score_breakdown_json: string;
  status: 'suggested' | 'verification' | 'confirmed' | 'rejected';
  retry_count: number;
  created_at: string;
}

export interface VerificationQuestionRow {
  id: number;
  match_id: number;
  question: string;
  expected_keywords_json: string;
  asked_to_user_id: number;
  answer: string | null;
  is_correct: number | null;
  created_at: string;
}

export interface NotificationRow {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  related_item_id: number | null;
  related_match_id: number | null;
  created_at: string;
}

export interface AgentLogRow {
  id: number;
  match_id: number | null;
  agent_name: string;
  action: string;
  reasoning: string;
  created_at: string;
}
