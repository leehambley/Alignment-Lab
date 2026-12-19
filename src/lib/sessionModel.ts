import type { AlignmentResult } from './alignment';
import type { CamberResult } from './camber';

export type SessionKind = 'toe' | 'camber';

export type SessionCalibration = {
  groundRest?: boolean;
  camberZeroDeg?: number;
  camberDirection?: 1 | -1;
};

export type AlignmentSession = {
  id: string;
  vehicle: string;
  kind: SessionKind;
  createdAt: string;
  updatedAt?: string;
  toe?: AlignmentResult;
  camber?: CamberResult;
  calibration?: SessionCalibration;
};

export function createSessionId(now = Date.now()): string {
  return `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createSession(
  kind: SessionKind,
  result: AlignmentResult | CamberResult,
  options: {
    vehicle?: string;
    calibration?: SessionCalibration;
    now?: Date;
    id?: string;
  } = {},
): AlignmentSession {
  const createdAt = (options.now ?? new Date()).toISOString();
  const session: AlignmentSession = {
    id: options.id ?? createSessionId(options.now?.getTime()),
    vehicle: options.vehicle ?? '1976 Datsun',
    kind,
    createdAt,
    updatedAt: createdAt,
    calibration: options.calibration,
  };
  if (kind === 'toe') session.toe = result as AlignmentResult;
  else session.camber = result as CamberResult;
  return session;
}

export function parseSessions(value: string | null): AlignmentSession[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AlignmentSession => {
      if (!item || typeof item !== 'object') return false;
      const session = item as Partial<AlignmentSession>;
      return typeof session.id === 'string'
        && typeof session.vehicle === 'string'
        && (session.kind === 'toe' || session.kind === 'camber')
        && typeof session.createdAt === 'string'
        && !Number.isNaN(Date.parse(session.createdAt))
        && (session.updatedAt === undefined
          || (typeof session.updatedAt === 'string' && !Number.isNaN(Date.parse(session.updatedAt))));
    });
  } catch {
    return [];
  }
}

export function upsertSession(sessions: AlignmentSession[], session: AlignmentSession): AlignmentSession[] {
  const withoutExisting = sessions.filter((item) => item.id !== session.id);
  return [session, ...withoutExisting].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export function removeSession(sessions: AlignmentSession[], id: string): AlignmentSession[] {
  return sessions.filter((item) => item.id !== id);
}
