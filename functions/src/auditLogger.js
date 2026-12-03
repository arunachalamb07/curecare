import { getFirestore, FieldValue } from 'firebase-admin/firestore';

export async function writeAuditLog({
  actorId,
  actorRole,
  action,
  targetType,
  targetId,
  summary,
  metadata = {},
}) {
  const db = getFirestore();
  await db.collection('auditLogs').add({
    actorId: actorId || 'system',
    actorRole: actorRole || 'system',
    action,
    targetType,
    targetId,
    summary,
    metadata,
    createdAt: FieldValue.serverTimestamp(),
  });
}
