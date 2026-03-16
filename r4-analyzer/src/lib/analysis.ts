import type {
  SlatePlayer,
  SlateLineup,
  SGPredictors,
  SGPersistence,
  ProjectionAccuracy,
  ConstructionProfile,
  OwnershipTier,
  ComebackerProfile,
} from '@/types';

// ---- Utility Functions ----

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stddev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / (arr.length - 1));
}

/**
 * Pearson correlation coefficient
 */
function correlation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i] - mx;
    const b = y[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? 0 : num / denom;
}

function mae(predicted: number[], actual: number[]): number {
  const n = Math.min(predicted.length, actual.length);
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(predicted[i] - actual[i]);
  return sum / n;
}

function rmse(predicted: number[], actual: number[]): number {
  const n = Math.min(predicted.length, actual.length);
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (predicted[i] - actual[i]) ** 2;
  return Math.sqrt(sum / n);
}

function round2(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// ---- Slate Classification ----

export function classifySlate(avgScore: number, underParPct: number): string {
  if (avgScore <= -3.5 && underParPct >= 0.8) return 'birdiefest';
  if (avgScore >= -0.5 || underParPct < 0.5) return 'brutal';
  if (avgScore >= -1.5 || underParPct < 0.6) return 'grind';
  return 'moderate';
}

// ---- SG Predictors: R3 SG → R4 DK Points ----

export function computeSGPredictors(players: SlatePlayer[]): SGPredictors {
  const valid = players.filter(
    (p) => p.actual_dk_points != null && p.actual_dk_points > 0
  );
  const dk = valid.map((p) => p.actual_dk_points!);

  const getCorr = (field: keyof SlatePlayer) => {
    const pairs = valid.filter((p) => p[field] != null);
    if (pairs.length < 5) return 0;
    return round2(correlation(pairs.map((p) => p[field] as number), pairs.map((p) => p.actual_dk_points!)));
  };

  return {
    sg_t2g_corr_dk: getCorr('r3_sg_t2g'),
    sg_bs_corr_dk: getCorr('r3_sg_bs'),
    sg_putt_corr_dk: getCorr('r3_sg_putt'),
    sg_app_corr_dk: getCorr('r3_sg_app'),
    sg_ott_corr_dk: getCorr('r3_sg_ott'),
    gir_corr_dk: getCorr('r3_gir'),
    r3_pos_corr_dk: getCorr('r3_position_num'),
  };
}

// ---- SG Persistence: R3 → R4 SG correlation ----

export function computeSGPersistence(players: SlatePlayer[]): SGPersistence {
  const getCorr = (r3Field: keyof SlatePlayer, r4Field: keyof SlatePlayer) => {
    const pairs = players.filter((p) => p[r3Field] != null && p[r4Field] != null);
    if (pairs.length < 5) return 0;
    return round2(
      correlation(
        pairs.map((p) => p[r3Field] as number),
        pairs.map((p) => p[r4Field] as number)
      )
    );
  };

  return {
    sg_total: getCorr('r3_sg_total', 'r4_sg_total'),
    sg_putt: getCorr('r3_sg_putt', 'r4_sg_putt'),
    sg_app: getCorr('r3_sg_app', 'r4_sg_app'),
    sg_ott: getCorr('r3_sg_ott', 'r4_sg_ott'),
    sg_bs: getCorr('r3_sg_bs', 'r4_sg_bs'),
    sg_t2g: getCorr('r3_sg_t2g', 'r4_sg_t2g'),
  };
}

// ---- Projection Accuracy ----

export function computeProjectionAccuracy(
  players: SlatePlayer[]
): { user: ProjectionAccuracy; etr: ProjectionAccuracy; dg: ProjectionAccuracy } {
  const computeForSource = (projField: keyof SlatePlayer): ProjectionAccuracy => {
    const pairs = players.filter(
      (p) => p[projField] != null && p.actual_dk_points != null
    );
    if (pairs.length < 5) return { mae: 0, rmse: 0, corr: 0, bias: 0 };
    const pred = pairs.map((p) => p[projField] as number);
    const actual = pairs.map((p) => p.actual_dk_points!);
    return {
      mae: round2(mae(pred, actual)),
      rmse: round2(rmse(pred, actual)),
      corr: round2(correlation(pred, actual)),
      bias: round2(mean(pred) - mean(actual)),
    };
  };

  return {
    user: computeForSource('my_projection'),
    etr: computeForSource('etr_projection'),
    dg: computeForSource('dg_projection'),
  };
}

// ---- Ownership Tiers ----

export function computeOwnershipTiers(players: SlatePlayer[]): OwnershipTier[] {
  const valid = players.filter((p) => p.actual_ownership != null && p.actual_dk_points != null);
  if (valid.length === 0) return [];

  const medianDK = [...valid].sort((a, b) => a.actual_dk_points! - b.actual_dk_points!)[Math.floor(valid.length / 2)]?.actual_dk_points ?? 0;

  const tiers = [
    { tier: 'Chalk', range: '30%+', min: 30, max: 100 },
    { tier: 'Popular', range: '15-30%', min: 15, max: 30 },
    { tier: 'Moderate', range: '5-15%', min: 5, max: 15 },
    { tier: 'Low', range: '1-5%', min: 1, max: 5 },
    { tier: 'Contrarian', range: '<1%', min: 0, max: 1 },
  ];

  return tiers.map(({ tier, range, min, max }) => {
    const inTier = valid.filter(
      (p) => p.actual_ownership! >= min && p.actual_ownership! < max
    );
    const avgDK = mean(inTier.map((p) => p.actual_dk_points!));
    const avgLev = mean(
      inTier.map((p) => (p.actual_dk_points! * (1 - (p.actual_ownership ?? 0) / 100)))
    );
    const hits = inTier.filter((p) => p.actual_dk_points! >= medianDK).length;
    return {
      tier,
      range,
      count: inTier.length,
      avg_dk_points: round2(avgDK),
      avg_leverage: round2(avgLev),
      hit_rate: inTier.length > 0 ? round2(hits / inTier.length) : 0,
    };
  });
}

// ---- Top Lineup Construction ----

export function computeWinningConstruction(
  lineups: SlateLineup[],
  players: SlatePlayer[],
  topN = 10
): ConstructionProfile {
  const topLineups = lineups.slice(0, topN);
  if (topLineups.length === 0) {
    return { lb_count: 0, top6_count: 0, sum_ownership: 0 };
  }

  // Build R3 position map
  const posMap = new Map<string, number>();
  for (const p of players) {
    if (p.r3_position_num != null) {
      posMap.set(p.player_name, p.r3_position_num);
    }
  }

  // Build ownership map
  const ownMap = new Map<string, number>();
  for (const p of players) {
    if (p.actual_ownership != null) {
      ownMap.set(p.player_name, p.actual_ownership);
    }
  }

  const constructions = topLineups.map((lu) => {
    const playerPositions = lu.players.map((name) => posMap.get(name) ?? 99);
    const lbCount = playerPositions.filter((pos) => pos <= 10).length;
    const top6Count = playerPositions.filter((pos) => pos <= 6).length;
    const t20Count = playerPositions.filter((pos) => pos <= 20).length;
    const offBoard = playerPositions.filter((pos) => pos > 40).length;
    const sumOwn = lu.players.reduce((sum, name) => sum + (ownMap.get(name) ?? 0), 0);
    return { lbCount, top6Count, t20Count, offBoard, sumOwn, salary: lu.total_salary ?? 0 };
  });

  return {
    lb_count: round2(mean(constructions.map((c) => c.lbCount))),
    top6_count: round2(mean(constructions.map((c) => c.top6Count))),
    t20_count: round2(mean(constructions.map((c) => c.t20Count))),
    off_board_count: round2(mean(constructions.map((c) => c.offBoard))),
    sum_ownership: round2(mean(constructions.map((c) => c.sumOwn))),
    avg_ownership: round2(mean(constructions.map((c) => c.sumOwn / 6))),
    total_salary: round2(mean(constructions.map((c) => c.salary))),
  };
}

// ---- Comebacker Identification ----

export function findComebackers(players: SlatePlayer[]): ComebackerProfile[] {
  const valid = players.filter(
    (p) => p.actual_dk_points != null && p.r3_position_num != null
  );
  if (valid.length === 0) return [];

  // Top 25% DK points threshold
  const sorted = [...valid].sort((a, b) => b.actual_dk_points! - a.actual_dk_points!);
  const threshold = sorted[Math.floor(sorted.length * 0.25)]?.actual_dk_points ?? 0;

  // Comebackers: T15+ who hit top-25% DK
  return valid
    .filter((p) => p.r3_position_num! >= 15 && p.actual_dk_points! >= threshold)
    .map((p) => ({
      player_name: p.player_name,
      r3_position: p.r3_position ?? `T${p.r3_position_num}`,
      r3_position_num: p.r3_position_num!,
      actual_dk_points: p.actual_dk_points!,
      actual_ownership: p.actual_ownership ?? 0,
      dk_salary: p.dk_salary ?? 0,
      r3_sg_total: p.r3_sg_total,
      r3_sg_t2g: p.r3_sg_t2g,
      r3_sg_bs: p.r3_sg_bs,
      leverage_score: p.actual_dk_points! * (1 - (p.actual_ownership ?? 0) / 100),
    }))
    .sort((a, b) => b.leverage_score - a.leverage_score);
}

// ---- Smash Play Profile ----

export function computeSmashProfile(players: SlatePlayer[]): Record<string, unknown> {
  const valid = players.filter((p) => p.actual_dk_points != null);
  if (valid.length < 10) return {};

  const sorted = [...valid].sort((a, b) => b.actual_dk_points! - a.actual_dk_points!);
  const top15 = sorted.slice(0, 15);
  const rest = sorted.slice(15);

  const compare = (field: keyof SlatePlayer) => {
    const topVals = top15.filter((p) => p[field] != null).map((p) => p[field] as number);
    const restVals = rest.filter((p) => p[field] != null).map((p) => p[field] as number);
    return {
      top15_avg: round2(mean(topVals)),
      rest_avg: round2(mean(restVals)),
      diff: round2(mean(topVals) - mean(restVals)),
    };
  };

  return {
    r3_sg_total: compare('r3_sg_total'),
    r3_sg_t2g: compare('r3_sg_t2g'),
    r3_sg_bs: compare('r3_sg_bs'),
    r3_sg_putt: compare('r3_sg_putt'),
    r3_sg_app: compare('r3_sg_app'),
    r3_sg_ott: compare('r3_sg_ott'),
    r3_position_num: compare('r3_position_num'),
    dk_salary: compare('dk_salary'),
    actual_ownership: compare('actual_ownership'),
  };
}

// ---- Tee Time Splits ----

export function computeTeeTimeSplits(players: SlatePlayer[]): Record<string, unknown> {
  const valid = players.filter(
    (p) => p.tee_time_minutes != null && p.actual_dk_points != null
  );
  if (valid.length < 6) return {};

  const sorted = [...valid].sort((a, b) => a.tee_time_minutes! - b.tee_time_minutes!);
  const third = Math.ceil(sorted.length / 3);

  const groups = [
    { label: 'Early', players: sorted.slice(0, third) },
    { label: 'Mid', players: sorted.slice(third, third * 2) },
    { label: 'Late', players: sorted.slice(third * 2) },
  ];

  return {
    groups: groups.map((g) => ({
      label: g.label,
      count: g.players.length,
      avg_dk_points: round2(mean(g.players.map((p) => p.actual_dk_points!))),
      avg_r4_score: round2(mean(g.players.filter((p) => p.r4_score != null).map((p) => p.r4_score!))),
      time_range: `${g.players[0]?.tee_time ?? '?'} - ${g.players[g.players.length - 1]?.tee_time ?? '?'}`,
    })),
    weather_split_detected:
      Math.abs(
        mean(groups[0].players.map((p) => p.actual_dk_points!)) -
        mean(groups[2].players.map((p) => p.actual_dk_points!))
      ) > 10,
  };
}

// ---- Slate Summary Stats ----

export function computeSlateStats(players: SlatePlayer[]) {
  const valid = players.filter((p) => p.r4_score != null);
  if (valid.length === 0) {
    return { avg_r4_score: 0, under_par_pct: 0, big_rounds: 0 };
  }

  const scores = valid.map((p) => p.r4_score!);
  const avgScore = mean(scores);
  const underPar = scores.filter((s) => s < 0).length;
  // Big rounds: 5-under or better
  const bigRounds = scores.filter((s) => s <= -5).length;

  return {
    avg_r4_score: round2(avgScore),
    under_par_pct: round2(underPar / scores.length),
    big_rounds: bigRounds,
  };
}

// ---- Leaderboard Analysis ----

export function computeLeaderboardAnalysis(players: SlatePlayer[]) {
  const valid = players.filter(
    (p) => p.r3_position_num != null && p.actual_dk_points != null
  );
  if (valid.length === 0) return {};

  const buckets = [
    { label: 'Leader (T1)', min: 1, max: 1 },
    { label: 'T2-T5', min: 2, max: 5 },
    { label: 'T6-T10', min: 6, max: 10 },
    { label: 'T11-T20', min: 11, max: 20 },
    { label: 'T21-T30', min: 21, max: 30 },
    { label: 'T31-T40', min: 31, max: 40 },
    { label: 'T41+', min: 41, max: 999 },
  ];

  return {
    buckets: buckets.map((b) => {
      const inBucket = valid.filter(
        (p) => p.r3_position_num! >= b.min && p.r3_position_num! <= b.max
      );
      return {
        label: b.label,
        count: inBucket.length,
        avg_dk_points: round2(mean(inBucket.map((p) => p.actual_dk_points!))),
        avg_ownership: round2(mean(inBucket.map((p) => p.actual_ownership ?? 0))),
      };
    }),
  };
}

// ---- Player Frequency in Top Lineups ----

export function computePlayerFrequency(
  lineups: SlateLineup[],
  topN = 10
): { player_name: string; count: number; pct: number }[] {
  const topLineups = lineups.slice(0, topN);
  const freq = new Map<string, number>();
  for (const lu of topLineups) {
    for (const name of lu.players) {
      freq.set(name, (freq.get(name) ?? 0) + 1);
    }
  }
  return [...freq.entries()]
    .map(([player_name, count]) => ({
      player_name,
      count,
      pct: round2(count / topN),
    }))
    .sort((a, b) => b.count - a.count);
}

// ---- Value Analysis ----

export function computeValueAnalysis(players: SlatePlayer[]) {
  const valid = players.filter(
    (p) => p.actual_dk_points != null && p.dk_salary != null && p.dk_salary > 0
  );

  return valid
    .map((p) => ({
      player_name: p.player_name,
      dk_salary: p.dk_salary!,
      actual_dk_points: p.actual_dk_points!,
      dk_per_1k: round2(p.actual_dk_points! / (p.dk_salary! / 1000)),
      actual_ownership: p.actual_ownership ?? 0,
      leverage_score: round2(p.actual_dk_points! * (1 - (p.actual_ownership ?? 0) / 100)),
    }))
    .sort((a, b) => b.leverage_score - a.leverage_score);
}

// ---- Full Slate Analysis ----

export function runFullAnalysis(
  players: SlatePlayer[],
  lineups: SlateLineup[]
) {
  const slateStats = computeSlateStats(players);
  const slateType = classifySlate(slateStats.avg_r4_score, slateStats.under_par_pct);

  return {
    slate_stats: { ...slateStats, slate_type: slateType },
    sg_predictors: computeSGPredictors(players),
    sg_persistence: computeSGPersistence(players),
    projection_accuracy: computeProjectionAccuracy(players),
    ownership_tiers: computeOwnershipTiers(players),
    winning_construction: computeWinningConstruction(lineups, players),
    comebackers: findComebackers(players),
    smash_profile: computeSmashProfile(players),
    tee_time_splits: computeTeeTimeSplits(players),
    leaderboard_analysis: computeLeaderboardAnalysis(players),
    player_frequency: computePlayerFrequency(lineups),
    value_analysis: computeValueAnalysis(players),
  };
}
