-- Keep all previous migrations unchanged for already installed workspaces.
-- SQLite requires a rebuild to expand CHECK; copy every library field exactly.
-- Published plans retain their independent JSON snapshots and are not rewritten.
CREATE TABLE exercises_v23 (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL,
 equipment TEXT NOT NULL DEFAULT '', instructions TEXT NOT NULL,
 video_url TEXT NOT NULL DEFAULT '', video_caption TEXT NOT NULL DEFAULT '',
 animation TEXT NOT NULL DEFAULT '' CHECK(animation IN (
  '', 'wall-push', 'push-up', 'floor-press', 'row', 'band-row', 'reverse-fly',
  'shoulder-press', 'lateral-raise', 'biceps-curl', 'hammer-curl',
  'triceps-extension', 'triceps-kickback', 'dead-bug', 'bird-dog', 'plank',
  'glute-bridge', 'clamshell', 'standing-hip-abduction', 'squat',
  'reverse-lunge', 'hinge', 'romanian-deadlift', 'calf-raise', 'seated-calf-raise',
  'incline-push-up', 'bench-press', 'lat-pulldown', 'front-raise',
  'concentration-curl', 'lying-triceps-extension', 'side-plank', 'mountain-climber',
  'bodyweight-squat', 'goblet-squat', 'split-squat', 'step-up', 'standing-leg-curl',
  'donkey-kick', 'sumo-squat', 'single-leg-calf-raise',
  'knee-push-up', 'seated-cable-row', 'seated-biceps-curl', 'seated-knee-extension',
  'standing-hip-extension', 'side-lying-leg-raise', 'single-leg-bridge', 'heel-slide',
  'seated-march', 'supported-mini-squat', 'reverse-clamshell', 'straight-leg-raise',
  'cable-triceps-pressdown', 'band-pull-apart', 'supported-single-leg-balance', 'sideways-step',
  'seated-toe-raise', 'wall-calf-stretch', 'kneeling-hip-flexor-stretch', 'seated-ankle-mobility'
 )),
 is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO exercises_v23 (id,title,category,equipment,instructions,video_url,video_caption,animation,is_demo,archived,version,updated_at)
 SELECT id,title,category,equipment,instructions,video_url,video_caption,animation,is_demo,archived,version,updated_at FROM exercises;
DROP TABLE exercises;
ALTER TABLE exercises_v23 RENAME TO exercises;
