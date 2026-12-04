const router = require('express').Router();
const pool = require('../config/db');
const { asyncHandler } = require('../utils/helpers');
const { getActiveCompetition } = require('../services/scoring');

router.get('/overview', asyncHandler(async (req, res) => {
  const [[c]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE role='participant' AND is_active=1) participants,
            (SELECT COUNT(*) FROM teams) teams,
            (SELECT COUNT(*) FROM users WHERE role='judge' AND is_active=1) judges,
            (SELECT COUNT(*) FROM problem_statements WHERE is_active=1) problems,
            (SELECT COUNT(*) FROM submissions WHERE status<>'draft') submissions`);
  const comp = await getActiveCompetition();
  res.json({
    stats: c,
    competition: comp && { id: comp.id, title: comp.title, description: comp.description, status: comp.status,
      start_date: comp.start_date, end_date: comp.end_date, registration_deadline: comp.registration_deadline,
      submission_deadline: comp.submission_deadline, results_published: !!comp.results_published },
  });
}));

module.exports = router;
