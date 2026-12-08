/**
 * BiTree AI Proposal — Personalized Journey Archetype & Light-Signature Engine
 *
 * Demonstrates how Claude AI + deterministic visual mapping can give every
 * participant a one-of-a-kind 20th Anniversary commemorative card while
 * guaranteeing 0% text typos on names and years.
 */

import { formatGroupedRecords } from './records.js';

const ROLE_COLOR_MAP = [
  { match: /executive jury|final jury/i, color: '#8B5CF6', label: 'Jury Violet' },
  { match: /preliminary jury/i, color: '#6366F1', label: 'Insight Indigo' },
  { match: /speaker|keynote/i, color: '#0EA5E9', label: 'Stage Cyan' },
  { match: /winner|gold|grand prix|crystal|silver|bronze/i, color: '#F59E0B', label: 'Trophy Gold' },
  { match: /organizing committee/i, color: '#EC4899', label: 'Festival Rose' },
  { match: /participant/i, color: '#10B981', label: 'Discovery Emerald' },
];

/**
 * Derive a deterministic participant starlight signature & AI-style English tribute
 * from the participant's actual selected MAD STARS history.
 */
export function buildAiJourneySignature(participantName, selectedRecords) {
  const grouped = formatGroupedRecords(selectedRecords);
  const years = [...new Set(selectedRecords.map((r) => Number(r.year)))].sort((a, b) => a - b);
  const firstYear = years[0] || 2027;
  const lastYear = years[years.length - 1] || 2027;
  const span = Math.max(1, lastYear - firstYear + 1);
  const personId = selectedRecords[0]?.personId || 'MS-20000';

  // Extract unique spectral colors matching the participant's actual roles
  const spectrum = [];
  const roleBlob = selectedRecords
    .map((r) => `${r.role} ${r.program || ''} ${r.awardTier || ''}`)
    .join(' | ');

  for (const entry of ROLE_COLOR_MAP) {
    if (entry.match.test(roleBlob)) {
      spectrum.push(entry);
    }
  }
  if (spectrum.length === 0) {
    spectrum.push({ color: '#8B5CF6', label: 'Starlight Violet' });
  }
  if (spectrum.length === 1) {
    spectrum.push({ color: '#38BDF8', label: 'Prism Cyan' });
  }

  // Classify Journey Archetype & Craft 1-line AI Tribute (simulating Claude API output)
  const hasJury = /jury/i.test(roleBlob);
  const hasSpeaker = /speaker/i.test(roleBlob);
  const hasWinner = /winner|gold|grand prix|crystal|silver|bronze/i.test(roleBlob);
  const hasCommittee = /organizing committee/i.test(roleBlob);
  const hasPartner = /partner|ai/i.test(roleBlob);

  let archetype = 'LUMINOUS CREATOR';
  let tribute = `Illuminating MAD STARS with creative light since ${firstYear}.`;

  if (hasCommittee) {
    archetype = 'ARCHITECT OF THE STARS';
    tribute = `${years.length} years crafting the stage where global creativity shines in Busan.`;
  } else if (hasWinner && hasJury && hasSpeaker) {
    archetype = 'CONSTELLATION ICON';
    tribute = `From celebrated honoree to stage & jury — ${span} years shaping MAD STARS.`;
  } else if (hasSpeaker && hasJury) {
    archetype = 'VISIONARY VOICE & JURY';
    tribute = `${span} years inspiring audiences and judging creative excellence since ${firstYear}.`;
  } else if (hasWinner && hasJury) {
    archetype = 'HONORED BENCHMARK';
    tribute = `From winning on the Busan stage to defining the next standard of creativity.`;
  } else if (hasWinner) {
    archetype = 'AWARD-WINNING STAR';
    tribute = `Recognized for breakthrough creativity — shining in your own light since ${firstYear}.`;
  } else if (hasPartner) {
    archetype = 'FUTURE PIONEER';
    tribute = `Bridging creativity and AI innovation for the next 20 years of MAD STARS.`;
  } else if (hasJury) {
    archetype = 'GUARDIAN OF CRAFT';
    tribute = `Guiding creative excellence across ${years.length} edition${years.length > 1 ? 's' : ''} of MAD STARS.`;
  } else if (hasSpeaker) {
    archetype = 'STAGE LUMINARY';
    tribute = `Sharing ideas that sparked new creative directions at MAD STARS since ${firstYear}.`;
  }

  // Deterministic numeric star index for "Your Light on the 20th Trophy"
  const numericSeed = personId.replace(/\D/g, '') || '10042';
  const starNumber = `#${Number(numericSeed).toLocaleString('en-US')}`;

  return {
    personId,
    starNumber,
    archetype,
    tribute,
    firstYear,
    lastYear,
    span,
    years,
    groupedCount: grouped.length,
    spectrum,
  };
}
