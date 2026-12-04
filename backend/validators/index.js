const { z } = require('zod');

const password = z.string().min(8, 'Use at least 8 characters').max(72)
  .regex(/[A-Za-z]/, 'Include at least one letter').regex(/\d/, 'Include at least one number');
const email = z.string().trim().toLowerCase().email('Enter a valid email').max(190);
const optStr = (n) => z.string().trim().max(n).optional().nullable().transform((v) => v || null);
const httpUrl = z.string().trim().max(500).url('Enter a valid URL').refine((u) => /^https?:\/\//i.test(u), 'URL must start with http(s)://');
const optUrl = z.union([httpUrl, z.literal(''), z.null()]).optional().transform((v) => v || null);
const id = z.coerce.number().int().positive();
const role = z.enum(['admin', 'judge', 'participant']);

exports.register = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(120),
  email, password, phone: optStr(20), institution: optStr(150),
});
exports.login = z.object({ email, password: z.string().min(1, 'Password is required') });
exports.profile = z.object({ name: z.string().trim().min(2).max(120), phone: optStr(20), institution: optStr(150), bio: optStr(500) });
exports.changePassword = z.object({ currentPassword: z.string().min(1), newPassword: password });

exports.userCreate = z.object({ name: z.string().trim().min(2).max(120), email, password, role, phone: optStr(20), institution: optStr(150) });
exports.userUpdate = z.object({
  name: z.string().trim().min(2).max(120), email, role, phone: optStr(20), institution: optStr(150),
  password: z.union([password, z.literal(''), z.null()]).optional().transform((v) => v || null),
});

exports.competition = z.object({
  title: z.string().trim().min(3).max(180),
  description: optStr(5000),
  status: z.enum(['draft', 'open', 'closed', 'judging', 'completed']).optional(),
  startDate: z.coerce.date(), endDate: z.coerce.date(),
  registrationDeadline: z.coerce.date(), submissionDeadline: z.coerce.date(),
  minTeamSize: z.coerce.number().int().min(1).max(20),
  maxTeamSize: z.coerce.number().int().min(1).max(20),
}).refine((d) => d.maxTeamSize >= d.minTeamSize, { path: ['maxTeamSize'], message: 'Max team size must be ≥ min team size' })
  .refine((d) => d.endDate >= d.startDate, { path: ['endDate'], message: 'End date must be after start date' });
exports.competitionStatus = z.object({ status: z.enum(['draft', 'open', 'closed', 'judging', 'completed']) });

exports.problem = z.object({
  competitionId: id, title: z.string().trim().min(3).max(180), description: z.string().trim().min(10).max(10000),
  category: optStr(60), difficulty: z.enum(['easy', 'medium', 'hard']),
  maxTeams: z.union([z.coerce.number().int().positive(), z.literal(''), z.null()]).optional().transform((v) => v || null),
  isActive: z.coerce.boolean().optional(),
});
exports.criterion = z.object({
  competitionId: id, name: z.string().trim().min(2).max(80), description: optStr(300),
  maxScore: z.coerce.number().positive().max(1000), sortOrder: z.coerce.number().int().optional(),
});

exports.team = z.object({ name: z.string().trim().min(3, 'Team name is too short').max(80), description: optStr(500) });
exports.joinTeam = z.object({ code: z.string().trim().toUpperCase().min(4).max(16) });
exports.selectProblem = z.object({ problemId: id });
exports.submission = z.object({
  title: z.string().trim().min(3, 'Title is too short').max(180),
  description: z.string().trim().max(10000).default(''),
  githubUrl: optUrl, demoUrl: optUrl, submit: z.coerce.boolean().optional(),
});

exports.evaluation = z.object({
  scores: z.array(z.object({ criterionId: id, score: z.coerce.number().min(0), comment: optStr(500) })).max(50),
  feedback: optStr(2000),
  finalize: z.coerce.boolean().optional().default(false),
});
exports.assign = z.object({ judgeId: id, submissionIds: z.array(id).min(1).max(500) });
exports.autoAssign = z.object({ competitionId: id, judgesPerSubmission: z.coerce.number().int().min(1).max(10) });
