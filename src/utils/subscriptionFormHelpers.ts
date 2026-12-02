// Draft builders, validation, and toggle state helpers for the subscription form modal.

import type {
  CalendarDuration,
  Cycle,
  Subscription,
  UserSettings,
} from '../types/subscription';
import {
  defaultRenewalDate,
  defaultTrialEndDate,
  formatLocalYMD,
  getDefaultReminderYMD,
  isValidYMD,
} from './subscriptionMath';

export type SubscriptionDateField = 'trialEnd' | 'nextBilling' | 'renewal' | 'customReminder';

export interface SubscriptionFormValues {
  name: string;
  price: number;
  cycle: Cycle;
  nextBillingDate: string;
  renewalDate: string;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number;
  isTrial: number;
  trialEndDate: string | null;
  notificationsEnabled: number;
  customReminderDate: string | null;
  reminderTime: string;
  syncCalendar: boolean;
  calendarTime: string;
  calendarDuration: CalendarDuration;
}

export interface SubscriptionFormDraft {
  name: string;
  price: string;
  cycle: Cycle;
  isTrial: boolean;
  trackCancellation: boolean;
  trialEndDate: string;
  renewalDate: string;
  nextBillingDate: string;
  minTermMonths: string;
  noticeDays: string;
  notificationsEnabled: boolean;
  useCustomReminderDate: boolean;
  customReminderDate: string;
  reminderTime: string;
  syncCalendar: boolean;
  calendarTime: string;
  calendarDuration: CalendarDuration;
}

export type SubscriptionValidationResult =
  | { ok: true; values: SubscriptionFormValues }
  | { ok: false; title: string; message: string };

export const BILLING_CYCLES: Cycle[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

export const CALENDAR_DURATION_OPTIONS: { value: CalendarDuration; label: string }[] = [
  { value: 30, label: '30 min' },
  { value: 60, label: '60 min' },
  { value: 0, label: 'All-day' },
];

// Populate the form from an existing sub when editing, or fall back to user settings defaults
export function buildInitialSubscriptionFormDraft(
  initialSubscription: Subscription | null,
  settings: UserSettings
): SubscriptionFormDraft {
  if (initialSubscription) {
    return {
      name: initialSubscription.name,
      price: String(initialSubscription.price),
      cycle: initialSubscription.cycle,
      isTrial: initialSubscription.isTrial === 1,
      trackCancellation: initialSubscription.trackCancellation === 1,
      trialEndDate: initialSubscription.trialEndDate || defaultTrialEndDate(),
      renewalDate: initialSubscription.renewalDate,
      nextBillingDate: initialSubscription.nextBillingDate || initialSubscription.renewalDate,
      minTermMonths:
        initialSubscription.minTermMonths !== null
          ? String(initialSubscription.minTermMonths)
          : '',
      noticeDays: String(initialSubscription.noticeDays),
      notificationsEnabled: initialSubscription.notificationsEnabled === 1,
      useCustomReminderDate: !!initialSubscription.customReminderDate,
      customReminderDate:
        initialSubscription.customReminderDate || getDefaultReminderYMD(initialSubscription),
      reminderTime: initialSubscription.reminderTime || settings.defaultReminderTime,
      syncCalendar: !!initialSubscription.calendarEventId,
      calendarTime: initialSubscription.calendarTime || settings.defaultCalendarTime,
      calendarDuration: initialSubscription.calendarDuration,
    };
  }

  const defRenewal = defaultRenewalDate();
  const defTrial = defaultTrialEndDate();

  return {
    name: '',
    price: '',
    cycle: 'monthly',
    isTrial: false,
    trackCancellation: false,
    trialEndDate: defTrial,
    renewalDate: defRenewal,
    nextBillingDate: defRenewal,
    minTermMonths: '',
    noticeDays: '14',
    notificationsEnabled: true,
    useCustomReminderDate: false,
    customReminderDate: getDefaultReminderYMD({
      isTrial: 0,
      trialEndDate: null,
      renewalDate: defRenewal,
      noticeDays: 14,
    }),
    reminderTime: settings.defaultReminderTime,
    syncCalendar: settings.defaultSyncCalendar,
    calendarTime: settings.defaultCalendarTime,
    calendarDuration: settings.defaultCalendarDuration,
  };
}

export function validateSubscriptionFormDraft(
  draft: SubscriptionFormDraft
): SubscriptionValidationResult {
  const trimmedName = draft.name.trim();
  // Support comma decimals like "9,99" from German/European keyboards
  const parsedPrice = parseFloat(draft.price.replace(',', '.'));
  const trimmedMinTerm = draft.minTermMonths.trim();
  const parsedMinTerm = trimmedMinTerm === '' ? null : parseInt(trimmedMinTerm, 10);
  const parsedNotice = Math.max(0, parseInt(draft.noticeDays, 10) || 0);
  const showCancellationControls = draft.isTrial || draft.trackCancellation;

  if (!trimmedName) {
    return {
      ok: false,
      title: 'Invalid input',
      message: 'Please enter a subscription name.',
    };
  }

  // Free trials can have a 0 post-trial price; regular subs must be greater than 0
  if (isNaN(parsedPrice) || (draft.isTrial ? parsedPrice < 0 : parsedPrice <= 0)) {
    return {
      ok: false,
      title: 'Invalid price',
      message: draft.isTrial
        ? 'Enter the price in € that will be charged after the trial (0 or higher).'
        : 'Enter a valid price in € greater than 0.',
    };
  }

  if (parsedMinTerm !== null && (isNaN(parsedMinTerm) || parsedMinTerm < 0)) {
    return {
      ok: false,
      title: 'Invalid minimum term',
      message: 'Minimum contract term must be 0 or more months.',
    };
  }

  const effectiveNextBilling = draft.isTrial ? draft.trialEndDate : draft.nextBillingDate;
  const effectiveRenewal = draft.isTrial
    ? draft.trialEndDate
    : draft.trackCancellation
      ? draft.renewalDate
      : draft.nextBillingDate;

  if (!isValidYMD(effectiveRenewal) || !isValidYMD(effectiveNextBilling)) {
    return {
      ok: false,
      title: 'Invalid date',
      message: 'Please pick valid dates.',
    };
  }

  if (
    showCancellationControls &&
    draft.useCustomReminderDate &&
    !isValidYMD(draft.customReminderDate)
  ) {
    return {
      ok: false,
      title: 'Invalid reminder date',
      message: 'Please pick a valid custom reminder date.',
    };
  }

  return {
    ok: true,
    values: {
      name: trimmedName,
      price: parsedPrice,
      cycle: draft.cycle,
      nextBillingDate: effectiveNextBilling,
      renewalDate: effectiveRenewal,
      minTermMonths: parsedMinTerm,
      noticeDays: showCancellationControls ? parsedNotice : 0,
      trackCancellation: showCancellationControls ? 1 : 0,
      isTrial: draft.isTrial ? 1 : 0,
      trialEndDate: draft.isTrial ? draft.trialEndDate : null,
      notificationsEnabled: showCancellationControls && draft.notificationsEnabled ? 1 : 0,
      customReminderDate:
        showCancellationControls && draft.useCustomReminderDate
          ? draft.customReminderDate
          : null,
      reminderTime: draft.reminderTime,
      syncCalendar: showCancellationControls && draft.syncCalendar,
      calendarTime: draft.calendarTime,
      calendarDuration: draft.calendarDuration,
    },
  };
}

// Adjust default notice period and reminder preview when switching free trial on or off
export function applyTrialToggleToDraft(
  prev: SubscriptionFormDraft,
  nextIsTrial: boolean,
  isEdit: boolean
): SubscriptionFormDraft {
  let nextNoticeDays = prev.noticeDays;
  if (nextIsTrial && prev.noticeDays === '14' && !isEdit) {
    nextNoticeDays = '0';
  } else if (!nextIsTrial && prev.noticeDays === '0' && !isEdit) {
    nextNoticeDays = '14';
  }

  const nextCustomReminder =
    nextIsTrial && !prev.useCustomReminderDate
      ? getDefaultReminderYMD({
          isTrial: 1,
          trialEndDate: prev.trialEndDate,
          renewalDate: prev.trialEndDate,
          noticeDays: 0,
        })
      : prev.customReminderDate;

  return {
    ...prev,
    isTrial: nextIsTrial,
    noticeDays: nextNoticeDays,
    customReminderDate: nextCustomReminder,
  };
}

export function applyTrackCancellationToggleToDraft(
  prev: SubscriptionFormDraft,
  nextTrack: boolean,
  isEdit: boolean
): SubscriptionFormDraft {
  return {
    ...prev,
    trackCancellation: nextTrack,
    noticeDays: nextTrack && prev.noticeDays === '0' && !prev.isTrial ? '14' : prev.noticeDays,
    notificationsEnabled:
      nextTrack && !prev.notificationsEnabled && !isEdit ? true : prev.notificationsEnabled,
  };
}

// Keep nextBillingDate and renewalDate linked until the user edits them separately
export function applyPickedDateToDraft(
  prev: SubscriptionFormDraft,
  field: SubscriptionDateField | null,
  ymd: string
): SubscriptionFormDraft {
  switch (field) {
    case 'trialEnd':
      return { ...prev, trialEndDate: ymd };
    case 'nextBilling':
      return {
        ...prev,
        nextBillingDate: ymd,
        renewalDate: prev.renewalDate === prev.nextBillingDate ? ymd : prev.renewalDate,
      };
    case 'renewal':
      return {
        ...prev,
        renewalDate: ymd,
        nextBillingDate:
          prev.nextBillingDate === prev.renewalDate ? ymd : prev.nextBillingDate,
      };
    case 'customReminder':
      return { ...prev, customReminderDate: ymd };
    default:
      return prev;
  }
}

export function getDatePickerMetadata(
  draft: SubscriptionFormDraft,
  field: SubscriptionDateField | null
): { value: string; title: string } {
  switch (field) {
    case 'trialEnd':
      return { value: draft.trialEndDate, title: 'First Charge / Trial End Date' };
    case 'nextBilling':
      return { value: draft.nextBillingDate, title: 'Next Billing Date' };
    case 'renewal':
      return { value: draft.renewalDate, title: 'Contract Renewal Date' };
    case 'customReminder':
      return { value: draft.customReminderDate, title: 'Custom Reminder Date' };
    default:
      return { value: formatLocalYMD(new Date()), title: 'Select Date' };
  }
}
