import { dropIndexIfPresent, type Migration } from "./migrate.js";

/**
 * Every migration, oldest first. Append only: a migration that has shipped is
 * never edited or removed, because databases record that they've run it.
 */
export const MIGRATIONS: Migration[] = [
  {
    id: "2026-11-03-replace-single-field-indexes",
    description: "Drop single-field indexes now covered by compound ones",
    async up(db) {
      // Replaced by (patientId|therapistId, startsAt, _id) for the paged lists.
      await dropIndexIfPresent(db, "appointments", "patientId_1");
      await dropIndexIfPresent(db, "appointments", "therapistId_1");
      // Replaced by (userType, status, createdAt).
      await dropIndexIfPresent(db, "users", "status_1");
      // Replaced by (action, at) and (actorId, at).
      await dropIndexIfPresent(db, "audit_logs", "action_1");
      await dropIndexIfPresent(db, "audit_logs", "actorId_1");
    },
  },
  {
    id: "2026-11-03-seal-appointment-reasons",
    description: "Seal appointment reasons stored as plain text (AES-256-GCM, DATA_ENCRYPTION_KEY)",
    async up(db, { dataBox }) {
      const appointments = db.collection("appointments");
      for await (const doc of appointments.find({ reason: { $exists: true } }, { projection: { reason: 1 } })) {
        const reason = typeof doc.reason === "string" ? doc.reason : "";
        // Conditional on the plain text still being there, so a re-run or a
        // concurrent write can't seal anything twice.
        await appointments.updateOne(
          { _id: doc._id, reason: doc.reason },
          reason ? { $set: { reasonEnc: dataBox.seal(reason) }, $unset: { reason: 1 } } : { $unset: { reason: 1 } },
        );
      }
    },
  },
];
