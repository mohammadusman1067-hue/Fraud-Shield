import type { MessageChannel, ScanAnalysisResult, ScanHistoryEntry } from '../shared/types.ts';
import { createRedactedPreview, redactSensitiveInfo } from '../shared/validation.ts';

const STORAGE_KEY = 'fraud_shield_scan_history_v1';
const MAX_HISTORY_ENTRIES = 40;

function isValidEntry(value: unknown): value is ScanHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.timestamp === 'string' &&
    (obj.mode === 'message' || obj.mode === 'url') &&
    (obj.riskLevel === 'low' || obj.riskLevel === 'medium' || obj.riskLevel === 'high') &&
    typeof obj.redactedPreview === 'string' &&
    obj.result !== null &&
    typeof obj.result === 'object'
  );
}

export function loadScanHistory(): ScanHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry);
  } catch {
    return [];
  }
}

function saveScanHistory(entries: ScanHistoryEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES)));
  } catch {
    // Ignore storage quota or private-browsing failures silently
  }
}

export function createRedactedHistoryEntry(params: {
  rawInput: string;
  channel?: MessageChannel;
  result: ScanAnalysisResult;
}): ScanHistoryEntry {
  const redactedInput =
    params.result.mode === 'url'
      ? params.rawInput.trim()
      : redactSensitiveInfo(params.rawInput.trim());

  const redactedPreview = createRedactedPreview(params.rawInput, params.result.mode, 120);

  return {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: params.result.analyzedAt || new Date().toISOString(),
    mode: params.result.mode,
    channel: params.result.mode === 'message' ? params.channel : undefined,
    riskLevel: params.result.riskLevel,
    redactedPreview,
    redactedInput,
    observationCount: params.result.verifiedObservations.length,
    indicatorCount: params.result.aiInterpretations.length,
    result: params.result,
  };
}

export function addScanToHistory(
  current: ScanHistoryEntry[],
  newEntry: ScanHistoryEntry
): ScanHistoryEntry[] {
  const next = [newEntry, ...current].slice(0, MAX_HISTORY_ENTRIES);
  saveScanHistory(next);
  return next;
}

export function removeScanFromHistory(
  current: ScanHistoryEntry[],
  id: string
): ScanHistoryEntry[] {
  const next = current.filter((item) => item.id !== id);
  saveScanHistory(next);
  return next;
}

export function clearScanHistory(): ScanHistoryEntry[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}
