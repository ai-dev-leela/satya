import { db } from '../database.ts';

export class NotificationAgent {
  static log(matchId: number | null, action: string, reasoning: string): void {
    db.prepare(
      'INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)'
    ).run(matchId, 'NotificationAgent', action, reasoning);
  }

  static notifyUser(params: {
    userId: number;
    title: string;
    message: string;
    type: string;
    relatedItemId?: number | null;
    relatedMatchId?: number | null;
  }): number {
    const res = db
      .prepare(
        `INSERT INTO notifications (user_id, title, message, type, is_read, related_item_id, related_match_id)
         VALUES (?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        params.userId,
        params.title,
        params.message,
        params.type,
        params.relatedItemId ?? null,
        params.relatedMatchId ?? null
      );
    return Number(res.lastInsertRowid);
  }

  static notifyMatchParties(params: {
    matchId: number;
    lostUserId: number;
    foundUserId: number;
    lostItemId: number;
    foundItemId: number;
    lostTitle: string;
    foundTitle: string;
    confidence: number;
    status: 'verification' | 'suggested';
  }): void {
    if (params.status === 'verification') {
      NotificationAgent.notifyUser({
        userId: params.lostUserId,
        title: `High-Confidence Match (${params.confidence}%)`,
        message: `Your lost "${params.lostTitle}" matched a found "${params.foundTitle}". Answer 3 quick verification questions to claim it.`,
        type: 'verification_required',
        relatedItemId: params.lostItemId,
        relatedMatchId: params.matchId,
      });

      NotificationAgent.notifyUser({
        userId: params.foundUserId,
        title: `Possible Owner Identified (${params.confidence}%)`,
        message: `The found "${params.foundTitle}" matched a lost report ("${params.lostTitle}"). Ownership verification is in progress.`,
        type: 'match_found',
        relatedItemId: params.foundItemId,
        relatedMatchId: params.matchId,
      });
    } else {
      NotificationAgent.notifyUser({
        userId: params.lostUserId,
        title: `Suggested Match (${params.confidence}%)`,
        message: `A found item ("${params.foundTitle}") resembles your lost "${params.lostTitle}". Review and confirm if it matches.`,
        type: 'match_suggested',
        relatedItemId: params.lostItemId,
        relatedMatchId: params.matchId,
      });

      NotificationAgent.notifyUser({
        userId: params.foundUserId,
        title: `Suggested Match (${params.confidence}%)`,
        message: `Someone may have lost an item matching "${params.foundTitle}". Pending owner review.`,
        type: 'match_suggested',
        relatedItemId: params.foundItemId,
        relatedMatchId: params.matchId,
      });
    }

    NotificationAgent.log(
      params.matchId,
      'Parties Notified',
      `Dispatched in-app notifications to lost reporter (#${params.lostUserId}) and finder (#${params.foundUserId}) for Match #${params.matchId} (${params.confidence}%).`
    );
  }
}
