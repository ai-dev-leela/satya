import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface Item {
  id: number;
  user_id: number;
  report_type: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  location: string;
  occurred_at: string;
  image_path: string | null;
  image_hash: string | null;
  status: 'open' | 'matched' | 'verification' | 'resolved';
  created_at: string;
  reporter_name?: string;
  reporter_email?: string;
  reporter_phone?: string;
  match_count?: number;
}

export interface ScoreBreakdown {
  image_score: number | null;
  text_score: number;
  category_score: number;
  location_score: number;
  time_score: number;
  weights?: {
    image: number;
    text: number;
    category: number;
    location: number;
    time: number;
  };
  image_available?: boolean;
}

export interface VerificationQuestion {
  id: number;
  match_id: number;
  question: string;
  asked_to_user_id: number;
  answer: string | null;
  is_correct: number | null;
  created_at: string;
}

export interface MatchRecord {
  id: number;
  lost_item_id: number;
  found_item_id: number;
  confidence: number;
  score_breakdown_json: string;
  score_breakdown: ScoreBreakdown;
  status: 'suggested' | 'verification' | 'confirmed' | 'rejected';
  retry_count: number;
  created_at: string;
  lost_item: Item;
  found_item: Item;
  lost_user: User | null;
  found_user: User | null;
  questions?: VerificationQuestion[];
  agent_logs?: AgentLog[];
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  related_item_id: number | null;
  related_match_id: number | null;
  created_at: string;
  user_name?: string;
  user_email?: string;
}

export interface AgentLog {
  id: number;
  match_id: number | null;
  agent_name: string;
  action: string;
  reasoning: string;
  created_at: string;
}

export interface DashboardStats {
  total_lost: number;
  total_found: number;
  matches_found: number;
  items_returned: number;
  verification_pending: number;
  open_items: number;
  recent_items: Item[];
  recent_matches: MatchRecord[];
  agent_timeline: AgentLog[];
}

export const CATEGORIES = [
  'ID Card',
  'Phone',
  'Wallet',
  'Books',
  'Accessories',
  'Electronics',
] as const;

export const CAMPUS_LOCATIONS = [
  'Library',
  'CSE Block',
  'Cafeteria',
  'Hostel Block A',
  'Sports Ground',
] as const;

export async function fetchUsers(): Promise<User[]> {
  const { data } = await api.get<User[]>('/users');
  return data;
}

export async function upsertUser(payload: { name: string; email: string; phone?: string }): Promise<User> {
  const { data } = await api.post<User>('/users', payload);
  return data;
}

export async function fetchItems(params?: {
  type?: string;
  status?: string;
  category?: string;
  q?: string;
}): Promise<Item[]> {
  const { data } = await api.get<Item[]>('/items', { params });
  return data;
}

export async function fetchItemDetail(id: number): Promise<{
  item: Item;
  matches: MatchRecord[];
  agent_logs: AgentLog[];
}> {
  const { data } = await api.get(`/items/${id}`);
  return data;
}

export async function submitItemForm(formData: FormData): Promise<{
  item: Item;
  matches: MatchRecord[];
  agent_logs: AgentLog[];
}> {
  const { data } = await api.post('/items', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteItem(id: number): Promise<void> {
  await api.delete(`/items/${id}`);
}

export async function runMatchingForItem(itemId: number): Promise<{
  evaluated_count: number;
  new_matches_created: number;
  matches: MatchRecord[];
}> {
  const { data } = await api.post(`/matches/run/${itemId}`);
  return data;
}

export async function fetchMatches(status?: string): Promise<MatchRecord[]> {
  const { data } = await api.get<MatchRecord[]>('/matches', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function fetchMatchDetail(id: number): Promise<MatchRecord> {
  const { data } = await api.get<MatchRecord>(`/matches/${id}`);
  return data;
}

export async function confirmMatch(id: number): Promise<MatchRecord> {
  const { data } = await api.post<MatchRecord>(`/matches/${id}/confirm`);
  return data;
}

export async function rejectMatch(id: number): Promise<MatchRecord> {
  const { data } = await api.post<MatchRecord>(`/matches/${id}/reject`);
  return data;
}

export async function fetchVerificationQuestions(matchId: number): Promise<{
  match: MatchRecord;
  questions: VerificationQuestion[];
}> {
  const { data } = await api.get(`/verification/${matchId}/questions`);
  return data;
}

export async function submitVerificationAnswers(
  matchId: number,
  answers: Array<{ question_id: number; answer: string }>
): Promise<{
  passed: boolean;
  correctCount: number;
  totalCount: number;
  match: MatchRecord;
  questions: VerificationQuestion[];
  retryAllowed: boolean;
}> {
  const { data } = await api.post(`/verification/${matchId}/answer`, { answers });
  return data;
}

export async function retryVerification(matchId: number): Promise<{
  match: MatchRecord;
  questions: VerificationQuestion[];
}> {
  const { data } = await api.post(`/verification/${matchId}/retry`);
  return data;
}

export async function fetchVerificationResult(matchId: number): Promise<{
  match: MatchRecord;
  correct_count: number;
  total_count: number;
  answered_count: number;
  passed: boolean;
  retry_allowed: boolean;
  questions: VerificationQuestion[];
}> {
  const { data } = await api.get(`/verification/${matchId}/result`);
  return data;
}

export async function fetchNotifications(userId?: number): Promise<NotificationItem[]> {
  const url = userId ? `/notifications/${userId}` : '/notifications';
  const { data } = await api.get<NotificationItem[]>(url);
  return data;
}

export async function markNotificationRead(id: number): Promise<NotificationItem> {
  const { data } = await api.post<NotificationItem>(`/notifications/${id}/read`);
  return data;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/dashboard/stats');
  return data;
}

export async function seedDemoDataset(): Promise<{ message: string }> {
  const { data } = await api.post('/seed');
  return data;
}
