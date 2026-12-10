import { db, ItemRow, MatchRow, VerificationQuestionRow } from '../database.ts';
import { sequenceRatio, tokenSetRatio } from '../services/matchingService.ts';

interface GeneratedQuestionSpec {
  question: string;
  keywords: string[];
}

function extractColorKeywords(text: string): string[] {
  const colors = [
    'amber', 'yellow', 'gold', 'navy', 'blue', 'midnight', 'black', 'charcoal',
    'brown', 'cognac', 'tan', 'red', 'crimson', 'green', 'white', 'silver',
    'gray', 'grey', 'orange', 'pink', 'purple', 'indigo', 'clear', 'transparent',
  ];
  const lower = text.toLowerCase();
  return colors.filter((c) => lower.includes(c));
}

function extractFeatureKeywords(text: string): string[] {
  const lower = text.toLowerCase();
  const words = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const stopWords = new Set([
    'the', 'and', 'with', 'near', 'from', 'inside', 'front', 'back', 'found',
    'lost', 'item', 'campus', 'block', 'table', 'desk', 'left', 'small', 'large',
    'has', 'have', 'that', 'this', 'there', 'their', 'was', 'were', 'around',
  ]);
  return Array.from(new Set(words.filter((w) => !stopWords.has(w))));
}

function buildQuestionsFromFoundItem(foundItem: ItemRow): GeneratedQuestionSpec[] {
  const desc = `${foundItem.title} ${foundItem.description}`;
  const lower = desc.toLowerCase();
  const colors = extractColorKeywords(desc);
  const features = extractFeatureKeywords(desc);
  const cat = foundItem.category;

  const questions: GeneratedQuestionSpec[] = [];

  // Q1: Sticker, mark, or color/material detail
  if (lower.includes('sticker') || lower.includes('star') || lower.includes('mark') || lower.includes('tape') || lower.includes('scratch')) {
    const kws = new Set<string>(colors);
    for (const token of ['star', 'moon', 'sticker', 'tape', 'scratch', 'mark', 'initials', 'engraving', 'decal']) {
      if (lower.includes(token)) kws.add(token);
    }
    questions.push({
      question: 'What distinct sticker, mark, or color detail appears on the exterior of the item?',
      keywords: kws.size > 0 ? Array.from(kws) : features.slice(0, 5),
    });
  } else {
    questions.push({
      question: 'What primary color and outer material or finish best describes this item?',
      keywords: colors.length > 0 ? colors.concat(features.slice(0, 3)) : features.slice(0, 5),
    });
  }

  // Q2: Category-specific private contents or structural detail
  if (cat === 'Wallet') {
    const walletKws = features.filter((w) =>
      ['card', 'cards', 'id', 'cash', 'coin', 'receipt', 'metro', 'library', 'clip', 'brass', 'snap', 'leather', '1978'].includes(w)
    );
    questions.push({
      question: 'What specific cards, pocket feature, or contents are inside the wallet?',
      keywords: walletKws.length > 0 ? walletKws : features.slice(0, 6),
    });
  } else if (cat === 'Phone') {
    const phoneKws = features.filter((w) =>
      ['clear', 'transparent', 'case', 'star', 'amber', 'yellow', 'wallpaper', 'lock', 'crack', 'midnight', 'blue', 'pixel', 'iphone', 'samsung'].includes(w)
    );
    questions.push({
      question: 'What type of protective case or back-cover detail is on the phone?',
      keywords: phoneKws.length > 0 ? phoneKws : features.slice(0, 6),
    });
  } else if (cat === 'Books') {
    const bookKws = features.filter((w) =>
      ['sticky', 'tabs', 'notes', 'bookmark', 'ribbon', 'algorithms', 'cormen', 'edition', 'name', 'margin', 'dp', 'graphs', 'yellow', 'blue'].includes(w)
    );
    questions.push({
      question: 'What study markers, tabs, or annotations are inside or along the pages of the book?',
      keywords: bookKws.length > 0 ? bookKws : features.slice(0, 6),
    });
  } else if (cat === 'ID Card') {
    const idKws = features.filter((w) =>
      ['lanyard', 'indigo', 'amber', 'woven', 'clasp', 'silver', 'holder', 'clear', 'bristol', 'sarah', 'student', 'key'].includes(w)
    );
    questions.push({
      question: 'What kind of lanyard, strap pattern, or clasp is attached to the ID holder?',
      keywords: idKws.length > 0 ? idKws : features.slice(0, 6),
    });
  } else if (cat === 'Electronics') {
    const elecKws = features.filter((w) =>
      ['hinge', 'metallic', 'matte', 'black', 'charcoal', 'usb', 'ear', 'over-ear', 'wireless', 'cable', 'case', 'red', 'tape', 'sony', 'bose'].includes(w)
    );
    questions.push({
      question: 'Describe a specific hardware detail, hinge finish, or accessory feature on the device.',
      keywords: elecKws.length > 0 ? elecKws : features.slice(0, 6),
    });
  } else {
    questions.push({
      question: 'What is inside or attached to the main compartment or clasp of the item?',
      keywords: features.slice(0, 6),
    });
  }

  // Q3: Brand, text, inscription, or campus context
  const textHints = features.filter((w) => w.length >= 4).slice(0, 6);
  const locationWords = extractFeatureKeywords(foundItem.location);
  questions.push({
    question: 'Which brand, printed text, or exact campus spot can confirm this belongs to you?',
    keywords: Array.from(new Set([...textHints, ...locationWords])),
  });

  return questions.slice(0, 3);
}

export class VerificationAgent {
  static log(matchId: number | null, action: string, reasoning: string): void {
    db.prepare(
      'INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)'
    ).run(matchId, 'VerificationAgent', action, reasoning);
  }

  static generateQuestionsForMatch(match: MatchRow, foundItem: ItemRow, lostOwnerId: number): VerificationQuestionRow[] {
    const existing = db
      .prepare('SELECT * FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(match.id) as unknown as VerificationQuestionRow[];

    if (existing.length > 0) {
      return existing;
    }

    const specs = buildQuestionsFromFoundItem(foundItem);
    const insertStmt = db.prepare(
      `INSERT INTO verification_questions (match_id, question, expected_keywords_json, asked_to_user_id)
       VALUES (?, ?, ?, ?)`
    );

    for (const spec of specs) {
      insertStmt.run(match.id, spec.question, JSON.stringify(spec.keywords), lostOwnerId);
    }

    const created = db
      .prepare('SELECT * FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(match.id) as unknown as VerificationQuestionRow[];

    VerificationAgent.log(
      match.id,
      'Ownership Challenge Generated',
      `Generated ${created.length} verification questions from Found item #${foundItem.id} ("${foundItem.title}") metadata and private clues for lost-item owner #${lostOwnerId}.`
    );

    return created;
  }

  static scoreAnswer(userAnswer: string, expectedKeywords: string[]): boolean {
    const cleaned = userAnswer.trim().toLowerCase();
    if (!cleaned || cleaned.length < 2) return false;

    const answerTokens = cleaned
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    // 1. Direct keyword overlap or substring check
    for (const kw of expectedKeywords) {
      const k = kw.toLowerCase().trim();
      if (!k) continue;
      if (cleaned.includes(k)) return true;
      for (const tok of answerTokens) {
        if (sequenceRatio(tok, k) >= 78) return true;
      }
    }

    // 2. Fuzzy token set ratio against joined expected clues
    const keywordPhrase = expectedKeywords.join(' ');
    if (keywordPhrase && tokenSetRatio(cleaned, keywordPhrase) >= 45) {
      return true;
    }

    return false;
  }

  static evaluateSubmission(
    matchId: number,
    answers: Array<{ question_id: number; answer: string }>
  ): {
    correctCount: number;
    totalCount: number;
    passed: boolean;
    questions: VerificationQuestionRow[];
  } {
    const questions = db
      .prepare('SELECT * FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(matchId) as unknown as VerificationQuestionRow[];

    if (questions.length === 0) {
      throw new Error('No verification questions found for this match.');
    }

    let correctCount = 0;
    const updateStmt = db.prepare(
      'UPDATE verification_questions SET answer = ?, is_correct = ? WHERE id = ?'
    );

    for (const q of questions) {
      const submitted = answers.find((a) => Number(a.question_id) === q.id);
      const answerText = (submitted?.answer || '').trim();
      let expected: string[] = [];
      try {
        expected = JSON.parse(q.expected_keywords_json) as string[];
      } catch {
        expected = [];
      }
      const isCorrect = VerificationAgent.scoreAnswer(answerText, expected);
      if (isCorrect) correctCount += 1;
      updateStmt.run(answerText, isCorrect ? 1 : 0, q.id);
    }

    const updated = db
      .prepare('SELECT * FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(matchId) as unknown as VerificationQuestionRow[];

    const passed = correctCount >= 2;
    VerificationAgent.log(
      matchId,
      passed ? 'Ownership Verified' : 'Verification Failed',
      `Evaluated 3 ownership answers using keyword overlap and fuzzy matching: ${correctCount}/3 passed (threshold: 2/3).`
    );

    return {
      correctCount,
      totalCount: questions.length,
      passed,
      questions: updated,
    };
  }
}
