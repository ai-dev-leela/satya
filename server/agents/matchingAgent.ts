import { db, ItemRow, MatchRow } from '../database.ts';
import { computeMatchConfidence, ScoreBreakdown } from '../services/matchingService.ts';

export interface CandidateMatchResult {
  match: MatchRow;
  lostItem: ItemRow;
  foundItem: ItemRow;
  breakdown: ScoreBreakdown;
  isNew: boolean;
}

export class MatchingAgent {
  static log(matchId: number | null, action: string, reasoning: string): void {
    db.prepare(
      'INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)'
    ).run(matchId, 'MatchingAgent', action, reasoning);
  }

  static runForItem(sourceItem: ItemRow): {
    createdMatches: CandidateMatchResult[];
    evaluatedCount: number;
  } {
    const oppositeType = sourceItem.report_type === 'lost' ? 'found' : 'lost';
    const candidates = db
      .prepare(
        `SELECT * FROM items
         WHERE report_type = ? AND status IN ('open', 'matched', 'verification')
         ORDER BY created_at DESC`
      )
      .all(oppositeType) as unknown as ItemRow[];

    const createdMatches: CandidateMatchResult[] = [];

    for (const candidate of candidates) {
      const lostItem = sourceItem.report_type === 'lost' ? sourceItem : candidate;
      const foundItem = sourceItem.report_type === 'found' ? sourceItem : candidate;

      // Prevent duplicate matches for the same lost/found pair
      const existing = db
        .prepare('SELECT * FROM matches WHERE lost_item_id = ? AND found_item_id = ?')
        .get(lostItem.id, foundItem.id) as unknown as MatchRow | undefined;

      if (existing) {
        continue;
      }

      const { confidence, breakdown } = computeMatchConfidence(lostItem, foundItem);
      if (confidence < 55) {
        continue;
      }

      const status: 'verification' | 'suggested' = confidence >= 75 ? 'verification' : 'suggested';
      const insertRes = db
        .prepare(
          `INSERT INTO matches (lost_item_id, found_item_id, confidence, score_breakdown_json, status)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          lostItem.id,
          foundItem.id,
          confidence,
          JSON.stringify(breakdown),
          status
        );

      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(Number(insertRes.lastInsertRowid)) as unknown as MatchRow;

      // Update item status cleanly without downgrading verification/resolved items
      const nextItemStatus = status === 'verification' ? 'verification' : 'matched';
      if (lostItem.status === 'open' || (lostItem.status === 'matched' && nextItemStatus === 'verification')) {
        db.prepare('UPDATE items SET status = ? WHERE id = ?').run(nextItemStatus, lostItem.id);
      }
      if (foundItem.status === 'open' || (foundItem.status === 'matched' && nextItemStatus === 'verification')) {
        db.prepare('UPDATE items SET status = ? WHERE id = ?').run(nextItemStatus, foundItem.id);
      }

      const imgPart =
        breakdown.image_score !== null ? `image ${breakdown.image_score}%` : 'no image';
      const reasoning = `Scored Lost #${lostItem.id} ("${lostItem.title}") vs Found #${foundItem.id} ("${foundItem.title}") at ${confidence}% confidence (${imgPart}, text ${breakdown.text_score}%, category ${breakdown.category_score}%, location ${breakdown.location_score}%, time ${breakdown.time_score}%). Assigned status "${status}".`;

      MatchingAgent.log(
        match.id,
        status === 'verification' ? 'High-Confidence Match Found' : 'Suggested Match Queued',
        reasoning
      );

      createdMatches.push({
        match,
        lostItem,
        foundItem,
        breakdown,
        isNew: true,
      });
    }

    if (createdMatches.length === 0) {
      MatchingAgent.log(
        null,
        'Scan Completed',
        `Evaluated ${candidates.length} open "${oppositeType}" items against #${sourceItem.id} ("${sourceItem.title}"); no new pairs met the 55% threshold.`
      );
    }

    return {
      createdMatches,
      evaluatedCount: candidates.length,
    };
  }
}
