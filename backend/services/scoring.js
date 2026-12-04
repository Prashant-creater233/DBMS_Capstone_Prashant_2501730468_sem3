const pool = require('../config/db');

/**
 * Recomputes everything derived from raw judge scores for one competition, inside the caller's
 * connection/transaction:
 *  1. each evaluation total = SUM of its criterion scores
 *  2. submission final score = AVG of FINAL evaluations (drafts are ignored)
 *  3. submission status (submitted / under_review / evaluated)
 *  4. rank via RANK(): ties share a rank and the next rank is skipped (1,2,2,4)
 */
async function recompute(conn, competitionId) {
  await conn.query(
    `UPDATE evaluations e JOIN submissions s ON s.id = e.submission_id
     SET e.total_score = (SELECT COALESCE(SUM(es.score),0) FROM evaluation_scores es WHERE es.evaluation_id = e.id)
     WHERE s.competition_id = ?`, [competitionId]);
  await conn.query(
    `UPDATE submissions s
     LEFT JOIN (SELECT submission_id, AVG(total_score) avg_score FROM evaluations WHERE status='final' GROUP BY submission_id) x
       ON x.submission_id = s.id
     SET s.final_score = ROUND(x.avg_score, 2)
     WHERE s.competition_id = ?`, [competitionId]);
  await conn.query(
    `UPDATE submissions s SET s.status = CASE
       WHEN (SELECT COUNT(*) FROM judge_assignments ja WHERE ja.submission_id = s.id) = 0 THEN 'submitted'
       WHEN (SELECT COUNT(*) FROM evaluations e WHERE e.submission_id = s.id AND e.status='final')
          >= (SELECT COUNT(*) FROM judge_assignments ja WHERE ja.submission_id = s.id) THEN 'evaluated'
       ELSE 'under_review' END
     WHERE s.competition_id = ? AND s.status <> 'draft'`, [competitionId]);
  await conn.query('UPDATE submissions SET rank_position = NULL WHERE competition_id = ?', [competitionId]);
  await conn.query(
    `UPDATE submissions s JOIN (
        SELECT id, RANK() OVER (ORDER BY final_score DESC) rk FROM submissions
        WHERE competition_id = ? AND final_score IS NOT NULL AND status <> 'draft'
     ) r ON r.id = s.id SET s.rank_position = r.rk`, [competitionId]);
}

async function getLeaderboard(competitionId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT s.id submission_id, s.rank_position, s.final_score, s.title project_title, s.status,
            t.id team_id, t.name team_name, p.title problem_title,
            (SELECT COUNT(*) FROM evaluations e WHERE e.submission_id = s.id AND e.status='final') judges_count,
            (SELECT COUNT(*) FROM judge_assignments ja WHERE ja.submission_id = s.id) assigned_count
     FROM submissions s JOIN teams t ON t.id = s.team_id
     LEFT JOIN problem_statements p ON p.id = s.problem_id
     WHERE s.competition_id = ? AND s.status <> 'draft'
     ORDER BY (s.rank_position IS NULL), s.rank_position, t.name`, [competitionId]);
  return rows;
}

async function getActiveCompetition(conn = pool) {
  const [rows] = await conn.query(
    `SELECT * FROM competitions WHERE status <> 'draft'
     ORDER BY (status = 'open') DESC, start_date DESC, id DESC LIMIT 1`);
  return rows[0] || null;
}

module.exports = { recompute, getLeaderboard, getActiveCompetition };
