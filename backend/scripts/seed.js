// Seeds demo data. WARNING: clears all application tables (not sessions) first.
require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { recompute } = require('../services/scoring');

const days = (n) => new Date(Date.now() + n * 86400000);
(async () => {
  const c = await pool.getConnection();
  try {
    await c.query('SET FOREIGN_KEY_CHECKS=0');
    for (const t of ['evaluation_scores', 'evaluations', 'judge_assignments', 'submission_files', 'submissions', 'team_members', 'teams', 'problem_statements', 'evaluation_criteria', 'competitions', 'notifications', 'audit_logs', 'users']) await c.query(`TRUNCATE TABLE ${t}`);
    await c.query('SET FOREIGN_KEY_CHECKS=1');

    const H = { admin: await bcrypt.hash('Admin@123', 12), judge: await bcrypt.hash('Judge@123', 12), part: await bcrypt.hash('Participant@123', 12) };
    const ins = async (name, email, role, hash, inst) => (await c.query('INSERT INTO users (name,email,password_hash,role,institution,phone) VALUES (?,?,?,?,?,?)', [name, email, hash, role, inst, '+91 90000 0000' + (role === 'admin' ? 0 : 1)]))[0].insertId;
    const admin = await ins('Aarav Mehta', 'admin@hackhub.dev', 'admin', H.admin, 'HackHub Organising Committee');
    const judges = [];
    for (const [i, n] of ['Dr. Kavya Nair', 'Rohan Iyer', 'Sana Qureshi'].entries()) judges.push(await ins(n, `judge${i + 1}@hackhub.dev`, 'judge', H.judge, ['IIT Delhi', 'Google', 'Microsoft'][i]));
    const names = ['Ishaan Verma', 'Meera Kapoor', 'Kabir Singh', 'Ananya Rao', 'Vihaan Shah', 'Diya Patel', 'Arjun Nair', 'Saanvi Gupta', 'Reyansh Joshi', 'Tara Menon', 'Dev Malhotra', 'Navya Bose'];
    const insts = ['Delhi Technological University', 'NSUT Delhi', 'IIIT Hyderabad', 'BITS Pilani'];
    const ps = [];
    for (const [i, n] of names.entries()) ps.push(await ins(n, `participant${i + 1}@hackhub.dev`, 'participant', H.part, insts[i % 4]));
    await c.query('UPDATE users SET created_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL FLOOR(RAND()*12) DAY) WHERE role="participant"');

    const [cr] = await c.query(
      `INSERT INTO competitions (title,description,status,start_date,end_date,registration_deadline,submission_deadline,min_team_size,max_team_size,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      ['HackHub Innovation Challenge 2026', 'A 48-hour national hackathon where student teams build practical software for campus, community and climate problems.', 'open', days(-7), days(40), days(20), days(30), 2, 4, admin]);
    const cid = cr.insertId;
    const crit = [['Innovation', 20], ['Technical Implementation', 30], ['Problem Solving', 20], ['Presentation', 15], ['Practical Impact', 15]];
    await c.query('INSERT INTO evaluation_criteria (competition_id,name,max_score,sort_order,description) VALUES ?', [crit.map((x, i) => [cid, x[0], x[1], i + 1, null])]);
    const [critRows] = await c.query('SELECT id,max_score FROM evaluation_criteria WHERE competition_id=? ORDER BY sort_order', [cid]);

    const probs = [['Smart Campus Navigation', 'Design an accessible indoor/outdoor navigation assistant for large campuses, including real-time crowd and event information.', 'Smart Campus', 'medium', 3],
      ['Local Food Waste Exchange', 'Connect restaurants and hostels with surplus food to NGOs and nearby communities before it spoils.', 'Sustainability', 'medium', null],
      ['Offline-first Health Records', 'Build a patient record system that works in low-connectivity clinics and syncs safely when online.', 'Healthcare', 'hard', null],
      ['AI Study Planner', 'Create a personalised study scheduler that adapts to deadlines, energy levels and learning pace.', 'EdTech', 'easy', null],
      ['Water Usage Monitor', 'Track and forecast household and campus water consumption and flag leaks early.', 'Climate', 'medium', null]];
    const pid = [];
    for (const p of probs) pid.push((await c.query('INSERT INTO problem_statements (competition_id,title,description,category,difficulty,max_teams) VALUES (?,?,?,?,?,?)', [cid, ...p]))[0].insertId);

    const teamDefs = [['Byte Benders', [0, 1, 2], 0], ['Neural Nomads', [3, 4, 5], 1], ['Quantum Quokkas', [6, 7], 2], ['Pixel Pioneers', [8], 3]];
    const teams = [];
    for (const [i, [name, m, p]] of teamDefs.entries()) {
      const [t] = await c.query('INSERT INTO teams (competition_id,name,description,invite_code,leader_id,problem_id) VALUES (?,?,?,?,?,?)', [cid, name, 'Building something useful.', ['BYTE2026', 'NEURAL26', 'QUOKKA26', 'PIXEL026'][i], ps[m[0]], pid[p]]);
      for (const u of m) await c.query('INSERT INTO team_members (team_id,user_id,competition_id) VALUES (?,?,?)', [t.insertId, ps[u], cid]);
      teams.push(t.insertId);
    }
    const subDefs = [['CampusPath', 'Indoor navigation with accessible routing, live crowd heatmaps and event-aware directions.'], ['FoodLoop', 'Marketplace that matches surplus meals with NGOs using location and shelf-life prediction.'], ['ClinicSync', 'Offline-first health records with conflict-free sync and encrypted local storage.']];
    const subs = [];
    for (const [i, [title, desc]] of subDefs.entries()) {
      const [s] = await c.query("INSERT INTO submissions (team_id,competition_id,problem_id,title,description,github_url,demo_url,status,submitted_at) VALUES (?,?,?,?,?,?,?,'submitted',UTC_TIMESTAMP())", [teams[i], cid, pid[i], title, desc, 'https://github.com/example/' + title.toLowerCase(), 'https://example.com/demo/' + title.toLowerCase()]);
      subs.push(s.insertId);
    }
    for (const j of judges.slice(0, 2)) for (const s of subs) await c.query('INSERT INTO judge_assignments (judge_id,submission_id,assigned_by) VALUES (?,?,?)', [j, s, admin]);
    await c.query('INSERT INTO judge_assignments (judge_id,submission_id,assigned_by) VALUES (?,?,?)', [judges[2], subs[0], admin]);

    // [judge index, submission index, per-criterion fractions, status]
    const evals = [[0, 0, [.9, .85, .9, .8, .85], 'final'], [1, 0, [.8, .9, .85, .9, .8], 'final'], [0, 1, [.75, .8, .7, .85, .8], 'final'], [1, 1, [.7, .75, .8, .7, .75], 'draft']];
    for (const [ji, si, fr, status] of evals) {
      const [e] = await c.query('INSERT INTO evaluations (submission_id,judge_id,status,feedback,submitted_at) VALUES (?,?,?,?,?)', [subs[si], judges[ji], status, 'Strong concept and clear demo. Tighten the architecture notes.', status === 'final' ? new Date() : null]);
      for (const [k, cr2] of critRows.entries()) await c.query('INSERT INTO evaluation_scores (evaluation_id,criterion_id,score) VALUES (?,?,?)', [e.insertId, cr2.id, Math.round(cr2.max_score * fr[k] * 2) / 2]);
    }
    await recompute(c, cid);
    await c.query('INSERT INTO notifications (user_id,title,message) VALUES (?,?,?)', [ps[0], 'Welcome to HackHub', 'Your team has been registered for the Innovation Challenge.']);
    console.log('Seed complete.\n  admin@hackhub.dev        / Admin@123\n  judge1@hackhub.dev       / Judge@123  (judge1..3)\n  participant1@hackhub.dev / Participant@123  (participant1..12)');
  } finally { c.release(); await pool.end(); }
})().catch((e) => { console.error('Seed failed:', e); process.exit(1); });
