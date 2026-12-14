// Writes one line to the admin action log (needs admin_audit.sql). Never blocks or breaks the action itself.
import { supabase } from './supabase';

export function logAdmin(action: string, target = '', details = '') {
  try {
    supabase.rpc('admin_log', { p_action: action, p_target: target, p_details: details }).then(() => {}, () => {});
  } catch { /* the log is optional */ }
}
