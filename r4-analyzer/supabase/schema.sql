-- R4 Showdown DFS Analyzer - Database Schema
-- Run this in Supabase SQL Editor to set up all tables

CREATE TABLE IF NOT EXISTS slates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament TEXT NOT NULL,
  course TEXT,
  date DATE NOT NULL,
  round INTEGER DEFAULT 4,
  contest_type TEXT,
  contest_id TEXT,
  total_entries INTEGER,
  weather_notes TEXT,
  strategy_notes TEXT,
  slate_type TEXT,
  avg_r4_score NUMERIC,
  under_par_pct NUMERIC,
  big_rounds INTEGER,
  leader_gap INTEGER,
  cluster_score INTEGER,
  top10_count INTEGER,
  top20_count INTEGER,
  weather_split_significant BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  metadata JSONB
);

CREATE TABLE IF NOT EXISTS slate_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slate_id UUID REFERENCES slates(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  dg_id INTEGER,
  dk_salary INTEGER,
  tee_time TEXT,
  tee_time_minutes INTEGER,

  -- R3 entering data
  r3_position TEXT,
  r3_position_num INTEGER,
  r3_score INTEGER,
  r3_today INTEGER,
  r3_sg_total NUMERIC,
  r3_sg_putt NUMERIC,
  r3_sg_arg NUMERIC,
  r3_sg_app NUMERIC,
  r3_sg_ott NUMERIC,
  r3_sg_t2g NUMERIC,
  r3_sg_bs NUMERIC,
  r3_gir NUMERIC,
  r3_accuracy NUMERIC,
  r3_distance NUMERIC,

  -- Projections
  my_projection NUMERIC,
  etr_projection NUMERIC,
  dg_projection NUMERIC,
  pre_contest_ownership NUMERIC,

  -- R4 actuals
  actual_dk_points NUMERIC,
  actual_ownership NUMERIC,
  r4_score INTEGER,
  r4_sg_total NUMERIC,
  r4_sg_putt NUMERIC,
  r4_sg_app NUMERIC,
  r4_sg_ott NUMERIC,
  r4_sg_t2g NUMERIC,
  r4_sg_bs NUMERIC,
  r4_final_position TEXT,

  -- Computed
  dk_per_1k NUMERIC GENERATED ALWAYS AS (actual_dk_points / NULLIF(dk_salary / 1000.0, 0)) STORED,
  leverage_score NUMERIC GENERATED ALWAYS AS (actual_dk_points * (1 - COALESCE(actual_ownership, 0) / 100.0)) STORED,

  -- All-rounds data (JSONB for flexibility)
  all_rounds JSONB,

  UNIQUE(slate_id, player_name)
);

CREATE TABLE IF NOT EXISTS slate_lineups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slate_id UUID REFERENCES slates(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL,
  entry_name TEXT,
  entry_id TEXT,
  total_points NUMERIC,
  players TEXT[],
  lb_count INTEGER,
  top6_count INTEGER,
  t20_count INTEGER,
  off_board_count INTEGER,
  total_salary INTEGER,
  sum_ownership NUMERIC,
  avg_ownership NUMERIC,
  UNIQUE(slate_id, rank, entry_id)
);

CREATE TABLE IF NOT EXISTS slate_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slate_id UUID REFERENCES slates(id) ON DELETE CASCADE,
  analysis_type TEXT,
  analysis_json JSONB,
  narrative TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cross_slate_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_type TEXT,
  data JSONB,
  narrative TEXT,
  slate_count INTEGER,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tracked_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  screen_name TEXT NOT NULL UNIQUE,
  is_manual BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_slate_players_slate_id ON slate_players(slate_id);
CREATE INDEX IF NOT EXISTS idx_slate_players_player_name ON slate_players(player_name);
CREATE INDEX IF NOT EXISTS idx_slate_lineups_slate_id ON slate_lineups(slate_id);
CREATE INDEX IF NOT EXISTS idx_slate_analysis_slate_id ON slate_analysis(slate_id);
CREATE INDEX IF NOT EXISTS idx_slates_date ON slates(date);
CREATE INDEX IF NOT EXISTS idx_slates_tournament ON slates(tournament);
