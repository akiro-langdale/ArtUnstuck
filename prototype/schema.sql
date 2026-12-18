-- Initial migration. Enable foreign keys on every connection.
PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;
CREATE TABLE exercises (
  id TEXT NOT NULL,
  rev INTEGER NOT NULL CHECK (rev > 0),
  need TEXT NOT NULL CHECK (need IN ('blank','ideas','energy','references','routine','work')),
  minutes INTEGER NOT NULL CHECK (minutes IN (2,5,15)),
  body TEXT NOT NULL CHECK (json_valid(body) AND json_type(body)='object'
    AND coalesce(json_type(body,'$.steps')='array' AND json_array_length(body,'$.steps')=3,0)),
  current INTEGER NOT NULL DEFAULT 1 CHECK(current IN (0,1)),
  PRIMARY KEY(id,rev)
) STRICT;
CREATE UNIQUE INDEX one_current ON exercises(id) WHERE current=1;

CREATE TABLE preferences (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  mode TEXT NOT NULL CHECK(mode IN ('guided','free','challenge')),
  keep_history INTEGER NOT NULL CHECK(keep_history IN (0,1)),
  timer_visible INTEGER NOT NULL CHECK(timer_visible IN (0,1))
) STRICT;
INSERT INTO preferences VALUES (1,'guided',1,1);

CREATE TABLE favorites (
  exercise_id TEXT PRIMARY KEY,
  rev INTEGER NOT NULL,
  FOREIGN KEY(exercise_id,rev) REFERENCES exercises(id,rev)
) STRICT;

-- Timestamps use Unix milliseconds. A NULL outcome on a completed session means the question was skipped.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL,
  rev INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('guided','free','challenge')),
  phase TEXT NOT NULL CHECK(phase IN ('active','reflection','done')),
  step INTEGER NOT NULL CHECK(step BETWEEN 0 AND 2),
  started_ms INTEGER NOT NULL,
  ended_ms INTEGER,
  remaining_ms INTEGER NOT NULL CHECK(remaining_ms BETWEEN 0 AND 900000),
  deadline_ms INTEGER,
  outcome TEXT CHECK(outcome IN ('continuing','sketched','no')),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=400),
  FOREIGN KEY(exercise_id,rev) REFERENCES exercises(id,rev),
  CHECK ((phase='done')=(ended_ms IS NOT NULL)),
  CHECK (outcome IS NULL OR phase='done'),
  CHECK (deadline_ms IS NULL OR phase='active')
) STRICT;
CREATE UNIQUE INDEX one_draft ON sessions((1)) WHERE phase<>'done';
CREATE INDEX journal ON sessions(ended_ms DESC) WHERE phase='done';
PRAGMA user_version=1;
COMMIT;
