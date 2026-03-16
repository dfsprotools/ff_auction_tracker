-- R4 Showdown DFS Analyzer - MySQL Database Schema
-- Run this in Hostinger's phpMyAdmin or MySQL console

CREATE TABLE IF NOT EXISTS slates (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  tournament VARCHAR(255) NOT NULL,
  course VARCHAR(255),
  date DATE NOT NULL,
  round INT DEFAULT 4,
  contest_type VARCHAR(50),
  contest_id VARCHAR(100),
  total_entries INT,
  weather_notes TEXT,
  strategy_notes TEXT,
  slate_type VARCHAR(20),
  avg_r4_score DECIMAL(6,3),
  under_par_pct DECIMAL(5,3),
  big_rounds INT,
  leader_gap INT,
  cluster_score INT,
  top10_count INT,
  top20_count INT,
  weather_split_significant TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  metadata JSON,
  INDEX idx_slates_date (date),
  INDEX idx_slates_tournament (tournament)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS slate_players (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  slate_id CHAR(36) NOT NULL,
  player_name VARCHAR(255) NOT NULL,
  dg_id INT,
  dk_salary INT,
  tee_time VARCHAR(20),
  tee_time_minutes INT,

  -- R3 entering data
  r3_position VARCHAR(10),
  r3_position_num INT,
  r3_score INT,
  r3_today INT,
  r3_sg_total DECIMAL(6,3),
  r3_sg_putt DECIMAL(6,3),
  r3_sg_arg DECIMAL(6,3),
  r3_sg_app DECIMAL(6,3),
  r3_sg_ott DECIMAL(6,3),
  r3_sg_t2g DECIMAL(6,3),
  r3_sg_bs DECIMAL(6,3),
  r3_gir DECIMAL(6,3),
  r3_accuracy DECIMAL(6,3),
  r3_distance DECIMAL(6,3),

  -- Projections
  my_projection DECIMAL(8,3),
  etr_projection DECIMAL(8,3),
  dg_projection DECIMAL(8,3),
  pre_contest_ownership DECIMAL(6,3),

  -- R4 actuals
  actual_dk_points DECIMAL(8,3),
  actual_ownership DECIMAL(6,3),
  r4_score INT,
  r4_sg_total DECIMAL(6,3),
  r4_sg_putt DECIMAL(6,3),
  r4_sg_app DECIMAL(6,3),
  r4_sg_ott DECIMAL(6,3),
  r4_sg_t2g DECIMAL(6,3),
  r4_sg_bs DECIMAL(6,3),
  r4_final_position VARCHAR(10),

  -- Computed (virtual generated columns)
  dk_per_1k DECIMAL(8,3) GENERATED ALWAYS AS (actual_dk_points / NULLIF(dk_salary / 1000.0, 0)) STORED,
  leverage_score DECIMAL(8,3) GENERATED ALWAYS AS (actual_dk_points * (1 - COALESCE(actual_ownership, 0) / 100.0)) STORED,

  -- All-rounds data
  all_rounds JSON,

  UNIQUE KEY uk_slate_player (slate_id, player_name),
  INDEX idx_sp_slate_id (slate_id),
  INDEX idx_sp_player_name (player_name),
  FOREIGN KEY (slate_id) REFERENCES slates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS slate_lineups (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  slate_id CHAR(36) NOT NULL,
  `rank` INT NOT NULL,
  entry_name VARCHAR(255),
  entry_id VARCHAR(100),
  total_points DECIMAL(10,5),
  players JSON,
  lb_count INT,
  top6_count INT,
  t20_count INT,
  off_board_count INT,
  total_salary INT,
  sum_ownership DECIMAL(8,3),
  avg_ownership DECIMAL(8,3),
  UNIQUE KEY uk_lineup (slate_id, `rank`, entry_id),
  INDEX idx_sl_slate_id (slate_id),
  FOREIGN KEY (slate_id) REFERENCES slates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS slate_analysis (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  slate_id CHAR(36) NOT NULL,
  analysis_type VARCHAR(50),
  analysis_json JSON,
  narrative TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sa_slate_id (slate_id),
  FOREIGN KEY (slate_id) REFERENCES slates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cross_slate_insights (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  insight_type VARCHAR(50),
  data JSON,
  narrative TEXT,
  slate_count INT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tracked_players (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  screen_name VARCHAR(255) NOT NULL UNIQUE,
  is_manual TINYINT(1) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
