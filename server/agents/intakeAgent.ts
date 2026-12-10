import { db, ItemRow } from '../database.ts';
import { saveUploadedImage } from '../services/imageService.ts';

const CANONICAL_CATEGORIES = [
  'ID Card',
  'Phone',
  'Wallet',
  'Books',
  'Accessories',
  'Electronics',
] as const;

export function normalizeCategory(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  const map: Record<string, string> = {
    'id card': 'ID Card',
    'id': 'ID Card',
    'card': 'ID Card',
    'lanyard': 'ID Card',
    'phone': 'Phone',
    'smartphone': 'Phone',
    'mobile': 'Phone',
    'wallet': 'Wallet',
    'purse': 'Wallet',
    'book': 'Books',
    'books': 'Books',
    'textbook': 'Books',
    'notebook': 'Books',
    'accessories': 'Accessories',
    'accessory': 'Accessories',
    'keys': 'Accessories',
    'glasses': 'Accessories',
    'bag': 'Accessories',
    'electronics': 'Electronics',
    'electronic': 'Electronics',
    'headphones': 'Electronics',
    'laptop': 'Electronics',
    'charger': 'Electronics',
  };
  if (map[cleaned]) return map[cleaned];
  const exact = CANONICAL_CATEGORIES.find((c) => c.toLowerCase() === cleaned);
  return exact || 'Accessories';
}

export function normalizeLocation(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Campus Center';
  return trimmed
    .split(' ')
    .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

export interface IntakeInput {
  userId: number;
  reportType: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  location: string;
  occurredAt: string;
  file?: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  };
}

export class IntakeAgent {
  static log(matchId: number | null, action: string, reasoning: string): void {
    db.prepare(
      'INSERT INTO agent_logs (match_id, agent_name, action, reasoning) VALUES (?, ?, ?, ?)'
    ).run(matchId, 'IntakeAgent', action, reasoning);
  }

  static async processSubmission(input: IntakeInput): Promise<{ item: ItemRow; reasoning: string }> {
    const title = input.title.trim();
    const description = input.description.trim();
    if (!title || title.length < 3) {
      throw new Error('Title must be at least 3 characters.');
    }
    if (!description || description.length < 6) {
      throw new Error('Description must be at least 6 characters.');
    }
    if (input.reportType !== 'lost' && input.reportType !== 'found') {
      throw new Error('Report type must be either "lost" or "found".');
    }

    const category = normalizeCategory(input.category);
    const location = normalizeLocation(input.location);
    const occurredAt = input.occurredAt?.trim() || new Date().toISOString();

    let imagePath: string | null = null;
    let imageHash: string | null = null;
    if (input.file) {
      const saved = await saveUploadedImage(input.file);
      imagePath = saved.imagePath;
      imageHash = saved.imageHash;
    }

    const result = db
      .prepare(
        `INSERT INTO items (user_id, report_type, title, description, category, location, occurred_at, image_path, image_hash, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`
      )
      .run(
        input.userId,
        input.reportType,
        title,
        description,
        category,
        location,
        occurredAt,
        imagePath,
        imageHash
      );

    const item = db
      .prepare('SELECT * FROM items WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as ItemRow;

    const hashNote = imageHash
      ? `extracted 64-bit perceptual hash (${imageHash.slice(0, 8)}...)`
      : 'no image uploaded (text/metadata weights adjusted)';
    const reasoning = `Validated ${input.reportType} report "${title}", normalized category to "${category}" at "${location}", and ${hashNote}.`;

    IntakeAgent.log(null, 'Item Registered', reasoning);
    return { item, reasoning };
  }
}
