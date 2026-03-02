import * as SQLite from 'expo-sqlite';
import type { Session, SessionFace } from '../types';

let db: SQLite.SQLiteDatabase | null = null;

export async function initDB(): Promise<void> {
  db = await SQLite.openDatabaseAsync('attendance.db');

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      unique_count INTEGER DEFAULT 0,
      duration_seconds REAL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_faces (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      embedding_blob BLOB NOT NULL,
      garment_color TEXT NOT NULL,
      thumbnail_uri TEXT,
      detected_at INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );
  `);
}

export async function createSession(session: Session): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  await db.runAsync(
    'INSERT INTO sessions (id, date, unique_count, duration_seconds, created_at) VALUES (?, ?, ?, ?, ?)',
    [session.id, session.date, session.uniqueCount, session.durationSeconds, session.createdAt]
  );
}

export async function finalizeSession(
  sessionId: string,
  uniqueCount: number,
  durationSeconds: number
): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  await db.runAsync(
    'UPDATE sessions SET unique_count = ?, duration_seconds = ? WHERE id = ?',
    [uniqueCount, durationSeconds, sessionId]
  );
}

export async function saveFace(face: SessionFace): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  // Convert ArrayBuffer to base64 for storage
  const bytes = new Uint8Array(face.embeddingBlob);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  await db.runAsync(
    'INSERT INTO session_faces (id, session_id, embedding_blob, garment_color, thumbnail_uri, detected_at) VALUES (?, ?, ?, ?, ?, ?)',
    [face.id, face.sessionId, base64, face.garmentColor, face.thumbnailUri ?? null, face.detectedAt]
  );
}

export async function getAllSessions(): Promise<Session[]> {
  if (!db) throw new Error('Database not initialized');

  const rows = await db.getAllAsync<{
    id: string;
    date: string;
    unique_count: number;
    duration_seconds: number;
    created_at: number;
  }>('SELECT * FROM sessions ORDER BY created_at DESC');

  return rows.map((row) => ({
    id: row.id,
    date: row.date,
    uniqueCount: row.unique_count,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
  }));
}

export async function getSession(id: string): Promise<Session | null> {
  if (!db) throw new Error('Database not initialized');

  const row = await db.getFirstAsync<{
    id: string;
    date: string;
    unique_count: number;
    duration_seconds: number;
    created_at: number;
  }>('SELECT * FROM sessions WHERE id = ?', [id]);

  if (!row) return null;

  return {
    id: row.id,
    date: row.date,
    uniqueCount: row.unique_count,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
  };
}

export async function getSessionFaces(sessionId: string): Promise<SessionFace[]> {
  if (!db) throw new Error('Database not initialized');

  const rows = await db.getAllAsync<{
    id: string;
    session_id: string;
    embedding_blob: string;
    garment_color: string;
    thumbnail_uri: string | null;
    detected_at: number;
  }>('SELECT * FROM session_faces WHERE session_id = ? ORDER BY detected_at ASC', [sessionId]);

  return rows.map((row) => {
    // Convert base64 back to ArrayBuffer
    const binary = atob(row.embedding_blob);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return {
      id: row.id,
      sessionId: row.session_id,
      embeddingBlob: bytes.buffer,
      garmentColor: row.garment_color,
      thumbnailUri: row.thumbnail_uri ?? undefined,
      detectedAt: row.detected_at,
    };
  });
}

export async function deleteSession(id: string): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  await db.runAsync('DELETE FROM sessions WHERE id = ?', [id]);
}
