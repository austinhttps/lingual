import { exportBackupJson, validateAndImportBackup } from '@/lib/storage';
import type { LingualState } from '@/types/lingual';

function normalizeSyncUrl(endpoint: string): string {
  const trimmed = endpoint.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Missing Sync Worker URL.');
  }
  return trimmed.endsWith('/sync') ? trimmed : `${trimmed}/sync`;
}

export async function pushStateToCloud(
  state: LingualState,
  endpoint: string,
  token: string,
): Promise<number> {
  const url = normalizeSyncUrl(endpoint);
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Missing Sync Passphrase / Token.');
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanToken}`,
    },
    body: exportBackupJson(state),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sync push failed (${res.status}): ${errText.slice(0, 120) || res.statusText}`);
  }

  return Date.now();
}

export async function pullStateFromCloud(
  currentState: LingualState,
  endpoint: string,
  token: string,
): Promise<{ state: LingualState; syncedAt: number }> {
  const url = normalizeSyncUrl(endpoint);
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Missing Sync Passphrase / Token.');
  }

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${cleanToken}`,
    },
  });

  if (res.status === 404) {
    throw new Error('No cloud backup found yet for this token. Push from a device first.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sync pull failed (${res.status}): ${errText.slice(0, 120) || res.statusText}`);
  }

  const rawText = await res.text();
  const merged = validateAndImportBackup(rawText, currentState, 'merge');
  if (!merged.ok) {
    throw new Error(merged.error);
  }

  return { state: merged.state, syncedAt: Date.now() };
}
