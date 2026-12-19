import {
  AlignmentSession,
  parseSessions,
} from './sessionModel';

export function sessionVersion(session: AlignmentSession): number {
  const version = Date.parse(session.updatedAt ?? session.createdAt);
  return Number.isNaN(version) ? 0 : version;
}

export function mergeSessions(local: AlignmentSession[], remote: AlignmentSession[]): AlignmentSession[] {
  const byId = new Map<string, AlignmentSession>();
  for (const session of remote) byId.set(session.id, session);
  for (const session of local) {
    const existing = byId.get(session.id);
    if (!existing || sessionVersion(session) >= sessionVersion(existing)) {
      byId.set(session.id, session);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => sessionVersion(b) - sessionVersion(a),
  );
}

export function serializeSession(session: AlignmentSession): AlignmentSession {
  return JSON.parse(JSON.stringify(session)) as AlignmentSession;
}

export function parseCloudSessions(value: unknown): AlignmentSession[] {
  if (!Array.isArray(value)) return [];
  return parseSessions(JSON.stringify(value));
}
