/** Seed data for mock mode */
import { addDays, format, set } from 'date-fns';

import type { BillingRecord } from '@/api/billing';
import type { Invite } from '@/api/invites';
import type { Notification, NotificationSettings } from '@/api/notifications';
import type { Activity, Project } from '@/api/projects';
import type { PurchaseOrder } from '@/api/purchaseOrders';
import type { Quotation } from '@/api/quotations';
import type { SubmissionRound } from '@/api/submissions';
import type { User } from '@/api/users';
import { formatDate, manilaNow } from '@/lib/dates';

// ---------- Row types (what the "tables" hold) ----------

export type UserRow = User & { removedAt: string | null };
export type QuotationRow = Quotation;
export type PurchaseOrderRow = Omit<PurchaseOrder, 'quotationNo'>;
export type ProjectRow = Omit<Project, 'quotationNo' | 'poNo' | 'createdByName' | 'rejectedCount' | 'sharesPoWith'> & {
  statusUpdatedAt: string;
};
export type RoundRow = Omit<SubmissionRound, 'submittedByName'> & { submittedById: string | null };
export type BillingRow = Omit<BillingRecord, 'projectCode' | 'projectDescription'>;
export type ActivityRow = Omit<Activity, 'userName'>;
export type InviteRow = Omit<Invite, 'invitedByName'> & { token: string };
export type NotificationRow = Notification & { userId: string };
export type SettingsRow = Omit<NotificationSettings, 'updatedAt'> & { userId: string; updatedAt: string | null };

export interface MockDb {
  users: UserRow[];
  quotations: QuotationRow[];
  purchaseOrders: PurchaseOrderRow[];
  projects: ProjectRow[];
  rounds: RoundRow[];
  billing: BillingRow[];
  activity: ActivityRow[];
  invites: InviteRow[];
  notifications: NotificationRow[];
  settings: SettingsRow[];
}

// ---------- Date helpers (Manila time, no timezone, like Java LocalDate / LocalDateTime) ----------

/** "YYYY-MM-DD", offset in days from today */
export function day(offset: number): string {
  return format(addDays(manilaNow(), offset), 'yyyy-MM-dd');
}

/** "YYYY-MM-DDTHH:mm:ss", offset in days from today */
export function at(offset: number, hours = 9, minutes = 0): string {
  return format(set(addDays(manilaNow(), offset), { hours, minutes, seconds: 0, milliseconds: 0 }), "yyyy-MM-dd'T'HH:mm:ss");
}

/** Now (or N days from now) as "YYYY-MM-DDTHH:mm:ss.SSS" */
export function nowLocal(offsetDays = 0): string {
  return format(addDays(manilaNow(), offsetDays), "yyyy-MM-dd'T'HH:mm:ss.SSS");
}

export function defaultSettings(userId: string): SettingsRow {
  return {
    userId,
    emailEnabled: true,
    frequency: 'instant',
    onSubmitted: true,
    onApproved: true,
    onDisapproved: true,
    onInvoicing: false,
    onDueSoon: true,
    onWorkUpdates: false,
    onArchived: false,
    updatedAt: null,
  };
}

// ---------- Seed ----------

type Spec = {
  code: number; // 148 → PRJ-2026-0148
  qtn: string;
  po: string | null;
  category: ProjectRow['category'];
  description: string;
  poDate: string;
  amount?: number;
  workStatus: ProjectRow['workStatus'];
  tab?: 'cancelled' | 'archived';
  serviceReport?: ProjectRow['serviceReport'];
  cocCow?: ProjectRow['cocCow'];
  workUpdate?: ProjectRow['workUpdate'];
  statusToClient?: ProjectRow['statusToClient'];
  billing?: ProjectRow['billingStatus'];
  start?: number; // days from today
  done?: number; // completion date, days from today
  lastStatus?: number; // last status change, days from today ("Worth a look" after 30)
};

// "Done and paid" shorthand for the older projects
const PAID = {
  serviceReport: 'completed_sent_to_viber',
  cocCow: 'submitted_online',
  workUpdate: 'ok_for_billing',
  statusToClient: 'approved',
  billing: 'collection_done',
} as const;

const SPECS: Spec[] = [
  { code: 148, qtn: 'QTN-2026-0412', po: 'PO-4500918823', category: 'maintenance', description: 'Quarterly preventive maintenance of chillers, Tower A', poDate: '2026-11-03', amount: 480000, workStatus: 'ongoing', workUpdate: 'pending', start: -10, lastStatus: -3 },
  { code: 147, qtn: 'QTN-2026-0409', po: 'WO-26-1187', category: 'installation_project', description: 'Fire detection and alarm system installation, Building B', poDate: '2026-10-28', amount: 1250000.5, workStatus: 'completed', serviceReport: 'completed_sent_to_viber', cocCow: 'submitted_online', workUpdate: 'ok_for_billing', statusToClient: 'submitted', start: -30, done: -6, lastStatus: -2 },
  { code: 146, qtn: 'QTN-2026-0405', po: 'PO-4500918102', category: 'deliverables', description: 'Spare filters and fan belts delivery', poDate: '2026-10-24', workStatus: 'na', workUpdate: 'cancelled', tab: 'cancelled', lastStatus: -12 },
  { code: 145, qtn: 'QTN-2026-0401', po: 'PO-4500917740', category: 'audit', description: 'Electrical safety audit, main plant', poDate: '2026-10-21', workStatus: 'completed', serviceReport: 'handed_on_site', cocCow: 'handed_on_site', workUpdate: 'ok_for_billing', statusToClient: 'approved', billing: 'invoicing', start: -36, done: -30, lastStatus: -41 },
  { code: 144, qtn: 'QTN-2026-0401', po: 'PO-4500917740', category: 'testing_pqa', description: 'Power quality analysis, Substation 2', poDate: '2026-10-17', workStatus: 'completed', serviceReport: 'completed_sent_to_viber', cocCow: 'submitted_online', workUpdate: 'ok_for_billing', statusToClient: 'approved', start: -28, done: -14, lastStatus: -3 },
  { code: 143, qtn: 'QTN-2026-0395', po: null, category: 'others', description: 'Rooftop exhaust fan replacement', poDate: '2026-10-14', workStatus: 'na', workUpdate: 'cancelled', tab: 'cancelled', lastStatus: -20 },
  { code: 142, qtn: 'QTN-2026-0390', po: null, category: 'manpower', description: 'Technician deployment for December plant shutdown', poDate: '2026-10-12', workStatus: 'scheduled', start: 3, lastStatus: -9 },
  { code: 141, qtn: 'QTN-2026-0388', po: 'PO-4500917102', category: 'audit', description: 'Fire sprinkler inspection, Warehouse 2', poDate: '2026-10-09', workStatus: 'completed', tab: 'archived', ...PAID, start: -45, done: -44 },
  { code: 140, qtn: 'QTN-2026-0384', po: 'PO-4500916901', category: 'deliverables', description: 'As-built drawings and O&M manuals package', poDate: '2026-10-06', workStatus: 'completed', serviceReport: 'sent_for_billing', cocCow: 'na', workUpdate: 'pending', statusToClient: 'disapproved', start: -40, done: -25, lastStatus: -2 },
  { code: 139, qtn: 'QTN-2026-0379', po: 'WO-26-1131', category: 'maintenance', description: 'Generator load bank testing, Site 4', poDate: '2026-10-02', workStatus: 'pending', workUpdate: 'pending', lastStatus: -45 },
  { code: 138, qtn: 'QTN-2026-0375', po: 'PO-4500916455', category: 'testing_pqa', description: 'Thermal scanning of switchgear, Line 1', poDate: '2026-09-29', workStatus: 'completed', tab: 'archived', ...PAID, start: -60, done: -58 },
  { code: 137, qtn: 'QTN-2026-0371', po: 'PO-4500916220', category: 'others', description: 'Site survey and lorem ipsum assessment', poDate: '2026-09-25', workStatus: 'unknown', lastStatus: -35 },
  { code: 136, qtn: 'QTN-2026-0368', po: 'PO-4500916010', category: 'maintenance', description: 'Cooling tower water treatment, Q3', poDate: '2026-09-21', workStatus: 'completed', tab: 'archived', ...PAID, start: -70, done: -65 },
  { code: 135, qtn: 'QTN-2026-0366', po: 'PO-4500915874', category: 'installation_project', description: 'CCTV upgrade, Phase 1', poDate: '2026-09-18', workStatus: 'completed', ...PAID, start: -66, done: -50 },
  { code: 134, qtn: 'QTN-2026-0362', po: 'PO-4500915702', category: 'maintenance', description: 'UPS battery replacement, data center', poDate: '2026-09-15', workStatus: 'completed', ...PAID, start: -72, done: -70 },
  { code: 133, qtn: 'QTN-2026-0360', po: 'WO-26-1098', category: 'installation_project', description: 'Access control installation, main lobby', poDate: '2026-09-11', workStatus: 'ongoing', workUpdate: 'pending', start: 8, lastStatus: -6 },
  { code: 132, qtn: 'QTN-2026-0357', po: 'PO-4500915511', category: 'testing_pqa', description: 'Earthing system test, Substation 1', poDate: '2026-09-08', workStatus: 'completed', serviceReport: 'completed_sent_to_viber', cocCow: 'submitted_online', workUpdate: 'ok_for_billing', statusToClient: 'approved', billing: 'invoicing', start: -50, done: -45, lastStatus: -10 },
  { code: 131, qtn: 'QTN-2026-0355', po: 'PO-4500915390', category: 'maintenance', description: 'HVAC duct cleaning, floors 3 to 5', poDate: '2026-09-04', workStatus: 'completed', ...PAID, start: -80, done: -76 },
  { code: 130, qtn: 'QTN-2026-0351', po: 'PO-4500915214', category: 'audit', description: 'Energy audit of central chiller plant', poDate: '2026-09-01', workStatus: 'completed', serviceReport: 'handed_on_site', cocCow: 'handed_on_site', workUpdate: 'ok_for_billing', statusToClient: 'approved', billing: 'invoicing', start: -70, done: -60, lastStatus: -20 },
  { code: 129, qtn: 'QTN-2026-0347', po: 'PO-4500915066', category: 'audit', description: 'Lightning protection inspection, Tower B', poDate: '2026-08-27', workStatus: 'completed', ...PAID, start: -90, done: -88 },
  { code: 128, qtn: 'QTN-2026-0344', po: 'PO-4500914930', category: 'testing_pqa', description: 'Panel board thermography, Building C', poDate: '2026-08-24', workStatus: 'completed', ...PAID, start: -92, done: -91 },
  { code: 127, qtn: 'QTN-2026-0340', po: 'WO-26-1042', category: 'manpower', description: 'Manpower supply for annual PMS', poDate: '2026-08-20', workStatus: 'completed', ...PAID, start: -98, done: -84 },
  { code: 126, qtn: 'QTN-2026-0338', po: 'PO-4500914701', category: 'installation_project', description: 'Pump room retrofit, Site 2', poDate: '2026-08-17', workStatus: 'ongoing', workUpdate: 'pending', start: -20, lastStatus: -8 },
  { code: 125, qtn: 'QTN-2026-0335', po: 'PO-4500914588', category: 'testing_pqa', description: 'Fire pump performance test', poDate: '2026-08-13', workStatus: 'completed', ...PAID, start: -104, done: -103 },
  { code: 124, qtn: 'QTN-2026-0331', po: 'PO-4500914402', category: 'deliverables', description: 'Operation manuals translation package', poDate: '2026-08-10', workStatus: 'completed', ...PAID, start: -108, done: -95 },
  { code: 123, qtn: 'QTN-2026-0328', po: 'PO-4500914277', category: 'maintenance', description: 'Chiller compressor overhaul, Chiller 2', poDate: '2026-08-06', workStatus: 'completed', ...PAID, start: -112, done: -100 },
  { code: 122, qtn: 'QTN-2026-0325', po: 'PO-4500914150', category: 'maintenance', description: 'BMS sensor calibration, Tower A', poDate: '2026-08-03', workStatus: 'completed', ...PAID, start: -116, done: -115 },
];

const ADMIN = 'dev-admin';

export function createSeed(): MockDb {
  // Same ids as the backend's dev seeder
  const users: UserRow[] = [
    { id: ADMIN, fullName: 'Lorem Ipsum', email: 'lorem@company.com', role: 'admin', createdAt: at(-300), removedAt: null },
    { id: 'u-dolor', fullName: 'Dolor Sit', email: 'dolor@company.com', role: 'admin', createdAt: at(-280), removedAt: null },
    { id: 'u-amet', fullName: 'Amet Elit', email: 'amet@company.com', role: 'admin', createdAt: at(-260), removedAt: null },
    { id: 'u-sed', fullName: 'Sed Do', email: 'sed@company.com', role: 'admin', createdAt: at(-200), removedAt: null },
    { id: 'dev-viewer', fullName: 'Tempor Incid', email: 'tempor@company.com', role: 'viewer', createdAt: at(-150), removedAt: null },
    // Removed user: hidden from lists, but still named on past activity
    { id: 'u-magna', fullName: 'Magna Aliqua', email: 'magna@company.com', role: 'viewer', createdAt: at(-250), removedAt: at(-5) },
  ];

  // Quotations and POs
  const quotations: QuotationRow[] = [];
  const purchaseOrders: PurchaseOrderRow[] = [];
  const quotationId = (no: string) => {
    let q = quotations.find((x) => x.quotationNo === no);
    if (!q) quotations.push((q = { id: quotations.length + 1, quotationNo: no }));
    return q.id;
  };
  const purchaseOrderId = (no: string | null, qid: number) => {
    if (!no) return null;
    let po = purchaseOrders.find((x) => x.poNo === no);
    if (!po) purchaseOrders.push((po = { id: purchaseOrders.length + 1, poNo: no, quotationId: qid }));
    return po.id;
  };

  // Ids follow creation order (oldest first), like the database's identity column
  const projects: ProjectRow[] = [...SPECS]
    .sort((a, b) => a.code - b.code)
    .map((spec, i) => {
      const qid = quotationId(spec.qtn);
      const created = `${spec.poDate}T09:00:00`;
      return {
        id: i + 1,
        projectCode: `PRJ-2026-0${spec.code}`,
        quotationId: qid,
        poId: purchaseOrderId(spec.po, qid),
        category: spec.category,
        description: spec.description,
        poDate: spec.poDate,
        contractAmount: spec.amount ?? null,
        workStatus: spec.workStatus,
        startDate: spec.start === undefined ? null : day(spec.start),
        completionDate: spec.done === undefined ? null : day(spec.done),
        serviceReport: spec.serviceReport ?? null,
        cocCow: spec.cocCow ?? null,
        workUpdate: spec.workUpdate ?? null,
        statusToClient: spec.statusToClient ?? null,
        billingStatus: spec.billing ?? 'ongoing',
        archivedAt: spec.tab === 'archived' ? at(-10 - i, 14, 30) : null,
        createdById: ADMIN,
        createdAt: created,
        updatedAt: spec.lastStatus === undefined ? created : at(spec.lastStatus),
        version: 1,
        statusUpdatedAt: spec.lastStatus === undefined ? at(-60) : at(spec.lastStatus),
      };
    });
  const byCode = (code: number): ProjectRow => {
    const p = projects.find((x) => x.projectCode === `PRJ-2026-0${code}`);
    if (!p) throw new Error(`No seed project ${code}`);
    return p;
  };

  // Submission rounds: every approved / invoiced / paid project was approved in round 1
  let roundId = 1;
  const rounds: RoundRow[] = projects
    .filter((p) => p.statusToClient === 'approved')
    .map((p) => ({
      id: roundId++,
      projectId: p.id,
      roundNo: 1,
      submittedAt: at(-30),
      submittedById: 'u-dolor',
      decision: 'approved' as const,
      decidedAt: at(p.projectCode.endsWith('0144') ? -3 : -25),
      clientNote: null,
    }));
  rounds.push({ id: roundId++, projectId: byCode(147).id, roundNo: 1, submittedAt: at(-2, 10), submittedById: 'u-dolor', decision: 'awaiting', decidedAt: null, clientNote: null });
  rounds.push({ id: roundId++, projectId: byCode(140).id, roundNo: 1, submittedAt: at(-20), submittedById: ADMIN, decision: 'disapproved', decidedAt: at(-17), clientNote: 'The O&M manual is missing the spare parts list.' });
  rounds.push({
    id: roundId++,
    projectId: byCode(140).id,
    roundNo: 2,
    submittedAt: at(-6),
    submittedById: ADMIN,
    decision: 'disapproved',
    decidedAt: at(-2, 15),
    clientNote: 'As-built drawings for Level 2 still show the old cable routes. Please update and resend.',
  });

  // Billing records for everything invoiced or paid; PRJ-2026-0145's invoice is 30+ days old
  let billingId = 1;
  const billing: BillingRow[] = projects
    .filter((p) => p.billingStatus !== 'ongoing')
    .map((p) => {
      const paid = p.billingStatus === 'collection_done';
      const invoiced = p.projectCode.endsWith('0145') ? -40 : paid ? -60 : -12;
      return {
        id: billingId++,
        projectId: p.id,
        invoiceNo: `INV-2026-0${200 + p.id}`,
        invoiceDate: day(invoiced),
        collectedDate: paid ? day(invoiced + 25) : null,
        status: p.billingStatus,
        createdAt: at(invoiced),
        updatedAt: at(paid ? invoiced + 25 : invoiced),
      };
    });

  let activityId = 1;
  const activity: ActivityRow[] = [];
  const log = (projectId: number, userId: string | null, field: string, oldValue: string | null, newValue: string | null, createdAt: string) =>
    activity.push({ id: activityId++, projectId, userId, field, oldValue, newValue, createdAt });
  for (const p of projects) log(p.id, p.createdById, 'project', null, 'created', p.createdAt);
  const p148 = byCode(148).id;
  const p147 = byCode(147).id;
  const p140 = byCode(140).id;
  log(p148, 'u-magna', 'work_status', 'scheduled', 'ongoing', at(-10, 8));
  log(p148, 'u-dolor', 'work_update', null, 'pending', at(-3, 11));
  log(p147, 'u-amet', 'work_status', 'ongoing', 'completed', at(-6, 16));
  log(p147, 'u-amet', 'completion_date', null, day(-6), at(-6, 16));
  log(p147, 'u-dolor', 'work_update', 'pending', 'ok_for_billing', at(-3, 14));
  log(p147, 'u-dolor', 'submission', null, 'round 1', at(-2, 10));
  log(p147, 'u-dolor', 'status_to_client', null, 'submitted', at(-2, 10));
  log(p140, ADMIN, 'submission', null, 'round 1', at(-20));
  log(p140, 'u-amet', 'round_1_decision', 'awaiting', 'disapproved', at(-17));
  log(p140, ADMIN, 'submission', null, 'round 2', at(-6));
  log(p140, 'u-amet', 'round_2_decision', 'awaiting', 'disapproved', at(-2, 15));
  log(p140, 'u-amet', 'status_to_client', 'submitted', 'disapproved', at(-2, 15));
  log(p140, 'u-amet', 'work_update', 'ok_for_billing', 'pending', at(-2, 15));

  const invites: InviteRow[] = [
    { id: 1, token: 'mock-invite-pending', email: 'emet.new@company.com', fullName: 'Emet New', role: 'viewer', invitedById: 'u-dolor', expiresAt: at(5), acceptedAt: null },
    { id: 2, token: 'mock-invite-expired', email: 'ipsum.old@company.com', fullName: 'Ipsum Old', role: 'admin', invitedById: 'u-amet', expiresAt: at(-2), acceptedAt: null },
  ];

  // Bell notifications: 3 unread, then older ones
  const overdueInvoice = `INV-2026-0${200 + byCode(145).id}`;
  const inbox: Array<Omit<NotificationRow, 'id' | 'userId'>> = [
    { projectId: p140, projectCode: 'PRJ-2026-0140', actorName: 'Amet Elit', type: 'disapproved', message: 'PRJ-2026-0140 was disapproved by the client. Work updates reset to Pending.', readAt: null, createdAt: at(-2, 15) },
    { projectId: p147, projectCode: 'PRJ-2026-0147', actorName: 'Dolor Sit', type: 'submitted', message: 'PRJ-2026-0147 was submitted to the client by Dolor Sit.', readAt: null, createdAt: at(-2, 10) },
    { projectId: byCode(144).id, projectCode: 'PRJ-2026-0144', actorName: 'Sed Do', type: 'approved', message: 'PRJ-2026-0144 was approved by the client and is ready to invoice.', readAt: null, createdAt: at(-3) },
    // Deleted project: projectId is null, the code stays
    { projectId: null, projectCode: 'PRJ-2026-0120', actorName: 'Dolor Sit', type: 'archived', message: 'PRJ-2026-0120 was archived by Dolor Sit.', readAt: at(-3), createdAt: at(-4) },
    { projectId: p148, projectCode: 'PRJ-2026-0148', actorName: 'Dolor Sit', type: 'work_updates', message: 'PRJ-2026-0148 work updates set to Pending by Dolor Sit.', readAt: at(-3, 12), createdAt: at(-3, 11) },
    { projectId: byCode(145).id, projectCode: 'PRJ-2026-0145', actorName: null, type: 'after30days', message: `PRJ-2026-0145 invoice ${overdueInvoice} is still not collected, 30+ days after ${formatDate(day(-40))}.`, readAt: at(-5), createdAt: at(-6, 8) },
    { projectId: byCode(141).id, projectCode: 'PRJ-2026-0141', actorName: 'Amet Elit', type: 'archived', message: 'PRJ-2026-0141 was archived by Amet Elit.', readAt: at(-9), createdAt: at(-10, 14, 30) },
    { projectId: byCode(132).id, projectCode: 'PRJ-2026-0132', actorName: 'Sed Do', type: 'invoicing', message: 'PRJ-2026-0132 moved to invoicing by Sed Do.', readAt: at(-11), createdAt: at(-12) },
  ];
  let notificationId = 1;
  const notifications: NotificationRow[] = [ADMIN, 'dev-viewer'].flatMap((userId) =>
    inbox.map((n) => ({ ...n, id: notificationId++, userId })),
  );

  const settings = users.map((u) => defaultSettings(u.id));

  return { users, quotations, purchaseOrders, projects, rounds, billing, activity, invites, notifications, settings };
}
