export type ReminderKind = 'once' | 'daily';

export type Reminder = {
  id: string;
  title: string;
  kind: ReminderKind;
  scheduledAt: number | null;
  minutes: number;
  days: number;
  createdAt: number;
  updatedAt: number;
};

export type Completion = {
  id: string;
  reminderId: string | null;
  title: string;
  kind: ReminderKind;
  scheduledFor: number;
  completedAt: number;
};

export type User = {
  id: string;
  email: string;
};

export type Snapshot = {
  reminders: Reminder[];
  completions: Completion[];
};
