-- Refresh the original default only. Custom copy, unrelated drafts and history remain intact.
UPDATE site_content SET
 draft=CASE WHEN json_extract(draft,'$.subjects_heading')='What I’m working on'
  THEN json_set(draft,'$.subjects_heading','What’s cooking?') ELSE draft END,
 published=CASE WHEN json_extract(published,'$.subjects_heading')='What I’m working on'
  THEN json_set(published,'$.subjects_heading','What’s cooking?') ELSE published END,
 version=version+1, updated_at=CURRENT_TIMESTAMP
WHERE json_extract(draft,'$.subjects_heading')='What I’m working on'
 OR json_extract(published,'$.subjects_heading')='What I’m working on';
