-- #2782 Track A-2: public D1 tables only; additive migration.
CREATE TABLE IF NOT EXISTS company_universe_v4 (
  cik TEXT PRIMARY KEY,
  ticker TEXT NOT NULL,
  company_name TEXT NOT NULL,
  sic TEXT,
  sector_code TEXT,
  exchange TEXT,
  profile_type TEXT NOT NULL,          -- 'GENERAL' | 'EXCLUDED'
  exclude_reason TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_scores_v4 (
  as_of_date TEXT NOT NULL,
  cik TEXT NOT NULL,
  engine_version TEXT NOT NULL,        -- 'v4.0.0'
  status TEXT NOT NULL,                -- 'READY' | 'PARTIAL' | 'MISSING' | 'EXCLUDED'
  coverage_level TEXT NOT NULL,        -- 'HIGH' | 'MEDIUM' | 'LOW' (UI: 충분/일부 결측)
  peer_group_label TEXT NOT NULL,      -- 섹터명 또는 '전체 일반기업 비교'
  peer_fallback INTEGER NOT NULL,      -- 0 | 1
  final_score REAL,                    -- 생존 필터 적용 후 최종 점수 (0~100)
  raw_rank_pct REAL,                   -- 전체 일반 기업 내 단면 백분위 (0~100)
  survival_grade TEXT NOT NULL,        -- 'Normal' | 'Caution' | 'Danger' | 'Severe' | 'Excluded'
  axis_g REAL, axis_p REAL, axis_c REAL, axis_q REAL,
  axis_s REAL, axis_v REAL, axis_r REAL,
  red_flag_summaries_json TEXT,        -- 사용자용 요약 사유 배열 (임계값/캡 숫자/내부 코드 미포함)
  sec_public_facts_json TEXT,          -- 순수 SEC EDGAR 10-K/10-Q 공개 재무 팩트만 포함 (주가 역산 불가)
  PRIMARY KEY (as_of_date, cik, engine_version)
);
