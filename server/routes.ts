import express, { Request, Response } from 'express';
import multer from 'multer';
import { db, ItemRow, MatchRow, UserRow, VerificationQuestionRow } from './database.ts';
import { DetectiveOrchestrator } from './agents/orchestrator.ts';
import { seedDemoData } from './services/seedService.ts';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function parseId(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) return null;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function enrichMatch(match: MatchRow) {
  const lostItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.lost_item_id) as unknown as ItemRow;
  const foundItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.found_item_id) as unknown as ItemRow;
  const lostUser = lostItem
    ? (db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(lostItem.user_id) as unknown as UserRow)
    : null;
  const foundUser = foundItem
    ? (db.prepare('SELECT id, name, email, phone FROM users WHERE id = ?').get(foundItem.user_id) as unknown as UserRow)
    : null;
  const questions = db
    .prepare('SELECT id, match_id, question, asked_to_user_id, answer, is_correct, created_at FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
    .all(match.id) as unknown as Omit<VerificationQuestionRow, 'expected_keywords_json'>[];

  let scoreBreakdown = {};
  try {
    scoreBreakdown = JSON.parse(match.score_breakdown_json);
  } catch {
    scoreBreakdown = {};
  }

  return {
    ...match,
    score_breakdown: scoreBreakdown,
    lost_item: lostItem,
    found_item: foundItem,
    lost_user: lostUser,
    found_user: foundUser,
    questions,
  };
}

// Health Check
router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', database: 'sqlite', timestamp: new Date().toISOString() });
});

// Seed Demo Data
router.post('/seed', async (_req: Request, res: Response) => {
  try {
    const summary = await seedDemoData(true);
    res.json({ message: 'Demo campus dataset loaded successfully.', summary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to seed demo data.';
    res.status(500).json({ error: msg });
  }
});

// Auth-lite Users
router.get('/users', (_req: Request, res: Response) => {
  const users = db.prepare('SELECT * FROM users ORDER BY id ASC').all();
  res.json(users);
});

router.post('/users', (req: Request, res: Response) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }

  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as UserRow | undefined;
  if (existing) {
    if (name && name !== existing.name) {
      db.prepare('UPDATE users SET name = ?, phone = COALESCE(NULLIF(?, ""), phone) WHERE id = ?').run(
        name,
        phone,
        existing.id
      );
    }
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id);
    return res.json(updated);
  }

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Name is required when creating a new user.' });
  }

  const result = db.prepare('INSERT INTO users (name, email, phone) VALUES (?, ?, ?)').run(name, email, phone);
  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json(created);
});

router.get('/users/:id', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid user ID.' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  return res.json(user);
});

// Items
router.post('/items', (req: Request, res: Response) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Image file exceeds the 5 MB limit.' });
      }
      return res.status(400).json({ error: uploadErr.message || 'Image upload failed.' });
    }

    try {
      const reportType = String(req.body?.report_type || '').trim().toLowerCase();
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const category = String(req.body?.category || '').trim();
      const location = String(req.body?.location || '').trim();
      const occurredAt = String(req.body?.occurred_at || '').trim();

      let userId = parseId(req.body?.user_id);
      if (!userId) {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const name = String(req.body?.name || '').trim();
        const phone = String(req.body?.phone || '').trim();

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Valid reporter email is required.' });
        }
        const existingUser = db
          .prepare('SELECT * FROM users WHERE email = ?')
          .get(email) as unknown as UserRow | undefined;

        if (existingUser) {
          userId = existingUser.id;
        } else {
          if (!name || name.length < 2) {
            return res.status(400).json({ error: 'Reporter name is required.' });
          }
          const uRes = db.prepare('INSERT INTO users (name, email, phone) VALUES (?, ?, ?)').run(name, email, phone);
          userId = Number(uRes.lastInsertRowid);
        }
      } else {
        const check = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
        if (!check) {
          return res.status(404).json({ error: 'Selected user does not exist.' });
        }
      }

      if (reportType !== 'lost' && reportType !== 'found') {
        return res.status(400).json({ error: 'report_type must be "lost" or "found".' });
      }

      const result = await DetectiveOrchestrator.handleNewItemSubmission({
        userId,
        reportType: reportType as 'lost' | 'found',
        title,
        description,
        category,
        location,
        occurredAt,
        file: req.file
          ? {
              originalname: req.file.originalname,
              mimetype: req.file.mimetype,
              size: req.file.size,
              buffer: req.file.buffer,
            }
          : undefined,
      });

      const enrichedMatches = result.matches.map((m) => enrichMatch(m.match));
      return res.status(201).json({
        item: result.item,
        matches: enrichedMatches,
        agent_logs: result.agentLogs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit item report.';
      return res.status(400).json({ error: msg });
    }
  });
});

router.get('/items', (req: Request, res: Response) => {
  const type = String(req.query.type || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (type === 'lost' || type === 'found') {
    clauses.push('i.report_type = ?');
    params.push(type);
  }
  if (status && ['open', 'matched', 'verification', 'resolved'].includes(status)) {
    clauses.push('i.status = ?');
    params.push(status);
  }
  if (category && category !== 'All') {
    clauses.push('LOWER(i.category) = LOWER(?)');
    params.push(category);
  }
  if (q) {
    clauses.push('(LOWER(i.title) LIKE ? OR LOWER(i.description) LIKE ? OR LOWER(i.location) LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `
    SELECT i.*, u.name as reporter_name, u.email as reporter_email, u.phone as reporter_phone,
      (SELECT COUNT(*) FROM matches m WHERE (m.lost_item_id = i.id OR m.found_item_id = i.id)) as match_count
    FROM items i
    JOIN users u ON u.id = i.user_id
    ${where}
    ORDER BY i.created_at DESC, i.id DESC
  `;

  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

router.get('/items/:id', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid item ID.' });

  const item = db
    .prepare(
      `SELECT i.*, u.name as reporter_name, u.email as reporter_email, u.phone as reporter_phone
       FROM items i JOIN users u ON u.id = i.user_id WHERE i.id = ?`
    )
    .get(id) as unknown as (ItemRow & { reporter_name: string; reporter_email: string; reporter_phone: string }) | undefined;

  if (!item) return res.status(404).json({ error: 'Item not found.' });

  const matches = db
    .prepare('SELECT * FROM matches WHERE lost_item_id = ? OR found_item_id = ? ORDER BY confidence DESC')
    .all(id, id) as unknown as MatchRow[];

  const matchIds = matches.map((m) => m.id);
  let logs: unknown[] = [];
  if (matchIds.length > 0) {
    const placeholders = matchIds.map(() => '?').join(',');
    logs = db
      .prepare(`SELECT * FROM agent_logs WHERE match_id IN (${placeholders}) ORDER BY id DESC`)
      .all(...matchIds);
  }

  return res.json({
    item,
    matches: matches.map(enrichMatch),
    agent_logs: logs,
  });
});

router.delete('/items/:id', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid item ID.' });

  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(id) as unknown as ItemRow | undefined;
  if (!item) return res.status(404).json({ error: 'Item not found.' });

  db.prepare('DELETE FROM notifications WHERE related_item_id = ?').run(id);
  db.prepare('DELETE FROM items WHERE id = ?').run(id);
  return res.json({ deleted: true, id });
});

// Matching
router.post('/matches/run/:item_id', (req: Request, res: Response) => {
  const itemId = parseId(req.params.item_id);
  if (!itemId) return res.status(400).json({ error: 'Invalid item ID.' });

  try {
    const result = DetectiveOrchestrator.runMatchingPipeline(itemId);
    const allMatches = db
      .prepare('SELECT * FROM matches WHERE lost_item_id = ? OR found_item_id = ? ORDER BY confidence DESC')
      .all(itemId, itemId) as unknown as MatchRow[];

    return res.json({
      evaluated_count: result.evaluatedCount,
      new_matches_created: result.matches.length,
      matches: allMatches.map(enrichMatch),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Matching failed.';
    return res.status(400).json({ error: msg });
  }
});

router.get('/matches', (req: Request, res: Response) => {
  const status = String(req.query.status || '').trim().toLowerCase();
  let rows: MatchRow[];
  if (status && ['suggested', 'verification', 'confirmed', 'rejected'].includes(status)) {
    rows = db
      .prepare('SELECT * FROM matches WHERE status = ? ORDER BY confidence DESC, id DESC')
      .all(status) as unknown as MatchRow[];
  } else {
    rows = db.prepare('SELECT * FROM matches ORDER BY confidence DESC, id DESC').all() as unknown as MatchRow[];
  }
  res.json(rows.map(enrichMatch));
});

router.get('/matches/:id', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid match ID.' });

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(id) as unknown as MatchRow | undefined;
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  const logs = db
    .prepare('SELECT * FROM agent_logs WHERE match_id = ? ORDER BY id ASC')
    .all(id);

  return res.json({
    ...enrichMatch(match),
    agent_logs: logs,
  });
});

router.post('/matches/:id/confirm', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid match ID.' });

  try {
    const updated = DetectiveOrchestrator.promoteSuggestedMatchToVerification(id);
    return res.json(enrichMatch(updated));
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to confirm match.';
    return res.status(400).json({ error: msg });
  }
});

router.post('/matches/:id/reject', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid match ID.' });

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(id) as unknown as MatchRow | undefined;
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  db.prepare("UPDATE matches SET status = 'rejected' WHERE id = ?").run(id);
  db.prepare("UPDATE items SET status = 'open' WHERE id IN (?, ?) AND status != 'resolved'").run(
    match.lost_item_id,
    match.found_item_id
  );
  db.prepare('INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)').run(
    id,
    'ResolutionAgent',
    'Match Dismissed',
    `User dismissed Match #${id} during manual review and reopened items for further scanning.`
  );

  const updated = db.prepare('SELECT * FROM matches WHERE id = ?').get(id) as unknown as MatchRow;
  return res.json(enrichMatch(updated));
});

// Verification
router.get('/verification/:match_id/questions', (req: Request, res: Response) => {
  const matchId = parseId(req.params.match_id);
  if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow | undefined;
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  let questions = db
    .prepare('SELECT id, match_id, question, asked_to_user_id, answer, is_correct, created_at FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
    .all(matchId);

  if (questions.length === 0) {
    const updated = DetectiveOrchestrator.promoteSuggestedMatchToVerification(matchId);
    questions = db
      .prepare('SELECT id, match_id, question, asked_to_user_id, answer, is_correct, created_at FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(updated.id);
  }

  return res.json({
    match: enrichMatch(match),
    questions,
  });
});

router.post('/verification/:match_id/answer', (req: Request, res: Response) => {
  const matchId = parseId(req.params.match_id);
  if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

  const rawAnswers = req.body?.answers;
  if (!Array.isArray(rawAnswers) || rawAnswers.length === 0) {
    return res.status(400).json({ error: 'Please provide answers for all 3 verification questions.' });
  }

  try {
    const formatted = rawAnswers.map((a: { question_id?: number; answer?: string }) => ({
      question_id: Number(a.question_id),
      answer: String(a.answer || ''),
    }));
    const result = DetectiveOrchestrator.submitVerificationAnswers(matchId, formatted);
    return res.json({
      ...result,
      match: enrichMatch(result.match),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to evaluate verification answers.';
    return res.status(400).json({ error: msg });
  }
});

router.post('/verification/:match_id/retry', (req: Request, res: Response) => {
  const matchId = parseId(req.params.match_id);
  if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

  try {
    const updated = DetectiveOrchestrator.retryVerification(matchId);
    const questions = db
      .prepare('SELECT id, match_id, question, asked_to_user_id, answer, is_correct, created_at FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(matchId);
    return res.json({ match: enrichMatch(updated), questions });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Retry not allowed.';
    return res.status(400).json({ error: msg });
  }
});

router.get('/verification/:match_id/result', (req: Request, res: Response) => {
  const matchId = parseId(req.params.match_id);
  if (!matchId) return res.status(400).json({ error: 'Invalid match ID.' });

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow | undefined;
  if (!match) return res.status(404).json({ error: 'Match not found.' });

  const questions = db
    .prepare('SELECT id, match_id, question, asked_to_user_id, answer, is_correct, created_at FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
    .all(matchId) as unknown as Array<Omit<VerificationQuestionRow, 'expected_keywords_json'>>;

  const correctCount = questions.filter((q) => q.is_correct === 1).length;
  const answeredCount = questions.filter((q) => q.answer !== null).length;

  return res.json({
    match: enrichMatch(match),
    correct_count: correctCount,
    total_count: questions.length,
    answered_count: answeredCount,
    passed: match.status === 'confirmed' || correctCount >= 2,
    retry_allowed: match.status === 'rejected' && match.retry_count < 1,
    questions,
  });
});

// Notifications
router.get('/notifications/:user_id', (req: Request, res: Response) => {
  const userId = parseId(req.params.user_id);
  if (!userId) return res.status(400).json({ error: 'Invalid user ID.' });

  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC')
    .all(userId);
  res.json(rows);
});

router.get('/notifications', (_req: Request, res: Response) => {
  const rows = db
    .prepare(
      `SELECT n.*, u.name as user_name, u.email as user_email
       FROM notifications n JOIN users u ON u.id = n.user_id
       ORDER BY n.id DESC`
    )
    .all();
  res.json(rows);
});

router.post('/notifications/:id/read', (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid notification ID.' });

  const existing = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Notification not found.' });

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  const updated = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  return res.json(updated);
});

// Dashboard Stats & AI Detective Timeline
router.get('/dashboard/stats', (_req: Request, res: Response) => {
  const totalLost = (db.prepare("SELECT COUNT(*) as c FROM items WHERE report_type = 'lost'").get() as { c: number }).c;
  const totalFound = (db.prepare("SELECT COUNT(*) as c FROM items WHERE report_type = 'found'").get() as { c: number }).c;
  const matchesFound = (db.prepare("SELECT COUNT(*) as c FROM matches WHERE status != 'rejected'").get() as { c: number }).c;
  const itemsReturned = (db.prepare("SELECT COUNT(*) as c FROM matches WHERE status = 'confirmed'").get() as { c: number }).c;
  const verificationPending = (db.prepare("SELECT COUNT(*) as c FROM matches WHERE status = 'verification'").get() as { c: number }).c;
  const openItems = (db.prepare("SELECT COUNT(*) as c FROM items WHERE status = 'open'").get() as { c: number }).c;

  const recentItems = db
    .prepare(
      `SELECT i.*, u.name as reporter_name
       FROM items i JOIN users u ON u.id = i.user_id
       ORDER BY i.id DESC LIMIT 6`
    )
    .all();

  const recentMatches = (
    db.prepare('SELECT * FROM matches ORDER BY id DESC LIMIT 5').all() as unknown as MatchRow[]
  ).map(enrichMatch);

  const agentTimeline = db
    .prepare('SELECT * FROM agent_logs ORDER BY id DESC LIMIT 25')
    .all();

  res.json({
    total_lost: totalLost,
    total_found: totalFound,
    matches_found: matchesFound,
    items_returned: itemsReturned,
    verification_pending: verificationPending,
    open_items: openItems,
    recent_items: recentItems,
    recent_matches: recentMatches,
    agent_timeline: agentTimeline,
  });
});

export default router;
