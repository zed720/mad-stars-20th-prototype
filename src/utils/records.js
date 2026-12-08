import { PARTICIPANT_RECORDS } from '../data/participants.js';

/**
 * Normalize whitespace and casing for flexible name matching.
 */
function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Search records by participant name.
 * Supports partial matches and reversed "Last First" / "First Last" formats.
 */
export function searchParticipants(rawQuery) {
  const query = normalizeText(rawQuery);
  if (!query) return [];

  const tokens = query.split(' ');
  const reversed = tokens.length >= 2 ? [...tokens].reverse().join(' ') : null;

  return PARTICIPANT_RECORDS.filter((rec) => {
    const name = normalizeText(rec.name);
    if (name.includes(query)) return true;
    if (reversed && name.includes(reversed)) return true;
    if (tokens.length > 1 && tokens.every((t) => name.includes(t))) return true;
    return false;
  }).sort((a, b) => {
    // Group homonyms cleanly by personId, then chronologically
    if (a.personId !== b.personId) return a.personId.localeCompare(b.personId);
    if (a.year !== b.year) return a.year - b.year;
    return a.role.localeCompare(b.role);
  });
}

/**
 * Format an array of integer years into condensed range notation:
 * - Consecutive years: "2014–2016" (en-dash)
 * - Non-consecutive years: "2014, 2016"
 * - Mixed: "2014–2016, 2019"
 */
export function formatYearList(years) {
  const unique = [...new Set(years.map(Number))].sort((a, b) => a - b);
  if (unique.length === 0) return '';

  const segments = [];
  let start = unique[0];
  let end = unique[0];

  for (let i = 1; i < unique.length; i++) {
    if (unique[i] === end + 1) {
      end = unique[i];
    } else {
      segments.push(start === end ? `${start}` : `${start}\u2013${end}`);
      start = unique[i];
      end = unique[i];
    }
  }
  segments.push(start === end ? `${start}` : `${start}\u2013${end}`);
  return segments.join(', ');
}

/**
 * Build display label for a role/program/awardTier tuple.
 */
export function formatRoleLabel(rec) {
  const role = rec.role?.trim() || '';
  const program = rec.program?.trim() || '';
  const awardTier = rec.awardTier?.trim() || '';

  if (program && awardTier) {
    return role.toLowerCase() === 'winner'
      ? `${program} (${awardTier})`
      : `${role} · ${program} (${awardTier})`;
  }
  if (program) {
    return `${role} (${program})`;
  }
  if (awardTier) {
    return `${role} (${awardTier})`;
  }
  return role;
}

/**
 * Group selected records by (role, program, awardTier) and condense years.
 * Different programs or award tiers stay distinct as required by the spec.
 */
export function formatGroupedRecords(records) {
  const map = new Map();

  for (const rec of records) {
    const key = [
      rec.role?.trim() || '',
      rec.program?.trim() || '',
      rec.awardTier?.trim() || '',
    ].join('||');

    if (!map.has(key)) {
      map.set(key, {
        key,
        role: rec.role,
        program: rec.program,
        awardTier: rec.awardTier,
        label: formatRoleLabel(rec),
        years: [],
      });
    }
    map.get(key).years.push(rec.year);
  }

  return [...map.values()]
    .map((group) => {
      const sortedYears = [...new Set(group.years)].sort((a, b) => a - b);
      const yearText = formatYearList(sortedYears);
      return {
        ...group,
        earliestYear: sortedYears[0],
        yearText,
        displayLine: `${yearText} · ${group.label}`,
      };
    })
    .sort((a, b) => {
      if (a.earliestYear !== b.earliestYear) return a.earliestYear - b.earliestYear;
      return a.label.localeCompare(b.label);
    });
}

/**
 * Look up records by ID list.
 */
export function getRecordsByIds(ids) {
  const idSet = new Set(ids);
  return PARTICIPANT_RECORDS.filter((r) => idSet.has(r.id));
}

/**
 * Encode selected record IDs (and optional card edition) into a URL-safe share token.
 */
export function encodeSharePayload(recordIds, edition = 'classic') {
  const payload = edition === 'classic' ? { r: recordIds } : { r: recordIds, e: edition };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Decode a share token back into matching participant records and optional edition.
 */
export function decodeSharePayload(token) {
  try {
    if (!token) return null;
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(padded)));
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed?.r) || parsed.r.length === 0) return null;
    const records = getRecordsByIds(parsed.r);
    if (records.length === 0) return null;
    const primaryPerson = records[0].personId;
    const validEditions = new Set(['classic', 'ai-prism', 'ai-story']);
    const edition = validEditions.has(parsed.e) ? parsed.e : 'classic';
    return {
      records: records.filter((r) => r.personId === primaryPerson),
      edition,
    };
  } catch {
    return null;
  }
}

/**
 * Count distinct personIds in a list of search results (to highlight homonyms).
 */
export function getDistinctPersonIds(records) {
  return [...new Set(records.map((r) => r.personId))];
}
