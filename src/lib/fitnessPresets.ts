import type { WorkoutItem, WorkoutKind, WorkoutSlot } from '../types/database.ts';

export interface WorkoutPreset {
  key: string;
  name: string;
  kind: WorkoutKind;
  rounds: number;
  slot: WorkoutSlot;
  weekdays: number[];
  notes: string;
  items: WorkoutItem[];
}

const reps = (name: string, n: number, restSeconds = 45, notes = ''): WorkoutItem => ({
  name,
  sets: 1,
  repMin: n,
  repMax: n,
  seconds: null,
  weightKg: null,
  restSeconds,
  notes,
});

/** Starting points based on the programme in the calendar. Edited before saving. */
export const WORKOUT_PRESETS: WorkoutPreset[] = [
  {
    key: 'morning-boost',
    name: 'Morning Boost',
    kind: 'CIRCUIT',
    rounds: 2,
    slot: 'MORNING',
    weekdays: [],
    notes:
      'Khởi động 3 phút. Nghỉ 30–60 giây giữa bài, 60–90 giây giữa vòng. Không tập đến kiệt sức; nếu kỹ thuật xuống ở vòng 2 thì dừng bài đó. Giữ thân thẳng, hạ người trong 2 giây.',
    items: [
      reps('Decline Push-up', 5, 30, 'Kê chân lên sofa chắc chắn'),
      reps('Push-up', 15, 45),
      reps('Jumping Jack', 50, 30),
      { ...reps('Plank', 0, 45), repMin: null, repMax: null, seconds: 120 },
      reps('High Knees', 60, 30),
      reps('Mountain Climber', 40, 30),
      reps('Squat', 30, 45),
    ],
  },
  {
    key: 'legs',
    name: 'Reset 02 · Legs',
    kind: 'STRENGTH',
    rounds: 1,
    slot: 'EVENING',
    weekdays: [],
    notes:
      'Giữ tạ, tăng rep có chọn lọc. Khởi động 5 phút, gồm 1 hiệp nhẹ của bài đầu. Dừng hiệp khi còn làm được 2–3 rep đúng form. Không thử tạ nặng nếu ngủ kém; khi đó giữ rep hoặc bỏ 1 hiệp bài phụ.',
    items: [
      { name: 'Dumbbell Squat', sets: 3, repMin: 12, repMax: 15, seconds: null, weightKg: 8.5, restSeconds: 105, notes: 'Hai tạ 8,5 kg' },
      { name: 'Romanian Deadlift', sets: 3, repMin: 10, repMax: 12, seconds: null, weightKg: 8.5, restSeconds: 105, notes: 'Không quá 12 rep' },
      { name: 'Reverse Lunge', sets: 2, repMin: 8, repMax: 10, seconds: null, weightKg: 8.5, restSeconds: 75, notes: 'Mỗi chân' },
      { name: 'Calf Raise', sets: 2, repMin: 15, repMax: 20, seconds: null, weightKg: 8.5, restSeconds: 60, notes: '' },
    ],
  },
];
