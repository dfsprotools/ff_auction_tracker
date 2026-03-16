import Papa from 'papaparse';
import type { ParsedDKContest, ParsedLineup, ParsedETRProjection } from '@/types';

/**
 * Parse DraftKings Contest CSV
 * Format: Dual-table CSV. Left side = lineup standings, right side = player roster.
 * Headers: Rank,EntryId,EntryName,TimeRemaining,Points,Lineup,,Player,Roster Position,%Drafted,FPTS
 */
export function parseDKContest(text: string): ParsedDKContest {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  const rows = result.data;
  const lineups: ParsedLineup[] = [];
  const playerMap: Record<string, { actual_ownership: number; actual_dk_points: number }> = {};
  const seenEntries = new Set<string>();

  for (const row of rows) {
    // Right side: player roster
    const playerName = row['Player'] || '';
    if (playerName) {
      playerMap[playerName] = {
        actual_ownership: parseFloat((row['%Drafted'] || '').replace('%', '')) || 0,
        actual_dk_points: parseFloat(row['FPTS'] || '0') || 0,
      };
    }

    // Left side: lineups (deduplicate by EntryId)
    const rank = parseInt(row['Rank'] || '0');
    const entryId = row['EntryId'] || '';
    const lineupStr = row['Lineup'] || '';
    if (rank > 0 && lineupStr && entryId && !seenEntries.has(entryId)) {
      seenEntries.add(entryId);
      const players = lineupStr
        .split(/\s+G\s+/)
        .map((s: string) => s.replace(/^G\s+/, '').trim())
        .filter(Boolean);
      lineups.push({
        rank,
        entryId,
        entryName: row['EntryName'] || '',
        points: parseFloat(row['Points'] || '0'),
        players,
      });
    }
  }

  return {
    lineups: lineups.sort((a, b) => a.rank - b.rank),
    playerMap,
  };
}

/**
 * Parse ETR Projections CSV
 * Headers: Golfer,Tee Time,Salary,Points,Value,Ownership,Current Score,Finish Points,id
 */
export function parseETRProjections(text: string): ParsedETRProjection[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  return result.data.map((row) => ({
    golfer: (row['Golfer'] || '').replace(/^"|"$/g, ''),
    tee_time: (row['Tee Time'] || '').replace(/^"|"$/g, ''),
    salary: parseInt((row['Salary'] || '0').replace(/[$",]/g, '')) || 0,
    points: parseFloat((row['Points'] || '0').replace(/"/g, '')) || 0,
    value: parseFloat((row['Value'] || '0').replace(/"/g, '')) || 0,
    ownership: parseFloat((row['Ownership'] || '0').replace(/[%"]/g, '')) || 0,
    current_score: parseInt((row['Current Score'] || '0').replace(/"/g, '')) || 0,
    finish_points: parseFloat((row['Finish Points'] || '0').replace(/"/g, '')) || 0,
    id: (row['id'] || '').replace(/"/g, ''),
  })).filter((p) => p.golfer.length > 0);
}

/**
 * Convert tee time string (e.g., "12:16") to minutes from midnight for sorting
 */
export function teeTimeToMinutes(teeTime: string): number {
  const match = teeTime.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  // Assume PM for golf tee times (typically between 7am and 3pm)
  // If hour is less than 7, it's likely PM
  if (hours < 7) hours += 12;
  return hours * 60 + minutes;
}
