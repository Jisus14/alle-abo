// Draft builders, validation, and toggle state helpers for the subscription form modal.

import {
  extractDayFromYMD,
  type CalendarDuration,
  type Cycle,
  type ReminderLeadDays,
  type Subscription,
  type SubscriptionCategory,
  type UserSettings,
} from '../types/subscription';
import {
  defaultRenewalDate,
  defaultTrialEndDate,
  formatLocalYMD,
  getDefaultReminderYMD,
  isValidYMD,
  sanitizeExternalUrl,
} from './subscriptionMath';

export type SubscriptionDateField =
  | 'trialEnd'
  | 'nextBilling'
  | 'renewal'
  | 'customReminder'
  | 'contractEnd';

export interface SubscriptionFormValues {
  name: string;
  price: number;
  cycle: Cycle;
  category: SubscriptionCategory;
  nextBillingDate: string;
  renewalDate: string;
  billingAnchorDay: number | null;
  renewalAnchorDay: number | null;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number;
  isTrial: number;
  trialEndDate: string | null;
  cancelUrl: string | null;
  notes: string | null;
  contractEndDate: string | null;
  notificationsEnabled: number;
  reminderLeadDays: ReminderLeadDays;
  customReminderDate: string | null;
  reminderTime: string;
  chargeReminderEnabled: number;
  syncCalendar: boolean;
  calendarTime: string;
  calendarDuration: CalendarDuration;
}

export interface SubscriptionFormDraft {
  name: string;
  price: string;
  cycle: Cycle;
  category: SubscriptionCategory;
  isTrial: boolean;
  trackCancellation: boolean;
  trialEndDate: string;
  renewalDate: string;
  nextBillingDate: string;
  initialNextBillingDate: string | null;
  initialRenewalDate: string | null;
  initialBillingAnchorDay: number | null;
  initialRenewalAnchorDay: number | null;
  minTermMonths: string;
  noticeDays: string;
  cancelUrl: string;
  notes: string;
  contractEndDate: string;
  notificationsEnabled: boolean;
  reminderLeadDays: ReminderLeadDays;
  useCustomReminderDate: boolean;
  customReminderDate: string;
  reminderTime: string;
  chargeReminderEnabled: boolean;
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
      category: initialSubscription.category,
      isTrial: initialSubscription.isTrial === 1,
      trackCancellation: initialSubscription.trackCancellation === 1,
      trialEndDate: initialSubscription.trialEndDate || defaultTrialEndDate(),
      renewalDate: initialSubscription.renewalDate,
      nextBillingDate: initialSubscription.nextBillingDate || initialSubscription.renewalDate,
      initialNextBillingDate: initialSubscription.nextBillingDate || initialSubscription.renewalDate,
      initialRenewalDate: initialSubscription.renewalDate,
      initialBillingAnchorDay: initialSubscription.billingAnchorDay,
      initialRenewalAnchorDay: initialSubscription.renewalAnchorDay,
      minTermMonths:
        initialSubscription.minTermMonths !== null
          ? String(initialSubscription.minTermMonths)
          : '',
      noticeDays: String(initialSubscription.noticeDays),
      cancelUrl: initialSubscription.cancelUrl ?? '',
      notes: initialSubscription.notes ?? '',
      contractEndDate: initialSubscription.contractEndDate ?? '',
      notificationsEnabled: initialSubscription.notificationsEnabled === 1,
      reminderLeadDays: initialSubscription.reminderLeadDays,
      useCustomReminderDate: !!initialSubscription.customReminderDate,
      customReminderDate:
        initialSubscription.customReminderDate || getDefaultReminderYMD(initialSubscription),
      reminderTime: initialSubscription.reminderTime || settings.defaultReminderTime,
      chargeReminderEnabled: initialSubscription.chargeReminderEnabled === 1,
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
    category: 'other',
    isTrial: false,
    trackCancellation: false,
    trialEndDate: defTrial,
    renewalDate: defRenewal,
    nextBillingDate: defRenewal,
    initialNextBillingDate: null,
    initialRenewalDate: null,
    initialBillingAnchorDay: null,
    initialRenewalAnchorDay: null,
    minTermMonths: '',
    noticeDays: '14',
    cancelUrl: '',
    notes: '',
    contractEndDate: '',
    notificationsEnabled: true,
    reminderLeadDays: 7,
    useCustomReminderDate: false,
    customReminderDate: getDefaultReminderYMD({
      isTrial: 0,
      trialEndDate: null,
      renewalDate: defRenewal,
      noticeDays: 14,
      reminderLeadDays: 7,
    }),
    reminderTime: settings.defaultReminderTime,
    chargeReminderEnabled: settings.defaultChargeReminder,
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

  const sanitizedUrl = sanitizeExternalUrl(draft.cancelUrl);
  if (sanitizedUrl === undefined) {
    return {
      ok: false,
      title: 'Invalid cancellation URL',
      message: 'Enter a valid http:// or https:// cancellation page link, or leave it blank.',
    };
  }

  const trimmedContractEnd = draft.contractEndDate.trim();
  if (trimmedContractEnd !== '' && !isValidYMD(trimmedContractEnd)) {
    return {
      ok: false,
      title: 'Invalid contract end date',
      message: 'Please select a valid contract end date or clear it.',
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

  const trimmedNotes = draft.notes.trim();
  // Keep the saved anchor day (e.g. 30th) if the user edited unrelated fields while showing an overflowed 1st
  const billingAnchorDay =
    draft.initialNextBillingDate === effectiveNextBilling &&
    draft.initialBillingAnchorDay !== null
      ? draft.initialBillingAnchorDay
      : extractDayFromYMD(effectiveNextBilling);
  const renewalAnchorDay =
    draft.initialRenewalDate === effectiveRenewal &&
    draft.initialRenewalAnchorDay !== null
      ? draft.initialRenewalAnchorDay
      : extractDayFromYMD(effectiveRenewal);

  return {
    ok: true,
    values: {
      name: trimmedName,
      price: parsedPrice,
      cycle: draft.cycle,
      category: draft.category,
      nextBillingDate: effectiveNextBilling,
      renewalDate: effectiveRenewal,
      billingAnchorDay,
      renewalAnchorDay,
      minTermMonths: parsedMinTerm,
      noticeDays: showCancellationControls ? parsedNotice : 0,
      trackCancellation: showCancellationControls ? 1 : 0,
      isTrial: draft.isTrial ? 1 : 0,
      trialEndDate: draft.isTrial ? draft.trialEndDate : null,
      cancelUrl: sanitizedUrl,
      notes: trimmedNotes === '' ? null : trimmedNotes,
      contractEndDate: trimmedContractEnd === '' ? null : trimmedContractEnd,
      notificationsEnabled: showCancellationControls && draft.notificationsEnabled ? 1 : 0,
      reminderLeadDays: draft.reminderLeadDays,
      customReminderDate:
        showCancellationControls && draft.useCustomReminderDate
          ? draft.customReminderDate
          : null,
      reminderTime: draft.reminderTime,
      chargeReminderEnabled: !draft.isTrial && draft.chargeReminderEnabled ? 1 : 0,
      syncCalendar: showCancellationControls && draft.syncCalendar,
      calendarTime: draft.calendarTime,
      calendarDuration: draft.calendarDuration,
    },
  };
}

// Adjust default notice period, lead days, and reminder preview when switching free trial on or off
export function applyTrialToggleToDraft(
  prev: SubscriptionFormDraft,
  nextIsTrial: boolean,
  isEdit: boolean
): SubscriptionFormDraft {
  let nextNoticeDays = prev.noticeDays;
  let nextLeadDays = prev.reminderLeadDays;
  if (nextIsTrial && !isEdit) {
    if (prev.noticeDays === '14') nextNoticeDays = '0';
    if (prev.reminderLeadDays === 7) nextLeadDays = 3;
  } else if (!nextIsTrial && !isEdit) {
    if (prev.noticeDays === '0') nextNoticeDays = '14';
    if (prev.reminderLeadDays === 3) nextLeadDays = 7;
  }

  const nextCustomReminder =
    nextIsTrial && !prev.useCustomReminderDate
      ? getDefaultReminderYMD({
          isTrial: 1,
          trialEndDate: prev.trialEndDate,
          renewalDate: prev.trialEndDate,
          noticeDays: 0,
          reminderLeadDays: nextLeadDays,
        })
      : prev.customReminderDate;

  return {
    ...prev,
    isTrial: nextIsTrial,
    noticeDays: nextNoticeDays,
    reminderLeadDays: nextLeadDays,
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
    case 'contractEnd':
      return { ...prev, contractEndDate: ymd };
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
    case 'contractEnd':
      return {
        value: draft.contractEndDate || draft.renewalDate || formatLocalYMD(new Date()),
        title: 'Contract End Date',
      };
    default:
      return { value: formatLocalYMD(new Date()), title: 'Select Date' };
  }
}
