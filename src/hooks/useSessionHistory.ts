import { useCallback, useEffect, useState } from 'react';
import type { Session, SessionFace } from '../types';
import * as SessionService from '../services/SessionService';

export function useSessionHistory() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const all = await SessionService.getAllSessions();
      setSessions(all);
    } catch (e) {
      console.error('Failed to load sessions:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const getSession = useCallback(async (id: string): Promise<Session | null> => {
    return SessionService.getSession(id);
  }, []);

  const getSessionFaces = useCallback(async (sessionId: string): Promise<SessionFace[]> => {
    return SessionService.getSessionFaces(sessionId);
  }, []);

  const deleteSession = useCallback(async (id: string) => {
    await SessionService.deleteSession(id);
    await refresh();
  }, [refresh]);

  return {
    sessions,
    loading,
    refresh,
    getSession,
    getSessionFaces,
    deleteSession,
  };
}
