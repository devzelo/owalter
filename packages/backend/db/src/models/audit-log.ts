import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/** Audit entries are kept 400 days — over the 12-month minimum in BAA Schedule A. */
export const AUDIT_RETENTION_DAYS = 400;

/**
 * Append-only audit trail (Development Agreement §11.1, BAA §8.4):
 * authentication, admin actions, configuration changes, access to patient
 * records, exports and security events.
 *
 * The API only ever inserts here. `meta` must never carry PHI — identifiers
 * and reason codes only; an unknown login email is stored as a hash.
 * Production hardening: the API's database user gets insert-only rights on
 * this collection so entries can't be altered.
 */
const auditLogSchema = new Schema(
  {
    at: {
      type: Date,
      default: () => new Date(),
      index: { expires: AUDIT_RETENTION_DAYS * 24 * 60 * 60 },
    },
    action: { type: String, required: true },
    outcome: { type: String, enum: ["success", "failure", "denied"], required: true },
    actorId: String,
    actorRole: String,
    targetType: String,
    targetId: String,
    ip: String,
    userAgent: String,
    requestId: String,
    meta: { type: Schema.Types.Mixed },
  },
  { collection: "audit_logs", versionKey: false },
);

// The questions an audit review asks, newest first: what did this person do,
// who touched this record, and every event of one kind.
auditLogSchema.index({ actorId: 1, at: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, at: -1 });
auditLogSchema.index({ action: 1, at: -1 });
// The viewer's default order (newest first, then id) and its filter by record id alone.
auditLogSchema.index({ at: -1, _id: -1 });
auditLogSchema.index({ targetId: 1, at: -1 });

export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;

export const AuditLog: Model<AuditLogDoc> =
  (models.AuditLog as Model<AuditLogDoc>) ??
  model<AuditLogDoc>("AuditLog", auditLogSchema);
