import "server-only";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";

export interface AuditEntry {
  actorUid: string;
  action: string; // e.g. "product.update"
  entity: string;
  entityId: string;
  summary?: string;
}

export function auditInTx(tx: Transaction, e: AuditEntry) {
  tx.set(adminDb().collection("audit_logs").doc(), { ...e, createdAt: FieldValue.serverTimestamp() });
}

export async function audit(e: AuditEntry) {
  await adminDb().collection("audit_logs").add({ ...e, createdAt: FieldValue.serverTimestamp() });
}
