import { db, ItemRow, MatchRow, AgentLogRow } from '../database.ts';
import { IntakeAgent, IntakeInput } from './intakeAgent.ts';
import { MatchingAgent, CandidateMatchResult } from './matchingAgent.ts';
import { VerificationAgent } from './verificationAgent.ts';
import { NotificationAgent } from './notificationAgent.ts';
import { ResolutionAgent } from './resolutionAgent.ts';

export class DetectiveOrchestrator {
  static async handleNewItemSubmission(input: IntakeInput): Promise<{
    item: ItemRow;
    matches: CandidateMatchResult[];
    agentLogs: AgentLogRow[];
  }> {
    const { item } = await IntakeAgent.processSubmission(input);
    const { createdMatches } = MatchingAgent.runForItem(item);

    for (const candidate of createdMatches) {
      if (candidate.match.status === 'verification') {
        VerificationAgent.generateQuestionsForMatch(
          candidate.match,
          candidate.foundItem,
          candidate.lostItem.user_id
        );
      }

      NotificationAgent.notifyMatchParties({
        matchId: candidate.match.id,
        lostUserId: candidate.lostItem.user_id,
        foundUserId: candidate.foundItem.user_id,
        lostItemId: candidate.lostItem.id,
        foundItemId: candidate.foundItem.id,
        lostTitle: candidate.lostItem.title,
        foundTitle: candidate.foundItem.title,
        confidence: candidate.match.confidence,
        status: candidate.match.status === 'verification' ? 'verification' : 'suggested',
      });
    }

    const agentLogs = db
      .prepare('SELECT * FROM agent_logs ORDER BY id DESC LIMIT 12')
      .all() as unknown as AgentLogRow[];

    return { item, matches: createdMatches, agentLogs };
  }

  static runMatchingPipeline(itemId: number): {
    item: ItemRow;
    matches: CandidateMatchResult[];
    evaluatedCount: number;
  } {
    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(itemId) as unknown as ItemRow | undefined;
    if (!item) {
      throw new Error('Item not found.');
    }

    const { createdMatches, evaluatedCount } = MatchingAgent.runForItem(item);

    for (const candidate of createdMatches) {
      if (candidate.match.status === 'verification') {
        VerificationAgent.generateQuestionsForMatch(
          candidate.match,
          candidate.foundItem,
          candidate.lostItem.user_id
        );
      }

      NotificationAgent.notifyMatchParties({
        matchId: candidate.match.id,
        lostUserId: candidate.lostItem.user_id,
        foundUserId: candidate.foundItem.user_id,
        lostItemId: candidate.lostItem.id,
        foundItemId: candidate.foundItem.id,
        lostTitle: candidate.lostItem.title,
        foundTitle: candidate.foundItem.title,
        confidence: candidate.match.confidence,
        status: candidate.match.status === 'verification' ? 'verification' : 'suggested',
      });
    }

    return { item, matches: createdMatches, evaluatedCount };
  }

  static promoteSuggestedMatchToVerification(matchId: number): MatchRow {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow | undefined;
    if (!match) throw new Error('Match not found.');
    if (match.status === 'confirmed') return match;

    db.prepare("UPDATE matches SET status = 'verification' WHERE id = ?").run(matchId);
    db.prepare("UPDATE items SET status = 'verification' WHERE id IN (?, ?) AND status != 'resolved'").run(
      match.lost_item_id,
      match.found_item_id
    );

    const updatedMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;
    const lostItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.lost_item_id) as unknown as ItemRow;
    const foundItem = db.prepare('SELECT * FROM items WHERE id = ?').get(match.found_item_id) as unknown as ItemRow;

    VerificationAgent.generateQuestionsForMatch(updatedMatch, foundItem, lostItem.user_id);

    NotificationAgent.notifyMatchParties({
      matchId: updatedMatch.id,
      lostUserId: lostItem.user_id,
      foundUserId: foundItem.user_id,
      lostItemId: lostItem.id,
      foundItemId: foundItem.id,
      lostTitle: lostItem.title,
      foundTitle: foundItem.title,
      confidence: updatedMatch.confidence,
      status: 'verification',
    });

    return updatedMatch;
  }

  static submitVerificationAnswers(
    matchId: number,
    answers: Array<{ question_id: number; answer: string }>
  ) {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow | undefined;
    if (!match) throw new Error('Match not found.');

    const evalResult = VerificationAgent.evaluateSubmission(matchId, answers);
    if (evalResult.passed) {
      const resolved = ResolutionAgent.resolveMatch(matchId);
      return {
        passed: true,
        correctCount: evalResult.correctCount,
        totalCount: evalResult.totalCount,
        match: resolved.match,
        questions: evalResult.questions,
        retryAllowed: false,
      };
    }

    const rejected = ResolutionAgent.rejectMatch(
      matchId,
      `Verification failed (${evalResult.correctCount}/${evalResult.totalCount} correct; minimum 2 required).`
    );

    return {
      passed: false,
      correctCount: evalResult.correctCount,
      totalCount: evalResult.totalCount,
      match: rejected,
      questions: evalResult.questions,
      retryAllowed: rejected.retry_count < 1,
    };
  }

  static retryVerification(matchId: number): MatchRow {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow | undefined;
    if (!match) throw new Error('Match not found.');
    if (match.status !== 'rejected') {
      throw new Error('Only a rejected match can be retried.');
    }
    if (match.retry_count >= 1) {
      throw new Error('Retry limit reached (1 retry allowed per match).');
    }

    db.prepare("UPDATE matches SET status = 'verification', retry_count = retry_count + 1 WHERE id = ?").run(
      matchId
    );
    db.prepare("UPDATE items SET status = 'verification' WHERE id IN (?, ?)").run(
      match.lost_item_id,
      match.found_item_id
    );
    db.prepare('UPDATE verification_questions SET answer = NULL, is_correct = NULL WHERE match_id = ?').run(
      matchId
    );

    VerificationAgent.log(
      matchId,
      'Retry Authorized',
      `Granted 1 verification retry for Match #${matchId} and reset prior answers.`
    );

    return db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as MatchRow;
  }
}
