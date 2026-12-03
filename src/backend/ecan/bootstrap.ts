import {
  configureEcanSqlite,
  ensureEcanTurnMetricsSchema,
  ensureOwmP3Schema,
  ensureOwmSchema,
  isEcanSqliteConfigured,
} from '@ecan-framework/node';
import { databaseManager } from '@/backend/db/DatabaseManager';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';

let bootstrapped = false;

/**
 * Wire `@ecan-framework/node` to the main THE-LAB SQLite DB.
 * Safe to call when the flag is off (schemas are cheap); runtime hooks still gate on the flag.
 */
export function bootstrapLabEcanSqlite(): void {
  if (bootstrapped) {
    return;
  }
  configureEcanSqlite(() => databaseManager.getDb());
  ensureOwmSchema();
  ensureOwmP3Schema();
  ensureEcanTurnMetricsSchema();
  bootstrapped = true;
  if (isLabEcanReferenceEnabled()) {
    console.log('[ECAN] Reference mode enabled (default on; set LAB_ECAN_REFERENCE=0 to opt out) — OWM/metrics on main DB');
  }
}

export function ensureLabEcanSqliteReady(): boolean {
  if (!isLabEcanReferenceEnabled()) {
    return false;
  }
  if (!bootstrapped) {
    bootstrapLabEcanSqlite();
  }
  return isEcanSqliteConfigured();
}
