import { db, ItemRow, MatchRow, UserRow } from '../database.ts';
import { NotificationAgent } from './notificationAgent.ts';

export class ResolutionAgent {
  static log(matchId: number | null, action: string, reasoning: string): void {
    db.prepare(
      'INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)'
    ).run(matchId, 'ResolutionAgent', action, reasoning);
  }

  static resolveMatch(matchId: number): { match: MatchRow; lostItem: ItemRow; foundItem: ItemRow } {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;
    if (!match) throw new Error('Match not found.');

    db.prepare("UPDATE matches SET status = 'confirmed' WHERE id = ?").run(matchId);
    db.prepare("UPDATE items SET status = 'resolved' WHERE id IN (?, ?)").run(
      match.lost_item_id,
      match.found_item_id
    );

    const updatedMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;
    const lostItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.lost_item_id) as unknown as ItemRow;
    const foundItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.found_item_id) as unknown as ItemRow;
    const lostOwner = db.prepare('SELECT * FROM users WHERE id = ?').get(lostItem.user_id) as unknown as UserRow;
    const finder = db.prepare('SELECT * FROM users WHERE id = ?').get(foundItem.user_id) as unknown as UserRow;

    NotificationAgent.notifyUser({
      userId: lostItem.user_id,
      title: 'Ownership Confirmed — Ready for Pickup',
      message: `Your ownership of "${lostItem.title}" is verified! Contact ${finder.name} (${finder.email}${finder.phone ? `, ${finder.phone}` : ''}) to arrange campus handoff at ${foundItem.location}.`,
      type: 'resolved',
      relatedItemId: lostItem.id,
      relatedMatchId: matchId,
    });

    NotificationAgent.notifyUser({
      userId: foundItem.user_id,
      title: 'Owner Verified — Handoff Authorized',
      message: `${lostOwner.name} (${lostOwner.email}) passed ownership verification for "${foundItem.title}". Both items are now marked resolved.`,
      type: 'resolved',
      relatedItemId: foundItem.id,
      relatedMatchId: matchId,
    });

    ResolutionAgent.log(
      matchId,
      'Case Resolved',
      `Confirmed ownership on Match #${matchId} and marked Lost #${lostItem.id} and Found #${foundItem.id} as resolved. Exchanged handoff contact details.`
    );

    return { match: updatedMatch, lostItem, foundItem };
  }

  static rejectMatch(matchId: number, reasonText: string): MatchRow {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;
    if (!match) throw new Error('Match not found.');

    db.prepare("UPDATE matches SET status = 'rejected' WHERE id = ?").run(matchId);
    const lostItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.lost_item_id) as unknown as ItemRow;

    // Reopen lost/found items if they have no other active verification
    db.prepare("UPDATE items SET status = 'open' WHERE id IN (?, ?) AND status != 'resolved'").run(
      match.lost_item_id,
      match.found_item_id
    );

    const updatedMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;

    NotificationAgent.notifyUser({
      userId: lostItem.user_id,
      title: 'Verification Not Passed',
      message:
        updatedMatch.retry_count < 1
          ? `Your verification answers for "${lostItem.title}" did not reach 2/3. You have 1 retry remaining.`
          : `Verification for "${lostItem.title}" was declined after retry. The match is closed.`,
      type: 'verification_failed',
      relatedItemId: lostItem.id,
      relatedMatchId: matchId,
    });

    ResolutionAgent.log(matchId, 'Match Rejected', reasonText);
    return updatedMatch;
  }
}
