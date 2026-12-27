export type ReminderKind = 'once' | 'daily';
export type CompletionStatus = 'done' | 'skipped';

export type Group = {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: number;
};

export type Reminder = {
  id: string;
  title: string;
  kind: ReminderKind;
  scheduledAt: number | null;
  minutes: number;
  days: number;
  groupId: string | null;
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
  status: CompletionStatus;
  groupId: string | null;
  groupName: string | null;
  groupColor: string | null;
};

export type User = {
  id: string;
  email: string;
  hasPassword: boolean;
};

export type Snapshot = {
  reminders: Reminder[];
  completions: Completion[];
  groups: Group[];
};
