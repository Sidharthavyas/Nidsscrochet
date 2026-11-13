import mongoose from 'mongoose';

/**
 * models/AuditLog.js — who changed what, for sensitive admin actions
 * (customer/lead edits and erasure, payments, test-order flags, exports).
 *
 * Records the field NAMES that changed, never their values, so no phone
 * numbers, names or notes end up here. Actor is the single admin username
 * from the verified session. Kept 1 year.
 */

const AuditLogSchema = new mongoose.Schema(
  {
    actor: { type: String, required: true, maxlength: 128 },
    action: { type: String, required: true, maxlength: 60 },
    entity: { type: String, required: true, maxlength: 30 },
    entityId: { type: String, default: null, maxlength: 100 },
    fields: { type: [{ type: String, maxlength: 60 }], default: [] },
    at: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false }
);

AuditLogSchema.index({ at: 1 }, { expireAfterSeconds: 365 * 86400 });
AuditLogSchema.index({ entity: 1, entityId: 1, at: -1 });

export default mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);

/** Fire-and-log helper. Audit failures are reported but never block the action. */
export async function audit(actor, action, entity, entityId = null, fields = []) {
  try {
    await mongoose.models.AuditLog.create({
      actor: String(actor || 'admin').slice(0, 128),
      action,
      entity,
      entityId: entityId ? String(entityId) : null,
      fields: fields.slice(0, 30),
    });
  } catch (error) {
    console.error('[audit] failed to write audit entry:', action, entity, error?.message);
  }
}
