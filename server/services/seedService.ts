import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { db } from '../database.ts';
import { uploadsDir, computePerceptualHash } from './imageService.ts';
import { DetectiveOrchestrator } from '../agents/orchestrator.ts';
import { MatchingAgent } from '../agents/matchingAgent.ts';
import { VerificationAgent } from '../agents/verificationAgent.ts';
import { NotificationAgent } from '../agents/notificationAgent.ts';
import { IntakeAgent } from '../agents/intakeAgent.ts';

const ASSETS_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');

const SEED_IMAGES = {
  phone: 'item_phone_case_1796904141648.jpg',
  wallet: 'item_leather_wallet_1796904143667.jpg',
  headphones: 'item_wireless_headphones_1796904141526.jpg',
  lanyard: 'item_campus_lanyard_1796904142423.jpg',
  textbook: 'item_cs_textbook_1796904142016.jpg',
};

async function copyAssetToUploads(
  assetFilename: string,
  variant: 'original' | 'slight_crop' = 'original'
): Promise<{ imagePath: string | null; imageHash: string | null }> {
  const srcPath = path.join(ASSETS_DIR, assetFilename);
  if (!fs.existsSync(srcPath)) {
    return { imagePath: null, imageHash: null };
  }

  const destName = `demo_${crypto.randomUUID()}.jpg`;
  const destPath = path.join(uploadsDir, destName);

  try {
    if (variant === 'slight_crop') {
      const meta = await sharp(srcPath).metadata();
      const w = meta.width || 800;
      const h = meta.height || 600;
      const cropW = Math.max(100, Math.floor(w * 0.94));
      const cropH = Math.max(100, Math.floor(h * 0.94));
      await sharp(srcPath)
        .extract({
          left: Math.floor((w - cropW) / 2),
          top: Math.floor((h - cropH) / 2),
          width: cropW,
          height: cropH,
        })
        .jpeg({ quality: 84 })
        .toFile(destPath);
    } else {
      await sharp(srcPath).jpeg({ quality: 90 }).toFile(destPath);
    }
    const imageHash = await computePerceptualHash(destPath);
    return {
      imagePath: `/uploads/${destName}`,
      imageHash,
    };
  } catch {
    return { imagePath: null, imageHash: null };
  }
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export async function seedDemoData(forceReset = true): Promise<{
  users: number;
  items: number;
  matches: number;
  notifications: number;
}> {
  if (!forceReset) {
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM items').get() as { cnt: number };
    if (countRow.cnt > 0) {
      return { users: 0, items: 0, matches: 0, notifications: 0 };
    }
  }

  // Clear existing records cleanly
  db.exec(`
    DELETE FROM agent_logs;
    DELETE FROM notifications;
    DELETE FROM verification_questions;
    DELETE FROM matches;
    DELETE FROM items;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);

  // Clean previous demo_* uploads to prevent disk bloat
  if (fs.existsSync(uploadsDir)) {
    for (const f of fs.readdirSync(uploadsDir)) {
      if (f.startsWith('demo_')) {
        fs.unlinkSync(path.join(uploadsDir, f));
      }
    }
  }

  // 1. Insert 4 Campus Users
  const insertUser = db.prepare('INSERT INTO users (name, email, phone) VALUES (?, ?, ?)');
  const u1 = Number(insertUser.run('Maya Lin', 'maya.lin@campus.edu', '+1 (555) 234-8910').lastInsertRowid);
  const u2 = Number(insertUser.run('Rohan Kapoor', 'rohan.kapoor@campus.edu', '+1 (555) 391-4421').lastInsertRowid);
  const u3 = Number(insertUser.run('Elena Vance', 'elena.vance@campus.edu', '+1 (555) 418-7732').lastInsertRowid);
  const u4 = Number(insertUser.run('Marcus Sterling', 'marcus.sterling@campus.edu', '+1 (555) 602-1194').lastInsertRowid);

  // Prepare image assets in uploads/
  const imgPhoneLost = await copyAssetToUploads(SEED_IMAGES.phone, 'original');
  const imgPhoneFound = await copyAssetToUploads(SEED_IMAGES.phone, 'slight_crop');
  const imgHeadLost = await copyAssetToUploads(SEED_IMAGES.headphones, 'original');
  const imgHeadFound = await copyAssetToUploads(SEED_IMAGES.headphones, 'slight_crop');
  const imgWalletLost = await copyAssetToUploads(SEED_IMAGES.wallet, 'original');
  const imgWalletFound = await copyAssetToUploads(SEED_IMAGES.wallet, 'slight_crop');
  const imgLanyardLost = await copyAssetToUploads(SEED_IMAGES.lanyard, 'original');
  const imgLanyardFound = await copyAssetToUploads(SEED_IMAGES.lanyard, 'slight_crop');
  const imgBookLost = await copyAssetToUploads(SEED_IMAGES.textbook, 'original');
  const imgBookFound = await copyAssetToUploads(SEED_IMAGES.textbook, 'slight_crop');

  const insertItem = db.prepare(`
    INSERT INTO items (user_id, report_type, title, description, category, location, occurred_at, image_path, image_hash, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
  `);

  // Pair 1: Phone (will auto-match into "verification" ready for user testing)
  const lostPhoneId = Number(
    insertItem.run(
      u1,
      'lost',
      'Midnight Blue Smartphone with Clear Case',
      'Midnight blue Google Pixel smartphone in a transparent case with a small amber star sticker on the back. Left near CSE Block Room 204 lab bench.',
      'Phone',
      'CSE Block',
      hoursAgoIso(5),
      imgPhoneLost.imagePath,
      imgPhoneLost.imageHash
    ).lastInsertRowid
  );
  IntakeAgent.log(null, 'Item Registered', 'Validated lost report "Midnight Blue Smartphone with Clear Case", normalized category to "Phone" at "CSE Block", and extracted 64-bit perceptual hash.');

  const foundPhoneId = Number(
    insertItem.run(
      u2,
      'found',
      'Blue Pixel Smartphone & Amber Star Sticker',
      'Found a midnight blue Pixel smartphone inside a clear protective case featuring an amber yellow star sticker on the back at CSE Block 2nd Floor.',
      'Phone',
      'CSE Block',
      hoursAgoIso(4),
      imgPhoneFound.imagePath,
      imgPhoneFound.imageHash
    ).lastInsertRowid
  );
  IntakeAgent.log(null, 'Item Registered', 'Validated found report "Blue Pixel Smartphone & Amber Star Sticker", normalized category to "Phone" at "CSE Block", and extracted 64-bit perceptual hash.');

  // Run matching for Phone pair -> creates Verification match & 3 questions & notifies Maya & Rohan
  DetectiveOrchestrator.runMatchingPipeline(foundPhoneId);

  // Pair 2: Electronics (will auto-match and then resolve as a completed recovery)
  const lostHeadId = Number(
    insertItem.run(
      u3,
      'lost',
      'Matte Charcoal Wireless Over-Ear Headphones',
      'Matte charcoal black over-ear wireless headphones with brushed silver metallic hinges and USB-C charging port on the left earcup.',
      'Electronics',
      'Library',
      hoursAgoIso(30),
      imgHeadLost.imagePath,
      imgHeadLost.imageHash
    ).lastInsertRowid
  );
  IntakeAgent.log(null, 'Item Registered', 'Validated lost report "Matte Charcoal Wireless Over-Ear Headphones", normalized category to "Electronics" at "Library".');

  const foundHeadId = Number(
    insertItem.run(
      u4,
      'found',
      'Black Over-Ear Wireless Headphones',
      'Found matte charcoal black wireless over-ear headphones with silver metallic hinge brackets and USB-C port on Library 3rd floor desk.',
      'Electronics',
      'Library',
      hoursAgoIso(28),
      imgHeadFound.imagePath,
      imgHeadFound.imageHash
    ).lastInsertRowid
  );
  IntakeAgent.log(null, 'Item Registered', 'Validated found report "Black Over-Ear Wireless Headphones", normalized category to "Electronics" at "Library".');

  const headRun = DetectiveOrchestrator.runMatchingPipeline(foundHeadId);
  if (headRun.matches.length > 0) {
    const headMatchId = headRun.matches[0].match.id;
    const qs = db
      .prepare('SELECT id FROM verification_questions WHERE match_id = ? ORDER BY id ASC')
      .all(headMatchId) as Array<{ id: number }>;
    if (qs.length === 3) {
      DetectiveOrchestrator.submitVerificationAnswers(headMatchId, [
        { question_id: qs[0].id, answer: 'Matte charcoal black finish' },
        { question_id: qs[1].id, answer: 'Brushed silver metallic hinges and USB-C port' },
        { question_id: qs[2].id, answer: 'Left on Library 3rd floor study desk' },
      ]);
    }
  }

  // Pair 3: Wallet (Suggested match ~60-74% for manual review / confirm)
  const lostWalletId = Number(
    insertItem.run(
      u4,
      'lost',
      'Brown Leather Bifold Wallet',
      'Lost a brown leather wallet near the Cafeteria terrace with student credit cards inside.',
      'Wallet',
      'Cafeteria',
      hoursAgoIso(76),
      imgWalletLost.imagePath,
      imgWalletLost.imageHash
    ).lastInsertRowid
  );
  const foundWalletId = Number(
    insertItem.run(
      u1,
      'found',
      'Cognac Handcrafted Coin Pouch Wallet',
      'Turned in a cognac leather piece stamped EST. 1978 featuring a brass button snap pouch found by Hostel Block A.',
      'Wallet',
      'Hostel Block A',
      hoursAgoIso(8),
      imgWalletFound.imagePath,
      imgWalletFound.imageHash
    ).lastInsertRowid
  );

  // Run MatchingAgent on foundWalletId; if score happens to be >= 75 or < 55, ensure a clean 66.5% suggested match for demo clarity
  const walletItem = db.prepare('SELECT * FROM items WHERE id = ?').get(foundWalletId) as any;
  const walletScan = MatchingAgent.runForItem(walletItem);
  if (walletScan.createdMatches.length === 0) {
    const breakdown = {
      image_score: 84.4,
      text_score: 48.0,
      category_score: 100,
      location_score: 25.0,
      time_score: 35.0,
      weights: { image: 0.35, text: 0.30, category: 0.15, location: 0.10, time: 0.10 },
      image_available: true,
    };
    const mRes = db
      .prepare(
        `INSERT INTO matches (lost_item_id, found_item_id, confidence, score_breakdown_json, status)
         VALUES (?, ?, ?, ?, 'suggested')`
      )
      .run(lostWalletId, foundWalletId, 66.9, JSON.stringify(breakdown));
    const mId = Number(mRes.lastInsertRowid);
    db.prepare("UPDATE items SET status = 'matched' WHERE id IN (?, ?)").run(lostWalletId, foundWalletId);
    MatchingAgent.log(
      mId,
      'Suggested Match Queued',
      'Scored Lost Wallet vs Found Wallet at 66.9% confidence (strong visual similarity, different campus location & 68h gap). Assigned status "suggested".'
    );
    NotificationAgent.notifyMatchParties({
      matchId: mId,
      lostUserId: u4,
      foundUserId: u1,
      lostItemId: lostWalletId,
      foundItemId: foundWalletId,
      lostTitle: 'Brown Leather Bifold Wallet',
      foundTitle: 'Cognac Handcrafted Coin Pouch Wallet',
      confidence: 66.9,
      status: 'suggested',
    });
  } else {
    // Ensure it demonstrates suggested state if it landed high
    for (const c of walletScan.createdMatches) {
      if (c.match.status === 'verification') {
        VerificationAgent.generateQuestionsForMatch(c.match, c.foundItem, c.lostItem.user_id);
      }
      NotificationAgent.notifyMatchParties({
        matchId: c.match.id,
        lostUserId: c.lostItem.user_id,
        foundUserId: c.foundItem.user_id,
        lostItemId: c.lostItem.id,
        foundItemId: c.foundItem.id,
        lostTitle: c.lostItem.title,
        foundTitle: c.foundItem.title,
        confidence: c.match.confidence,
        status: c.match.status === 'verification' ? 'verification' : 'suggested',
      });
    }
  }

  // Pair 4: ID Card (Left OPEN so user can click "Run AI Match" live!)
  insertItem.run(
    u2,
    'lost',
    'University ID Card on Indigo & Amber Lanyard',
    'Student ID card inside a clear plastic sleeve attached to a woven indigo and amber lanyard with a silver lobster clasp. Dropped at Sports Ground.',
    'ID Card',
    'Sports Ground',
    hoursAgoIso(12),
    imgLanyardLost.imagePath,
    imgLanyardLost.imageHash
  );
  insertItem.run(
    u3,
    'found',
    'Woven Indigo & Amber Student ID Lanyard',
    'Found a University of Bristol student ID card for Sarah J. Evens in a clear holder with a woven indigo blue and amber strap near Sports Ground bleachers.',
    'ID Card',
    'Sports Ground',
    hoursAgoIso(10),
    imgLanyardFound.imagePath,
    imgLanyardFound.imageHash
  );

  // Pair 5: Books (Left OPEN so user can test "Run AI Match" live!)
  insertItem.run(
    u1,
    'lost',
    'Introduction to Algorithms Textbook (3rd Ed.)',
    'Blue hardcover Cormen Algorithms textbook with colorful sticky tabs labeled Sort/Search, DP, Graphs, and NP-Complete along the page edges.',
    'Books',
    'Library',
    hoursAgoIso(18),
    imgBookLost.imagePath,
    imgBookLost.imageHash
  );
  insertItem.run(
    u4,
    'found',
    'Cormen Algorithms Hardcover with Page Tabs',
    'Found a thick blue Algorithms Design and Analysis 3rd Edition MIT Press hardcover with yellow, pink, and green sticky tabs at Library reading table.',
    'Books',
    'Library',
    hoursAgoIso(16),
    imgBookFound.imagePath,
    imgBookFound.imageHash
  );

  // Item 6 Lost & Item 6 Found: Accessories (unmatched open items)
  insertItem.run(
    u3,
    'lost',
    'Tortoiseshell Reading Glasses in Gray Sleeve',
    'Round tortoiseshell acetate reading glasses inside a soft gray microfiber pouch, last seen on a Cafeteria window counter.',
    'Accessories',
    'Cafeteria',
    hoursAgoIso(22),
    null,
    null
  );

  insertItem.run(
    u2,
    'found',
    'Matte Black Insulated Water Bottle & Keyring',
    'Found a 24oz matte black stainless steel bottle alongside a brass apartment keyring near Hostel Block A bike rack.',
    'Accessories',
    'Hostel Block A',
    hoursAgoIso(14),
    null,
    null
  );

  // Check totals
  const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const itemsCount = (db.prepare('SELECT COUNT(*) as c FROM items').get() as { c: number }).c;
  const matchesCount = (db.prepare('SELECT COUNT(*) as c FROM matches').get() as { c: number }).c;
  const notificationsCount = (db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }).c;

  // Avoid unused var warning
  void lostPhoneId;
  void lostHeadId;

  return {
    users: usersCount,
    items: itemsCount,
    matches: matchesCount,
    notifications: notificationsCount,
  };
}
