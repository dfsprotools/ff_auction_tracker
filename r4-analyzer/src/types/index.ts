// Core database types matching the Supabase schema

export interface Slate {
  id: string;
  tournament: string;
  course: string | null;
  date: string;
  round: number;
  contest_type: string | null;
  contest_id: string | null;
  total_entries: number | null;
  weather_notes: string | null;
  strategy_notes: string | null;
  slate_type: string | null; // 'birdiefest' | 'moderate' | 'grind' | 'brutal'
  avg_r4_score: number | null;
  under_par_pct: number | null;
  big_rounds: number | null;
  leader_gap: number | null;
  cluster_score: number | null;
  top10_count: number | null;
  top20_count: number | null;
  weather_split_significant: boolean;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

export interface SlatePlayer {
  id: string;
  slate_id: string;
  player_name: string;
  dg_id: number | null;
  dk_salary: number | null;
  tee_time: string | null;
  tee_time_minutes: number | null;

  // R3 entering data
  r3_position: string | null;
  r3_position_num: number | null;
  r3_score: number | null;
  r3_today: number | null;
  r3_sg_total: number | null;
  r3_sg_putt: number | null;
  r3_sg_arg: number | null;
  r3_sg_app: number | null;
  r3_sg_ott: number | null;
  r3_sg_t2g: number | null;
  r3_sg_bs: number | null;
  r3_gir: number | null;
  r3_accuracy: number | null;
  r3_distance: number | null;

  // Projections
  my_projection: number | null;
  etr_projection: number | null;
  dg_projection: number | null;
  pre_contest_ownership: number | null;

  // R4 actuals
  actual_dk_points: number | null;
  actual_ownership: number | null;
  r4_score: number | null;
  r4_sg_total: number | null;
  r4_sg_putt: number | null;
  r4_sg_app: number | null;
  r4_sg_ott: number | null;
  r4_sg_t2g: number | null;
  r4_sg_bs: number | null;
  r4_final_position: string | null;

  // Computed (generated columns in DB)
  dk_per_1k: number | null;
  leverage_score: number | null;

  // All-rounds data
  all_rounds: Record<string, unknown> | null;
}

export interface SlateLineup {
  id: string;
  slate_id: string;
  rank: number;
  entry_name: string | null;
  entry_id: string | null;
  total_points: number | null;
  players: string[];
  lb_count: number | null;
  top6_count: number | null;
  t20_count: number | null;
  off_board_count: number | null;
  total_salary: number | null;
  sum_ownership: number | null;
  avg_ownership: number | null;
}

export interface SlateAnalysis {
  id: string;
  slate_id: string;
  analysis_type: string | null;
  analysis_json: Record<string, unknown> | null;
  narrative: string | null;
  created_at: string;
}

export interface CrossSlateInsight {
  id: string;
  insight_type: string | null;
  data: Record<string, unknown> | null;
  narrative: string | null;
  slate_count: number | null;
  updated_at: string;
}

// Analysis result types
export interface SGPredictors {
  sg_t2g_corr_dk: number;
  sg_bs_corr_dk: number;
  sg_putt_corr_dk: number;
  sg_app_corr_dk: number;
  sg_ott_corr_dk: number;
  gir_corr_dk: number;
  r3_pos_corr_dk: number;
}

export interface SGPersistence {
  sg_total: number;
  sg_putt: number;
  sg_app: number;
  sg_ott: number;
  sg_bs: number;
  sg_t2g: number;
}

export interface ProjectionAccuracy {
  mae: number;
  rmse?: number;
  corr: number;
  bias?: number;
}

export interface ConstructionProfile {
  lb_count: number;
  top6_count?: number;
  t20_count?: number;
  off_board_count?: number;
  sum_ownership: number;
  avg_ownership?: number;
  total_salary?: number;
}

export interface OwnershipTier {
  tier: string;
  range: string;
  count: number;
  avg_dk_points: number;
  avg_leverage: number;
  hit_rate: number; // % that scored above median
}

export interface ComebackerProfile {
  player_name: string;
  r3_position: string;
  r3_position_num: number;
  actual_dk_points: number;
  actual_ownership: number;
  dk_salary: number;
  r3_sg_total: number | null;
  r3_sg_t2g: number | null;
  r3_sg_bs: number | null;
  leverage_score: number;
}

export interface SlateFullAnalysis {
  slate: Slate;
  sg_predictors: SGPredictors;
  sg_persistence: SGPersistence;
  projection_accuracy: {
    user: ProjectionAccuracy;
    etr: ProjectionAccuracy;
    dg: ProjectionAccuracy;
  };
  winning_construction: ConstructionProfile;
  ownership_tiers: OwnershipTier[];
  comebackers: ComebackerProfile[];
  smash_profile: Record<string, unknown>;
  tee_time_splits: Record<string, unknown>;
}

// DataGolf API types
export interface DGEvent {
  event_id: string;
  event_name: string;
  calendar_year: number;
  course: string;
  date: string;
}

export interface DGRoundData {
  player_name: string;
  dg_id: number;
  round_num: number;
  course_name: string;
  course_par: number;
  round_score: number;
  sg_total: number | null;
  sg_putt: number | null;
  sg_arg: number | null;
  sg_app: number | null;
  sg_ott: number | null;
  sg_t2g: number | null;
  driving_dist: number | null;
  driving_acc: number | null;
  gir: number | null;
  scrambling: number | null;
  prox_fw: number | null;
  prox_rgh: number | null;
  great_shots: number | null;
  poor_shots: number | null;
  start_time: string | null;
  start_hole: number | null;
  fin_text: string | null;
}

// Parsed CSV types
export interface ParsedDKContest {
  lineups: ParsedLineup[];
  playerMap: Record<string, { actual_ownership: number; actual_dk_points: number }>;
}

export interface ParsedLineup {
  rank: number;
  entryId: string;
  entryName: string;
  points: number;
  players: string[];
}

export interface ParsedETRProjection {
  golfer: string;
  tee_time: string;
  salary: number;
  points: number;
  value: number;
  ownership: number;
  current_score: number;
  finish_points: number;
  id: string;
}
