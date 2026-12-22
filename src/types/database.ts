export type BookStatus = 'WISHLIST' | 'OWNED' | 'READING' | 'READ' | 'DROPPED';

export type BookImageType = 'COVER' | 'BACK_COVER' | 'SPINE' | 'ISBN' | 'OTHER';

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string | null;
  author: string | null;
  publisher: string | null;
  isbn_10: string | null;
  isbn_13: string | null;
  language: string | null;
  release_year: number | null;
  description: string | null;
  page_count: number | null;
  cover_url?: string | null;
  google_books_id: string | null;
  open_library_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookImage {
  id: string;
  book_id: string;
  image_url: string;
  storage_path: string | null;
  image_type: BookImageType;
  is_primary: boolean;
  sort_order: number;
  created_at: string;
}

export interface UserBook {
  id: string;
  user_id: string;
  book_id: string;
  status: BookStatus;
  rating: number | null;
  purchase_price: number | null;
  purchase_date: string | null;
  purchase_store: string | null;
  started_reading_at: string | null;
  finished_reading_at: string | null;
  current_page: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MyLibraryItem {
  id: string;
  user_id: string;
  book_id: string;
  title: string;
  subtitle: string | null;
  author: string | null;
  publisher: string | null;
  isbn_10: string | null;
  isbn_13: string | null;
  language: string | null;
  release_year: number | null;
  description: string | null;
  page_count: number | null;
  status: BookStatus;
  rating: number | null;
  purchase_price: number | null;
  purchase_date: string | null;
  purchase_store: string | null;
  started_reading_at: string | null;
  finished_reading_at: string | null;
  current_page: number;
  total_pages: number | null;
  reading_progress: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  cover_url?: string | null;
}

// ================= NOTIFICATION REMINDER TYPES =================
export type NotificationType =
  | 'IMPORTANT_DATE'
  | 'MAINTENANCE_OVERDUE'
  | 'MAINTENANCE_DUE_SOON';

export interface NotificationReminder {
  id: string;
  type: NotificationType;
  title: string;
  description: string;
  dueDate?: string | null;
  severity: 'urgent' | 'warning' | 'info';
  linkHref: string;
  actionText: string;
}

// ================= ENTERTAINMENT =================
export type MediaType = 'MOVIE' | 'SERIES' | 'GAME' | 'PODCAST' | 'ANIME' | 'DOCUMENTARY';
export type MediaStatus = 'WISHLIST' | 'IN_PROGRESS' | 'COMPLETED' | 'DROPPED';

export interface MediaEntry {
  id: string;
  user_id: string;
  title: string;
  media_type: MediaType;
  status: MediaStatus;
  genre: string | null;
  platform: string | null;
  rating: number | null;
  review: string | null;
  poster_url: string | null;
  release_year: number | null;
  director_creator: string | null;
  total_episodes: number | null;
  notes: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

// ================= IMPORTANT DATES =================
export type ImportantDateCalendar = 'SOLAR' | 'LUNAR';
export type DateCategory = 'BIRTHDAY' | 'ANNIVERSARY' | 'REMINDER' | 'HOLIDAY' | 'OTHER';

export interface ImportantDate {
  id: string;
  user_id: string;
  title: string;
  event_date: string;
  calendar_system?: ImportantDateCalendar;
  is_recurring: boolean;
  category: DateCategory;
  person_name: string | null;
  notes: string | null;
  reminder_days_before: number;
  reminder_enabled?: boolean;
  created_at: string;
}

// ================= LIFE MAINTENANCE =================
export type MaintenanceCategory =
  | 'PERSONAL_CARE'
  | 'LAUNDRY'
  | 'CLEANING'
  | 'VEHICLE'
  | 'TECH'
  | 'HEALTH'
  | 'SUBSCRIPTION'
  | 'OTHER';

export type MaintenanceRecurrenceMode =
  | 'AFTER_COMPLETION'
  | 'FIXED_CALENDAR'
  | 'USAGE_BASED';

export interface CustomMaintenanceCategory {
  id: string;
  name: string;
}

export type MaintenanceIntervalUnit = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';

export type MaintenanceUrgency =
  | 'OVERDUE'
  | 'DUE_SOON'
  | 'SNOOZED'
  | 'UPCOMING'
  | 'PAUSED';

export interface MaintenanceItem {
  id: string;
  user_id: string;
  title: string;
  category: MaintenanceCategory;
  custom_category_id?: string | null;
  recurrence_mode: MaintenanceRecurrenceMode;
  interval_value: number;
  interval_unit: MaintenanceIntervalUnit;
  remind_before_days: number;
  last_done_at: string | null;
  next_due_at: string;
  snoozed_until: string | null;
  vehicle_name: string | null;
  interval_km: number | null;
  last_odo: number | null;
  current_odo: number | null;
  estimated_cost: number | null;
  provider_name: string | null;
  provider_contact: string | null;
  auto_renew: boolean;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceLog {
  id: string;
  user_id: string;
  item_id: string;
  done_at: string;
  cost: number | null;
  odo_at_done: number | null;
  provider_name: string | null;
  rating: number | null;
  notes: string | null;
  created_at: string;
}

// ================= ANTI-BURNOUT RHYTHM TRACKER =================
export type RhythmColor = 'emerald' | 'blue' | 'violet' | 'amber' | 'rose';
export type RhythmLogStatus = 'DONE' | 'REST';

export interface RhythmHabit {
  id: string;
  user_id: string;
  title: string;
  weekly_target: number;
  color: RhythmColor;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface RhythmLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string;
  status: RhythmLogStatus;
  note: string | null;
  created_at: string;
}

// ================= WORKOUT LOG =================

export type WorkoutKind = 'STRENGTH' | 'CIRCUIT';
export type WorkoutSlot = 'MORNING' | 'EVENING' | 'ANY';

/** One exercise inside a template. Time-based exercises set `seconds`. */
export interface WorkoutItem {
  name: string;
  sets: number;
  repMin: number | null;
  repMax: number | null;
  seconds: number | null;
  weightKg: number | null;
  restSeconds: number;
  notes: string;
}

export interface WorkoutTemplate {
  id: string;
  user_id: string;
  name: string;
  kind: WorkoutKind;
  rounds: number;
  slot: WorkoutSlot;
  /** ISO weekdays, 1 = Monday ... 7 = Sunday */
  weekdays: number[];
  notes: string | null;
  items: WorkoutItem[];
  /** Estimated kcal, typed in by the user; absent until db/29 has been run. */
  calories?: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Snapshot of the template stored with each session. */
export interface WorkoutPlan {
  calories?: number;
  kind: WorkoutKind;
  rounds: number;
  notes: string | null;
  items: WorkoutItem[];
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  template_id: string | null;
  name: string;
  session_date: string;
  started_at: string;
  finished_at: string | null;
  plan: WorkoutPlan;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutSet {
  id: string;
  user_id: string;
  session_id: string;
  item_name: string;
  set_index: number;
  reps: number | null;
  seconds: number | null;
  weight_kg: number | null;
  created_at: string;
}

export interface BodyMetric {
  id: string;
  user_id: string;
  metric_date: string;
  measured_at: string | null;
  weight_kg: number | null;
  waist_cm: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
