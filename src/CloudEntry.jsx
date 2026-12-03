import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Building2, LogIn, LogOut, UserPlus } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { isSubscriptionActiveForEmployeeAccess, selectCurrentSubscription } from './lib/subscriptionAccess.js';
import { buildDssOrganization } from './lib/dssOrganization.js';
import { TERMS_VERSION, PRIVACY_POLICY_VERSION } from './lib/legalVersions.js';
import {
  defaultOrganizationResourcePresets,
  normalizeOrganizationResourcePresets,
} from './lib/organizationResourcePresets.js';

const LocalWorkspace = lazy(() => import('./LocalWorkspace.jsx'));

function WorkspaceLoading() {
  return <main className="grid min-h-screen place-items-center bg-slate-100 px-4"><p className="text-sm text-slate-600">Įkeliama darbo sritis…</p></main>;
}

class WorkspaceRenderBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Could not render the workspace.', error, errorInfo);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10 text-slate-900">
      <section className="w-full max-w-lg rounded-lg border border-rose-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Darbo srities parodyti nepavyko</h1>
        <p className="mt-2 text-sm text-rose-800">{this.state.error.message || 'Įvyko netikėta klaida.'}</p>
        <button type="button" className="mt-5 w-full rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700" onClick={() => window.location.reload()}>Įkelti iš naujo</button>
      </section>
    </main>;
  }
}

function getWorkspaceStatus(workspace) {
  if (workspace?.requiresEmployeePassword) return 'employee-password-needed';
  if (workspace?.requiresSigningPin) return 'pin-needed';
  if (workspace?.requiresDssSpecialist) return 'dss-specialist';
  if (workspace?.requiresEmployee) return 'employee-account';
  if (workspace?.requiresOrganization) return 'organization-needed';
  return workspace ? 'ready' : 'organization-needed';
}

async function loadOrganizationRecords(organizationIds = null) {
  const optionalColumns = ['parent_organization_id', 'billing_address', 'vat_code', 'manager_name'];
  let selectedOptionalColumns = [...optionalColumns];
  while (true) {
    const loadPage = (start) => {
      let query = supabase.from('organizations')
        .select(['id', 'name', 'company_code', ...selectedOptionalColumns].join(', '))
        .order('name')
        .range(start, start + 999);
      if (organizationIds) query = query.in('id', organizationIds);
      return query;
    };
    const organizations = [];
    let result;
    for (let start = 0; ; start += 1000) {
      result = await loadPage(start);
      if (result.error) break;
      organizations.push(...(result.data ?? []));
      if ((result.data ?? []).length < 1000) {
        result = { ...result, data: organizations };
        break;
      }
    }
    if (!result.error) {
      return {
        ...result,
        data: result.data.map((organization) => ({
          ...organization,
          parent_organization_id: organization.parent_organization_id ?? null,
          billing_address: organization.billing_address ?? '',
          vat_code: organization.vat_code ?? '',
          manager_name: organization.manager_name ?? '',
        })),
      };
    }

    const missingOptionalColumn = optionalColumns.find((column) =>
      selectedOptionalColumns.includes(column)
      && ['42703', 'PGRST204'].includes(result.error.code)
      && result.error.message?.includes(column));
    if (!missingOptionalColumn) return result;
    selectedOptionalColumns = selectedOptionalColumns.filter((column) => column !== missingOptionalColumn);
  }
}

async function loadCreatorOrganizations() {
  return loadOrganizationRecords();
}

function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function normalizeProtocolCommissionTasks(tasks = [], organizationId = null) {
  return tasks.map((task) => {
    const commissionAssignments = task.commissionAssignments ?? task.commission_assignments ?? [];
    const employeeId = task.employeeId ?? task.employee_id;
    const role = task.role;
    const currentAssignment = commissionAssignments.find((assignment) =>
      (assignment.employeeId ?? assignment.employee_id) === employeeId && assignment.role === role);
    const assignmentId = [task.assignmentId, task.assignment_id, currentAssignment?.id, currentAssignment?.assignment_id]
      .find(isUuid);
    return {
      ...task,
      organizationId: task.organizationId ?? task.organization_id ?? organizationId,
      employeeId,
      assignmentId,
      batchId: task.batchId ?? task.batch_id,
      commissionAssignments,
    };
  });
}

async function hydrateResourceAssets(resources = []) {
  return Promise.all(resources.map(async (resource) => {
    if (!resource || typeof resource !== 'object') return resource;
    const hydrated = { ...resource };
    const imageUrl = hydrated.imageUrl ?? (typeof hydrated.image === 'string' && !hydrated.image.startsWith('data:') ? hydrated.image : null);
    if (imageUrl) {
      hydrated.imageUrl = imageUrl;
      hydrated.image = imageUrl;
    }
    return hydrated;
  }));
}

async function hydrateWorkspaceAssets(workspace) {
  if (!workspace || typeof workspace !== 'object') return workspace;
  const resources = await hydrateResourceAssets(workspace.resources ?? []);
  const archivedEmployees = await Promise.all((workspace.archivedEmployees ?? []).map(async (record) => ({
    ...record,
    resources: await hydrateResourceAssets(record.resources ?? []),
    signatures: record.signatures ?? [],
  })));
  return {
    ...workspace,
    resources,
    signatures: workspace.signatures ?? [],
    aapIssuances: workspace.aapIssuances ?? [],
    commissionInvitations: workspace.commissionInvitations ?? [],
    protocolCommissionSignatures: workspace.protocolCommissionSignatures ?? [],
    archivedEmployees,
  };
}

function scopeWorkspaceToOrganization(workspace, organizationId) {
  if (!workspace || !organizationId) return workspace;
  const organizations = (workspace.organizations ?? []).filter((organization) => organization.id === organizationId);
  const specialistIds = new Set(organizations.flatMap((organization) => organization.dss ?? []));
  return {
    ...workspace,
    organizations,
    employees: (workspace.employees ?? []).filter((employee) => employee.orgId === organizationId),
    signatures: (workspace.signatures ?? []).filter((signature) => signature.orgId === organizationId),
    protocolBatches: (workspace.protocolBatches ?? []).filter((batch) => batch.orgId === organizationId),
    aapIssuances: (workspace.aapIssuances ?? []).filter((issuance) => issuance.orgId === organizationId),
    commissionAssignments: (workspace.commissionAssignments ?? []).filter((assignment) => assignment.organizationId === organizationId),
    commissionInvitations: (workspace.commissionInvitations ?? []).filter((invitation) => invitation.organizationId === organizationId),
    protocolCommissionSignatures: (workspace.protocolCommissionSignatures ?? []).filter((signature) => signature.orgId === organizationId),
    subscriptions: (workspace.subscriptions ?? []).filter((subscription) => subscription.orgId === organizationId),
    specialists: (workspace.specialists ?? []).filter((specialist) => specialistIds.has(specialist.id)),
    dssInvitations: (workspace.dssInvitations ?? []).filter((invitation) => invitation.organization_id === organizationId),
    dssOrganizationRequests: (workspace.dssOrganizationRequests ?? []).filter((request) => request.organization_id === organizationId),
  };
}

function formatSubscription(subscription) {
  const statusLabels = {
    pending: 'Laukiama sąskaitos',
    active: 'Aktyvi',
    canceled: 'Atšaukta',
    expired: 'Pasibaigusi',
  };
  const preinvoiceDueDate = subscription.preinvoice_due_date ?? null;
  const hasUnpaidOrder = subscription.payment_status === 'pending'
    && Boolean(subscription.order_code)
    && preinvoiceDueDate
    && Number.isFinite(new Date(preinvoiceDueDate).getTime());
  const pendingOrderActive = subscription.status === 'pending'
    && hasUnpaidOrder
    && subscription.preinvoice_initial_trial_access === 'true'
    && new Date(preinvoiceDueDate).getTime() > Date.now();
  const manualAccessOverride = subscription.manual_access_override === true;
  const isPaidRenewal = subscription.preinvoice_renewal === 'true'
    && subscription.payment_status === 'paid'
    && subscription.preinvoice_service_end;
  const effectiveEndsAt = isPaidRenewal ? subscription.preinvoice_service_end : subscription.ends_at;
  const paidRenewalActive = isPaidRenewal
    && subscription.status === 'active'
    && new Date(effectiveEndsAt).getTime() > Date.now();
  const isExpired = (
    subscription.status === 'active'
    && effectiveEndsAt
    && new Date(effectiveEndsAt).getTime() <= Date.now()
  ) || (
    subscription.status === 'pending'
    && hasUnpaidOrder
    && new Date(preinvoiceDueDate).getTime() <= Date.now()
  );
  return {
    id: subscription.id,
    orgId: subscription.organization_id,
    createdAt: subscription.created_at ?? null,
    plan: subscription.plan_name,
    planCode: subscription.plan_code,
    status: paidRenewalActive ? 'Aktyvi' : isExpired ? 'Pasibaigusi' : pendingOrderActive ? 'Aktyvi' : statusLabels[subscription.status] ?? subscription.status,
    price: subscription.amount_cents / 100,
    startsAt: subscription.starts_at,
    endsAt: effectiveEndsAt ?? (!manualAccessOverride && subscription.status !== 'active'
      && hasUnpaidOrder && subscription.preinvoice_renewal !== 'true' ? preinvoiceDueDate : null),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    manualAccessOverride,
    isAddon: subscription.is_addon,
    orderCode: subscription.order_code ?? '',
    orderedAt: subscription.ordered_at ?? null,
    orderMonths: subscription.order_months ?? 1,
    paymentStatus: subscription.payment_status === 'paid'
      ? 'Apmokėta'
      : subscription.payment_status === 'canceled'
        ? 'Atšaukta'
        : subscription.order_code ? 'Laukiama apmokėjimo' : '',
    isPlanChange: subscription.preinvoice_plan_change === 'true',
    dueDate: preinvoiceDueDate,
    preinvoiceNumber: subscription.preinvoice_number ?? '',
    preinvoiceDate: subscription.preinvoice_issue_date ?? subscription.ordered_at ?? null,
    preinvoiceTotalAmountCents: Number(subscription.preinvoice_total_amount_cents) || null,
    isRenewal: subscription.preinvoice_renewal === 'true',
    isReactivation: subscription.preinvoice_reactivation === 'true',
    isInitialTrialAccess: subscription.preinvoice_initial_trial_access === 'true',
    serviceStart: subscription.preinvoice_service_start ?? null,
    serviceEnd: subscription.preinvoice_service_end ?? null,
    finalInvoiceNumber: subscription.final_invoice_number ?? '',
    finalInvoiceDate: subscription.final_invoice_issue_date ?? subscription.paid_at ?? null,
    paidAt: subscription.paid_at ?? null,
    planAdjustment: subscription.plan_adjustment_data ?? null,
  };
}

function prioritizeEffectiveSubscription(subscriptions) {
  const hasPendingOrder = subscriptions.some((subscription) => (
    subscription.paymentStatus === 'Laukiama apmokėjimo'
    && subscription.status !== 'Atšaukta'
    && subscription.orderCode
  ));
  const manualAccessIndex = hasPendingOrder ? -1 : subscriptions.findIndex((subscription) => (
    subscription.manualAccessOverride && subscription.status === 'Aktyvi'
  ));
  if (manualAccessIndex > 0) {
    return [subscriptions[manualAccessIndex], ...subscriptions.slice(0, manualAccessIndex), ...subscriptions.slice(manualAccessIndex + 1)];
  }
  if (manualAccessIndex === 0) return subscriptions;

  const pendingRenewalIndex = subscriptions.findIndex((subscription) => (
    subscription.isRenewal
    && subscription.paymentStatus === 'Laukiama apmokėjimo'
    && subscription.status !== 'Atšaukta'
  ));
  if (pendingRenewalIndex >= 0) {
    const currentPaidPlan = subscriptions.find((subscription) => (
      subscription.status === 'Aktyvi'
      && subscription.paymentStatus !== 'Laukiama apmokėjimo'
    )) ?? subscriptions.find((subscription) => subscription.paymentStatus === 'Apmokėta' && !subscription.isRenewal);
    const pendingRenewal = {
      ...subscriptions[pendingRenewalIndex],
      paidPlanCode: currentPaidPlan?.planCode ?? subscriptions[pendingRenewalIndex].planCode,
      paidPlanName: currentPaidPlan?.plan ?? subscriptions[pendingRenewalIndex].plan,
      paidPrice: currentPaidPlan?.price ?? subscriptions[pendingRenewalIndex].price,
    };
    return [pendingRenewal, ...subscriptions.slice(0, pendingRenewalIndex), ...subscriptions.slice(pendingRenewalIndex + 1)];
  }

  const pendingPlanChangeIndex = subscriptions.findIndex((subscription) => (
    subscription.isPlanChange
    && subscription.paymentStatus === 'Laukiama apmokėjimo'
    && subscription.status !== 'Atšaukta'
  ));
  if (pendingPlanChangeIndex >= 0) {
    const currentPaidPlan = subscriptions.find((subscription) => (
      subscription.status === 'Aktyvi'
      && subscription.paymentStatus !== 'Laukiama apmokėjimo'
    )) ?? subscriptions.find((subscription) => (
      subscription.paymentStatus === 'Apmokėta' && !subscription.isRenewal && !subscription.isPlanChange
    ));
    const pendingPlanChange = {
      ...subscriptions[pendingPlanChangeIndex],
      paidPlanCode: currentPaidPlan?.planCode ?? subscriptions[pendingPlanChangeIndex].planCode,
      paidPlanName: currentPaidPlan?.plan ?? subscriptions[pendingPlanChangeIndex].plan,
      paidPrice: currentPaidPlan?.price ?? subscriptions[pendingPlanChangeIndex].price,
    };
    return [pendingPlanChange, ...subscriptions.slice(0, pendingPlanChangeIndex), ...subscriptions.slice(pendingPlanChangeIndex + 1)];
  }

  const pendingOrder = selectCurrentSubscription(subscriptions);
  if (pendingOrder?.paymentStatus === 'Laukiama apmokėjimo') {
    return [
      pendingOrder,
      ...subscriptions.filter((subscription) => subscription.id !== pendingOrder.id),
    ];
  }

  if (pendingOrder?.isRenewal && pendingOrder.paymentStatus === 'Apmokėta') {
    return [
      pendingOrder,
      ...subscriptions.filter((subscription) => subscription.id !== pendingOrder.id),
    ];
  }

  if (pendingOrder?.isPlanChange && pendingOrder.paymentStatus === 'Apmokėta') {
    return [
      pendingOrder,
      ...subscriptions.filter((subscription) => subscription.id !== pendingOrder.id),
    ];
  }

  const canceledRenewalIndex = subscriptions.findIndex((subscription) => (
    subscription.isRenewal && subscription.status === 'Atšaukta'
  ));
  if (canceledRenewalIndex >= 0) {
    const paidSubscriptionIndex = subscriptions.findIndex((subscription, index) => (
      index !== canceledRenewalIndex
      && !subscription.isRenewal
      && subscription.paymentStatus === 'Apmokėta'
    ));
    if (paidSubscriptionIndex >= 0) {
      return [
        subscriptions[paidSubscriptionIndex],
        ...subscriptions.slice(0, paidSubscriptionIndex),
        ...subscriptions.slice(paidSubscriptionIndex + 1),
      ];
    }
  }

  const canceledRenewal = subscriptions[0]?.isRenewal
    && subscriptions[0].status === 'Atšaukta'
    && ['Laukiama apmokėjimo', 'Atšaukta'].includes(subscriptions[0].paymentStatus);
  const activePaidIndex = canceledRenewal ? subscriptions.findIndex((subscription) => (
    subscription.status === 'Aktyvi'
    && subscription.paymentStatus !== 'Laukiama apmokėjimo'
  )) : -1;
  if (activePaidIndex > 0) {
    return [subscriptions[activePaidIndex], ...subscriptions.slice(0, activePaidIndex), ...subscriptions.slice(activePaidIndex + 1)];
  }

  const currentIndex = subscriptions.findIndex((subscription) => !(
    subscription.isPlanChange
    && subscription.paymentStatus === 'Laukiama apmokėjimo'
    && subscription.dueDate
    && new Date(subscription.dueDate).getTime() <= Date.now()
  ));
  if (currentIndex <= 0) return subscriptions;
  return [subscriptions[currentIndex], ...subscriptions.slice(0, currentIndex), ...subscriptions.slice(currentIndex + 1)];
}

function addCalendarMonths(date, months) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function getSubscriptionAccess(subscription, subscriptions = []) {
  if (subscription?.manualAccessOverride) {
    const now = Date.now();
    const startDate = subscription.startsAt ? new Date(subscription.startsAt) : null;
    const endDate = subscription.endsAt ? new Date(subscription.endsAt) : null;
    const notStarted = Boolean(startDate && startDate.getTime() > now);
    const invalidPeriod = Boolean(
      startDate && !Number.isFinite(startDate.getTime())
      || endDate && !Number.isFinite(endDate.getTime()),
    );
    const active = isSubscriptionActiveForEmployeeAccess(subscription, now);
    const readOnlyUntil = endDate && Number.isFinite(endDate.getTime()) ? addCalendarMonths(endDate, 2) : null;
    const periodEnded = Boolean(endDate && Number.isFinite(endDate.getTime()) && endDate.getTime() <= now);
    const readOnly = !active && !invalidPeriod && !notStarted
      && periodEnded && now < readOnlyUntil.getTime();
    return {
      readOnly,
      locked: !active && !readOnly,
      reason: active ? 'active' : notStarted ? 'awaiting-order' : readOnly ? 'read-only' : 'grace-period-ended',
      periodEnd: endDate && Number.isFinite(endDate.getTime()) ? endDate.toISOString() : null,
      readOnlyUntil: readOnlyUntil?.toISOString() ?? null,
    };
  }
  const canceledInitialOrder = subscriptions
    .filter((item) => item.isInitialTrialAccess && item.status === 'Atšaukta'
      && item.paymentStatus !== 'Apmokėta' && item.endsAt)
    .sort((left, right) => new Date(right.endsAt).getTime() - new Date(left.endsAt).getTime())[0];
  if (subscription?.paymentStatus !== 'Apmokėta' && canceledInitialOrder) {
    const paidAfterCancellation = subscriptions.some((item) => item.paymentStatus === 'Apmokėta'
      && !item.isInitialTrialAccess
      && new Date(item.createdAt ?? 0).getTime() > new Date(canceledInitialOrder.createdAt ?? canceledInitialOrder.endsAt).getTime());
    if (!paidAfterCancellation) {
      const periodEnd = new Date(canceledInitialOrder.endsAt);
      const readOnlyUntil = addCalendarMonths(periodEnd, 2);
      const now = Date.now();
      if (now < readOnlyUntil.getTime()) {
        return {
          readOnly: true,
          locked: false,
          reason: 'canceled-initial-order-read-only',
          periodEnd: periodEnd.toISOString(),
          readOnlyUntil: readOnlyUntil.toISOString(),
        };
      }
      return {
        readOnly: false,
        locked: true,
        reason: 'grace-period-ended',
        periodEnd: periodEnd.toISOString(),
        readOnlyUntil: readOnlyUntil.toISOString(),
      };
    }
  }
  if (!subscription || subscription.status === 'Laukiama sąskaitos') {
    return {
      readOnly: false,
      locked: true,
      reason: subscription?.orderCode ? 'awaiting-payment' : 'awaiting-order',
      periodEnd: null,
      readOnlyUntil: null,
    };
  }
  const endDate = subscription.endsAt ? new Date(subscription.endsAt) : null;
  const unpaid = subscription.paymentStatus !== 'Apmokėta';
  if (unpaid && subscription.isReactivation && endDate) {
    const readOnlyUntil = addCalendarMonths(endDate, 2);
    const now = Date.now();
    return {
      readOnly: now >= endDate.getTime() && now < readOnlyUntil.getTime(),
      locked: now >= readOnlyUntil.getTime(),
      reason: now >= readOnlyUntil.getTime() ? 'grace-period-ended' : 'read-only',
      periodEnd: endDate.toISOString(),
      readOnlyUntil: readOnlyUntil.toISOString(),
    };
  }
  if (unpaid && subscription.isInitialTrialAccess) {
    if (subscription.status === 'Aktyvi' && endDate && endDate.getTime() > Date.now()) {
      return { readOnly: false, locked: false, reason: 'initial-trial', periodEnd: endDate.toISOString(), readOnlyUntil: null };
    }
    return { readOnly: false, locked: true, reason: 'trial-ended-unpaid', periodEnd: endDate?.toISOString() ?? null, readOnlyUntil: null };
  }
  if (unpaid && ['Atšaukta', 'Pasibaigusi'].includes(subscription.status)) {
    return { readOnly: false, locked: true, reason: 'awaiting-payment', periodEnd: endDate?.toISOString() ?? null, readOnlyUntil: null };
  }
  if (!endDate && ['Atšaukta', 'Pasibaigusi'].includes(subscription.status)) {
    return { readOnly: false, locked: true, reason: 'grace-period-ended', periodEnd: null, readOnlyUntil: null };
  }
  if (subscription.status === 'Aktyvi' && !endDate) {
    return { readOnly: false, locked: false, reason: 'active', periodEnd: null, readOnlyUntil: null };
  }
  const effectiveEndDate = endDate ?? new Date();
  const readOnlyUntil = addCalendarMonths(effectiveEndDate, 2);
  const now = Date.now();
  const readOnly = now >= effectiveEndDate.getTime() && now < readOnlyUntil.getTime();
  const locked = now >= readOnlyUntil.getTime();
  return {
    readOnly,
    locked,
    reason: locked ? 'grace-period-ended' : readOnly ? 'read-only' : 'active',
    periodEnd: effectiveEndDate.toISOString(),
    readOnlyUntil: readOnlyUntil.toISOString(),
  };
}

async function loadOrganizationWorkspace(organizationId, sharedResources = []) {
  const [
    { data: workspace, error: workspaceError },
    { data: organizationDocuments, error: documentsError },
    { data: subscriptionRows, error: subscriptionError },
    { data: testAttempts, error: testAttemptsError },
  ] = await Promise.all([
    supabase.rpc('get_organization_workspace_metadata', { input_organization_id: organizationId }),
    supabase.from('organization_documents')
      .select('document_id, payload')
      .eq('organization_id', organizationId)
      .eq('active', true),
    supabase.from('workspace_subscriptions')
      .select('id, organization_id, plan_code, plan_name, status, amount_cents, is_addon, starts_at, ends_at, cancel_at_period_end, manual_access_override, order_code, ordered_at, order_months, payment_status, plan_adjustment_data, preinvoice_number:preinvoice_data->>invoiceNumber, preinvoice_issue_date:preinvoice_data->>issueDate, preinvoice_due_date:preinvoice_data->>dueDate, preinvoice_plan_change:preinvoice_data->>planChange, preinvoice_renewal:preinvoice_data->>renewal, preinvoice_reactivation:preinvoice_data->>reactivation, preinvoice_initial_trial_access:preinvoice_data->>initialTrialAccess, preinvoice_service_start:preinvoice_data->>serviceStart, preinvoice_service_end:preinvoice_data->>serviceEnd, preinvoice_total_amount_cents:preinvoice_data->>totalAmountCents, final_invoice_number, final_invoice_issue_date:final_invoice_data->>issueDate, paid_at, created_at, updated_at')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false }),
    (async () => {
      const attempts = [];
      for (let start = 0; ; start += 1000) {
        const { data: page, error } = await supabase.from('employee_test_attempts')
          .select('attempt_id, employee_id, document_id, score, passed, completed_at, metadata')
          .eq('organization_id', organizationId)
          .order('completed_at', { ascending: true })
          .order('attempt_id', { ascending: true })
          .range(start, start + 999);
        if (error) return { data: null, error };
        attempts.push(...(page ?? []));
        if ((page ?? []).length < 1000) return { data: attempts, error: null };
      }
    })(),
  ]);
  if (workspaceError) throw workspaceError;
  if (documentsError) throw documentsError;
  if (subscriptionError) throw subscriptionError;
  if (testAttemptsError) throw testAttemptsError;

  const mapDocuments = (documents, resourceOrganizationId = '') => documents.map((document) => {
    if (!document.payload || typeof document.payload !== 'object' || Array.isArray(document.payload)) {
      throw new Error(`Dokumento ${document.document_id} duomenys netinkami.`);
    }
    return {
      ...document.payload,
      id: document.document_id,
      ...(resourceOrganizationId ? { organizationId: resourceOrganizationId } : {}),
    };
  });
  const catalogResources = sharedResources.filter((resource) => resource && !resource.organizationId);
  let sharedCatalogResources = catalogResources;
  if (!catalogResources.length) {
    const { data: sharedDocuments, error: sharedDocumentsError } = await supabase.from('organization_documents')
      .select('document_id, payload')
      .is('organization_id', null)
      .eq('active', true);
    if (sharedDocumentsError) throw sharedDocumentsError;
    sharedCatalogResources = mapDocuments(sharedDocuments ?? []);
  }

  const scopedWorkspace = scopeWorkspaceToOrganization(workspace, organizationId);
  const testAttemptsByEmployee = new Map();
  for (const attempt of testAttempts ?? []) {
    const employeeAttempts = testAttemptsByEmployee.get(attempt.employee_id) ?? [];
    employeeAttempts.push(attempt);
    testAttemptsByEmployee.set(attempt.employee_id, employeeAttempts);
  }
  const employeesWithTestAttempts = (scopedWorkspace?.employees ?? []).map((employee) => {
    const testResultsByAttemptId = new Map(
      (employee.testResults ?? []).map((result) => [
        `${employee.id}:${result.resourceId}:${result.completedAt}`,
        result,
      ]),
    );
    for (const attempt of testAttemptsByEmployee.get(employee.id) ?? []) {
      testResultsByAttemptId.set(attempt.attempt_id, {
        ...(testResultsByAttemptId.get(attempt.attempt_id) ?? {}),
        ...attempt.metadata,
        resourceId: attempt.document_id,
        score: attempt.score,
        passed: attempt.passed,
        completedAt: attempt.completed_at,
      });
    }
    return { ...employee, testResults: [...testResultsByAttemptId.values()] };
  });
  const workspaceWithTestAttempts = scopedWorkspace
    ? { ...scopedWorkspace, employees: employeesWithTestAttempts }
    : null;
  return workspaceWithTestAttempts
    ? {
      ...workspaceWithTestAttempts,
      subscriptions: prioritizeEffectiveSubscription((subscriptionRows ?? []).map(formatSubscription)),
      resources: [
        ...sharedCatalogResources,
        ...mapDocuments(organizationDocuments ?? [], organizationId),
      ],
    }
    : {
      organizations: [],
      employees: [],
      archivedEmployees: [],
      protocolBatches: [],
      signatures: [],
      subscriptions: (subscriptionRows ?? []).map(formatSubscription),
      resources: [
        ...sharedCatalogResources,
        ...mapDocuments(organizationDocuments ?? [], organizationId),
      ],
    };
}

async function loadManagerWorkspace(user, selectedOrganizationId = null) {
  const [{ data: isCreator, error: creatorError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.rpc('is_creator'),
    supabase.from('profiles').select('full_name, account_type').eq('id', user.id).maybeSingle(),
  ]);
  if (creatorError) throw creatorError;
  if (profileError) throw profileError;
  const managerName = profile?.full_name ?? user.user_metadata?.full_name ?? '';
  const companyDetails = {
    companyName: user.user_metadata?.company_name ?? '',
    companyCode: user.user_metadata?.company_code ?? '',
    companyPlanCode: user.user_metadata?.plan_code ?? 'up_to_20',
  };

  if (['employee', 'dss_specialist'].includes(profile?.account_type) && user.user_metadata?.employee_needs_password) {
    return { requiresEmployeePassword: true, managerName };
  }

  if (isCreator) {
    const [organizationsResult, catalogResult, accountsResult, subscriptionsResult, plansResult, billingSettingsResult] = await Promise.all([
      loadCreatorOrganizations(),
      supabase.from('creator_workspace_data').select('data').eq('id', true).maybeSingle(),
      supabase.rpc('creator_list_accounts'),
      (async () => {
        const subscriptions = [];
        for (let start = 0; ; start += 1000) {
          const { data: page, error } = await supabase.from('workspace_subscriptions')
            .select('id, organization_id, plan_code, plan_name, status, amount_cents, is_addon, starts_at, ends_at, cancel_at_period_end, manual_access_override, order_code, ordered_at, order_months, payment_status, plan_adjustment_data, preinvoice_number:preinvoice_data->>invoiceNumber, preinvoice_issue_date:preinvoice_data->>issueDate, preinvoice_due_date:preinvoice_data->>dueDate, preinvoice_plan_change:preinvoice_data->>planChange, preinvoice_renewal:preinvoice_data->>renewal, preinvoice_reactivation:preinvoice_data->>reactivation, preinvoice_initial_trial_access:preinvoice_data->>initialTrialAccess, preinvoice_service_start:preinvoice_data->>serviceStart, preinvoice_service_end:preinvoice_data->>serviceEnd, preinvoice_total_amount_cents:preinvoice_data->>totalAmountCents, final_invoice_number, final_invoice_issue_date:final_invoice_data->>issueDate, paid_at, created_at, updated_at')
            .order('created_at', { ascending: false })
            .range(start, start + 999);
          if (error) return { data: null, error };
          subscriptions.push(...(page ?? []));
          if ((page ?? []).length < 1000) return { data: subscriptions, error: null };
        }
      })(),
      supabase.from('subscription_plans').select('code, name, amount_cents, employee_limit, active, organization_id, created_at').order('employee_limit'),
      supabase.from('creator_billing_settings').select('issuer_details, vat_registered, vat_rate, vat_included, invoice_note').eq('id', true).maybeSingle(),
    ]);
    if (organizationsResult.error) throw organizationsResult.error;
    if (catalogResult.error) throw catalogResult.error;
    if (accountsResult.error) throw accountsResult.error;
    if (subscriptionsResult.error) throw subscriptionsResult.error;
    if (plansResult.error) throw plansResult.error;
    if (billingSettingsResult.error) throw billingSettingsResult.error;
    const hydratedCatalog = await hydrateWorkspaceAssets(catalogResult.data?.data ?? null);
    const organizations = organizationsResult.data.map((organization) => ({
      id: organization.id,
      name: organization.name,
      companyCode: organization.company_code ?? '',
      billingAddress: organization.billing_address ?? '',
      vatCode: organization.vat_code ?? '',
      parentOrganizationId: organization.parent_organization_id ?? null,
    }));
    const subscriptions = (subscriptionsResult.data ?? []).map(formatSubscription);

    return {
      creator: true,
      managerName,
      catalog: hydratedCatalog,
      creatorAccounts: accountsResult.data ?? [],
      subscriptionPlans: plansResult.data ?? [],
      creatorInvoiceSettings: billingSettingsResult.data ?? {
        issuer_details: {},
        vat_registered: false,
        vat_rate: 21,
        vat_included: false,
        invoice_note: '',
      },
      data: {
        organizations,
        employees: [],
        archivedEmployees: [],
        protocolBatches: [],
        specialists: [],
        signatures: [],
        resources: hydratedCatalog?.resources ?? [],
        resourceTypes: hydratedCatalog?.resourceTypes ?? ['Testas', 'Žurnalas', 'Kortelė', 'Protokolas'],
        subscriptions,
      },
    };
  }

  const [
    { data: signingPinConfigured, error: pinError },
    membershipsResult,
  ] = await Promise.all([
    supabase.rpc('has_signing_pin'),
    supabase.from('organization_memberships')
      .select('organization_id, role, employee_id, can_manage_workspace')
      .eq('user_id', user.id),
  ]);
  if (pinError) throw pinError;
  if (!signingPinConfigured) return { requiresSigningPin: true, managerName, ...companyDetails };
  const { data: memberships, error: membershipError } = membershipsResult;
  if (membershipError) throw membershipError;
  if (profile?.account_type === 'dss_specialist') {
    const dssMemberships = memberships.filter((membership) => membership.role === 'dss_specialist');
    const organizationIds = dssMemberships.map((membership) => membership.organization_id);
    const [organizationsResult, catalogResult, invitationsResult, requestsResult] = await Promise.all([
      organizationIds.length
        ? supabase.from('organizations').select('id, name, company_code').in('id', organizationIds)
        : Promise.resolve({ data: [], error: null }),
      supabase.from('creator_workspace_data').select('data').eq('id', true).maybeSingle(),
      supabase.from('dss_specialist_invitations')
        .select('id, organization_id, organization_name, invited_email, invited_name, created_at')
        .eq('specialist_user_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: true }),
      supabase.from('dss_organization_requests')
        .select('id, organization_id, organization_name, specialist_user_id, specialist_name, specialist_email, status, created_at')
        .eq('specialist_user_id', user.id)
        .in('status', ['pending', 'accepted'])
        .order('created_at', { ascending: true }),
    ]);
    if (organizationsResult.error) throw organizationsResult.error;
    if (catalogResult.error) throw catalogResult.error;
    if (invitationsResult.error) throw invitationsResult.error;
    if (requestsResult.error) throw requestsResult.error;
    const { data: commissionInvitations, error: commissionInvitationsError } = await supabase.rpc('get_account_commission_invitations');
    if (commissionInvitationsError) throw commissionInvitationsError;
    const hydratedCatalog = await hydrateWorkspaceAssets(catalogResult.data?.data ?? null);
    const organizations = (organizationsResult.data ?? []).map((organization) => {
      const membership = dssMemberships.find((item) => item.organization_id === organization.id);
      return {
        id: organization.id,
        name: organization.name,
        companyCode: organization.company_code ?? '',
        dss: [user.id],
        resources: [],
        canManageWorkspace: membership?.can_manage_workspace === true,
      };
    });

    return {
      dss: true,
      managerName,
      data: {
        organizations,
        dssInvitations: invitationsResult.data ?? [],
        dssOrganizationRequests: requestsResult.data ?? [],
        commissionInvitations: commissionInvitations ?? [],
        employees: [],
        archivedEmployees: [],
        protocolBatches: [],
        commissionAssignments: [],
        protocolCommissionSignatures: [],
        specialists: [{ id: user.id, name: managerName, email: user.email ?? '', status: 'Paskyra patvirtinta' }],
        signatures: [],
        resources: (hydratedCatalog?.resources ?? []).filter((resource) => !resource.organizationId),
        resourceTypes: hydratedCatalog?.resourceTypes ?? ['Testas', 'Žurnalas', 'Kortelė', 'Protokolas'],
        subscriptions: [],
      },
    };
  }

  if (profile?.account_type === 'employee') {
    const { data: employeeOrganizations, error: employeeOrganizationsError } = await supabase.rpc('get_employee_organizations');
    if (employeeOrganizationsError) throw employeeOrganizationsError;
    if (!employeeOrganizations?.length) return { requiresEmployee: true, managerName };
    let employeeMembership = memberships.find((membership) =>
      membership.role === 'employee'
      && employeeOrganizations.some((organization) => organization.id === membership.organization_id));
    if (!employeeMembership) {
      const { error: organizationSwitchError } = await supabase.rpc('set_employee_organization', {
        input_organization_id: employeeOrganizations[0].id,
      });
      if (organizationSwitchError) throw organizationSwitchError;
      employeeMembership = { organization_id: employeeOrganizations[0].id };
    }
    const [
      { data: employeeWorkspace, error: employeeWorkspaceError },
      { data: aapIssuances, error: aapIssuancesError },
      { data: commissionInvitations, error: commissionInvitationsError },
      { data: commissionTasks, error: commissionTasksError },
      { data: commissionStatus, error: commissionStatusError },
      { data: employeeSequenceNumber, error: employeeSequenceNumberError },
    ] = await Promise.all([
      supabase.rpc('get_employee_workspace'),
      supabase.rpc('get_employee_aap_issuances'),
      supabase.rpc('get_employee_commission_invitations'),
      supabase.rpc('get_employee_protocol_commission_tasks'),
      supabase.rpc('get_employee_protocol_commission_status'),
      supabase.rpc('get_employee_sequence_number'),
    ]);
    if (employeeWorkspaceError) throw employeeWorkspaceError;
    if (aapIssuancesError) throw aapIssuancesError;
    if (commissionInvitationsError) throw commissionInvitationsError;
    if (commissionTasksError) throw commissionTasksError;
    if (commissionStatusError && commissionStatusError.code !== 'PGRST202') throw commissionStatusError;
    if (employeeSequenceNumberError) throw employeeSequenceNumberError;
    const normalizedCommissionTasks = normalizeProtocolCommissionTasks(
      commissionTasks ?? [],
      employeeWorkspace.organization?.id ?? employeeMembership.organization_id,
    );
    const employeeCommissionAssignments = [...new Map([
      ...normalizedCommissionTasks.flatMap((task) => task.commissionAssignments ?? []),
      ...(commissionStatus?.commissionAssignments ?? []),
    ].map((assignment) => [`${assignment.batchId ?? ''}:${assignment.id ?? assignment.assignment_id}`, assignment])).values()];
    const employeeProtocolSignatures = [...new Map([
      ...normalizedCommissionTasks.flatMap((task) => task.protocolCommissionSignatures ?? []),
      ...(commissionStatus?.protocolCommissionSignatures ?? []),
    ].map((signature) => [signature.id, signature])).values()];
    const employeeData = await hydrateWorkspaceAssets({
      ...employeeWorkspace.data,
      employees: employeeWorkspace.data.employees.map((employee) => ({ ...employee, sequenceNumber: employeeSequenceNumber })),
      aapIssuances: aapIssuances ?? [],
      commissionInvitations: commissionInvitations ?? [],
      commissionTasks: normalizedCommissionTasks,
      commissionAssignments: employeeCommissionAssignments,
      protocolCommissionSignatures: employeeProtocolSignatures,
    });
    return {
      employee: true,
      managerName,
      organization: employeeWorkspace.organization,
      data: {
        ...employeeData,
        resources: (employeeData.resources ?? []).map((resource) => ({
          ...resource,
          questions: (resource.questions ?? []).map((question) => {
            const safeQuestion = { ...question };
            safeQuestion.multipleAnswers = Array.isArray(question.correctIndices) || question.multipleAnswers === true;
            delete safeQuestion.correctIndex;
            delete safeQuestion.correctIndices;
            return safeQuestion;
          }),
        })),
      },
      employeeOrganizations,
    };
  }

  const managerMemberships = memberships.filter((membership) => membership.role === 'manager');
  const managerMembership = managerMemberships.find((membership) => membership.organization_id === selectedOrganizationId)
    ?? managerMemberships[0];
  if (!managerMembership) {
    const { data: catalogResult, error: catalogError } = await supabase.from('creator_workspace_data')
      .select('data')
      .eq('id', true)
      .maybeSingle();
    if (catalogError) throw catalogError;
    return {
      requiresOrganization: true,
      managerName,
      ...companyDetails,
      catalog: catalogResult?.data ?? null,
    };
  }
  const organizationId = managerMembership.organization_id;

  const [catalogResult, organizationsResult, subscriptionPlansResult] = await Promise.all([
    supabase.from('creator_workspace_data').select('data').eq('id', true).maybeSingle(),
    loadOrganizationRecords(managerMemberships.map((membership) => membership.organization_id)),
    supabase.from('subscription_plans').select('code, name, amount_cents, employee_limit, active, organization_id, created_at').order('employee_limit'),
  ]);
  const { data: catalogData, error: catalogError } = catalogResult;
  if (catalogError) throw catalogError;
  if (organizationsResult.error) throw organizationsResult.error;
  if (subscriptionPlansResult.error) throw subscriptionPlansResult.error;
  const [savedWorkspace, invitationsResult, requestsResult, organizationSettingsResult] = await Promise.all([
    loadOrganizationWorkspace(organizationId, catalogData?.data?.resources ?? []),
    supabase.from('dss_specialist_invitations')
      .select('id, organization_id, organization_name, specialist_user_id, invited_email, invited_name, status, created_at')
      .eq('organization_id', organizationId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true }),
    supabase.from('dss_organization_requests')
      .select('id, organization_id, organization_name, specialist_user_id, specialist_name, specialist_email, status, created_at')
      .eq('organization_id', organizationId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true }),
    supabase.from('organizations')
      .select('dss_requests_enabled')
      .eq('id', organizationId)
      .single(),
  ]);
  const { data: dssInvitations, error: dssInvitationsError } = invitationsResult;
  if (dssInvitationsError) throw dssInvitationsError;
  const { data: dssOrganizationRequests, error: dssOrganizationRequestsError } = requestsResult;
  if (dssOrganizationRequestsError) throw dssOrganizationRequestsError;
  const { data: organizationSettings, error: organizationSettingsError } = organizationSettingsResult;
  if (organizationSettingsError) throw organizationSettingsError;
  const savedOrganization = savedWorkspace?.organizations?.find((item) => item.id === organizationId);
  const listedOrganization = organizationsResult.data?.find((item) => item.id === organizationId);
  const organization = {
    id: organizationId,
    name: savedOrganization?.name ?? listedOrganization?.name ?? companyDetails.companyName,
    company_code: savedOrganization?.companyCode ?? listedOrganization?.company_code ?? companyDetails.companyCode,
    billing_address: listedOrganization?.billing_address ?? '',
    vat_code: listedOrganization?.vat_code ?? '',
    manager_name: listedOrganization?.manager_name ?? '',
  };
  const hydratedWorkspace = await hydrateWorkspaceAssets(savedWorkspace);
  const currentSubscription = (hydratedWorkspace?.subscriptions ?? [])[0];
  const hydratedCatalog = await hydrateWorkspaceAssets(catalogData?.data ?? null);
  const hydratedManagerWorkspace = await hydrateWorkspaceAssets({
    ...hydratedWorkspace,
    commissionAssignments: [],
    protocolCommissionSignatures: [],
  });

  return {
    organization,
    availableOrganizations: (organizationsResult.data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      company_code: item.company_code ?? '',
      billing_address: item.billing_address ?? '',
      vat_code: item.vat_code ?? '',
      manager_name: item.manager_name ?? '',
    })),
    subscriptionPlans: subscriptionPlansResult.data ?? [],
    subscriptionAccess: getSubscriptionAccess(currentSubscription, hydratedWorkspace?.subscriptions ?? []),
    initializeCreatorDefaults: !savedOrganization,
    managerName,
    catalog: hydratedCatalog,
    data: {
      ...hydratedManagerWorkspace,
      organizations: (hydratedManagerWorkspace.organizations ?? []).map((item) => item.id === organizationId
        ? { ...item, dssRequestsEnabled: organizationSettings.dss_requests_enabled }
        : item),
      dssInvitations: dssInvitations ?? [],
      dssOrganizationRequests: dssOrganizationRequests ?? [],
    },
  };
}

async function invokeCreatorAssetMigration(body) {
  let result = await supabase.functions.invoke('creator-migrate-assets', { body });
  const status = result.error?.context instanceof Response ? result.error.context.status : null;
  if (!result.error || status !== 401) return result;

  const { data, error } = await supabase.auth.refreshSession();
  if (error || !data.session) {
    return {
      data: null,
      error: new Error('Prisijungimo sesija nebegalioja. Atsijunkite ir prisijunkite iš naujo, tada bandykite dar kartą.'),
    };
  }

  result = await supabase.functions.invoke('creator-migrate-assets', {
    body,
    headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
  return result;
}

export default function CloudEntry({ onExit, onBackToLanding, onPasswordResetComplete }) {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const hasRecoveryLink = () => /[?&#](type=recovery|code=|access_token=|token_hash=|password_reset=)/i.test(window.location.href);
  const hasStoredRecovery = () => {
    try { return window.sessionStorage.getItem('dsspro-password-recovery') === '1'; }
    catch { return false; }
  };
  const [authMode, setAuthMode] = useState(() => hasRecoveryLink() || hasStoredRecovery() ? 'reset' : 'login');
  const [signupRole, setSignupRole] = useState('manager');
  const [workspace, setWorkspace] = useState(null);
  const [initialWorkspaceTab, setInitialWorkspaceTab] = useState('');
  const [initialWorkspaceNotice, setInitialWorkspaceNotice] = useState('');
  const [creatorPreview, setCreatorPreview] = useState(null);
  const [creatorPreviewLoading, setCreatorPreviewLoading] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState('idle');
  const [workspaceLoadAttempt, setWorkspaceLoadAttempt] = useState(0);
  const [selectedOrganizationPresetId, setSelectedOrganizationPresetId] = useState('basic');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', signingPin: '', confirmSigningPin: '', companyName: '', companyCode: '', billingAddress: '', vatCode: '' });
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [legalTermsAccepted, setLegalTermsAccepted] = useState(false);
  const assetMigrationStartedFor = useRef('');
  const recoveryCodeExchangeStartedFor = useRef('');
  const organizationResourcePresets = normalizeOrganizationResourcePresets(
    workspace?.catalog?.organizationResourcePresets ?? defaultOrganizationResourcePresets,
  );

  useEffect(() => {
    let active = true;
    if (hasRecoveryLink()) {
      try { window.sessionStorage.setItem('dsspro-password-recovery', '1'); }
      catch {}
      setAuthMode('reset');
    }
    const exchangeRecoveryCode = async () => {
      const url = new URL(window.location.href);
      const code = url.searchParams.get('code');
      const tokenHash = url.searchParams.get('token_hash');
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, '').replace(/^\/?/, ''));
      const recoveryType = hashParams.get('type') === 'recovery'
        || url.searchParams.get('type') === 'recovery';
      const recoveryKey = code || tokenHash || (recoveryType ? 'recovery-hash' : '');
      if (!recoveryKey || recoveryCodeExchangeStartedFor.current === recoveryKey) return;
      recoveryCodeExchangeStartedFor.current = recoveryKey;
      setAuthMode('reset');
      let error = null;
      if (code) {
        ({ error } = await supabase.auth.exchangeCodeForSession(code));
      } else if (tokenHash) {
        ({ error } = await supabase.auth.verifyOtp({
          type: 'recovery',
          token_hash: tokenHash,
        }));
      } else if (recoveryType) {
        setAuthMode('reset');
        return;
      }
      if (!active) return;
      if (error) {
        try { window.sessionStorage.removeItem('dsspro-password-recovery'); }
        catch {}
        setAuthMode('login');
        setErrorMessage(error.message || 'Atkūrimo nuoroda negalioja arba baigėsi jos galiojimo laikas.');
      } else {
        url.searchParams.delete('code');
        url.searchParams.delete('token_hash');
        url.searchParams.delete('type');
        url.hash = '';
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
      }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY' || (event !== 'SIGNED_OUT' && hasRecoveryLink())) {
        setAuthMode('reset');
        setErrorMessage('');
        setNotice('');
      }
      if (!nextSession) {
        setWorkspace(null);
        setWorkspaceStatus('idle');
      }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage(error.message);
      setSession(data.session);
      if (hasRecoveryLink()) {
        setAuthMode('reset');
      }
      setAuthReady(true);
    });
    void exchangeRecoveryCode();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) return undefined;

    let active = true;
    loadManagerWorkspace(session.user)
      .then((loadedWorkspace) => {
        if (!active) return;
        setWorkspace(loadedWorkspace);
        setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
        if (loadedWorkspace?.companyName) {
          setForm((current) => ({ ...current, companyName: loadedWorkspace.companyName, companyCode: loadedWorkspace.companyCode }));
        }
      })
      .catch((error) => {
        if (!active) return;
        const isNetworkError = error instanceof TypeError || /failed to fetch/i.test(error.message ?? '');
        setErrorMessage(isNetworkError
          ? 'Nepavyko susisiekti su DSS Pro serveriu. Patikrinkite interneto ryšį ir bandykite dar kartą.'
          : error.message || 'Nepavyko įkelti įmonės duomenų.');
        setWorkspaceStatus('error');
      });

    return () => { active = false; };
  }, [session, workspaceLoadAttempt]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || workspaceStatus !== 'ready' || !workspace) return undefined;
    const migrationKey = `${userId}:${workspace.creator ? 'catalog' : 'member'}`;
    if (assetMigrationStartedFor.current === migrationKey) return undefined;
    assetMigrationStartedFor.current = migrationKey;
    let active = true;
    supabase.functions.invoke('creator-migrate-assets', {
      body: workspace.creator ? { catalogOnly: true } : {},
    }).then(({ error }) => {
      if (error && active) setNotice(`Fono failų atnaujinti nepavyko: ${error.message}`);
    }).catch((error) => {
      if (active) setNotice(`Fono failų atnaujinti nepavyko: ${error.message || 'įvyko klaida.'}`);
    });
    return () => { active = false; };
  }, [session?.user?.id, workspaceStatus, workspace]);

  const handleAuth = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');
    setSubmitting(true);
    try {
      if (authMode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(form.email.trim(), {
          redirectTo: `${window.location.origin}/?password_reset=1`,
        });
        if (error) throw error;
        setNotice('Jei toks el. pašto adresas yra registruotas, išsiuntėme slaptažodžio atkūrimo nuorodą.');
        setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
      } else if (authMode === 'reset') {
        if (form.password.length < 8 || form.password !== form.confirmPassword) {
          throw new Error('Slaptažodis turi būti bent 8 simbolių, o abu įrašai turi sutapti.');
        }
        const { error } = await supabase.auth.updateUser({ password: form.password });
        if (error) throw error;
        onPasswordResetComplete?.();
        await supabase.auth.signOut();
        setSession(null);
        setWorkspace(null);
        setWorkspaceStatus('idle');
        setAuthMode('login');
        setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
        try { window.sessionStorage.removeItem('dsspro-password-recovery'); }
        catch {}
        window.history.replaceState({}, document.title, window.location.pathname);
        setNotice('Slaptažodis pakeistas. Prisijunkite nauju slaptažodžiu.');
      } else if (authMode === 'signup') {
        if (!legalTermsAccepted) {
          throw new Error('Norėdami sukurti paskyrą, sutikite su Naudojimo sąlygomis ir patvirtinkite, kad susipažinote su Privatumo politika.');
        }
        if (!/^\d{4}$/.test(form.signingPin) || form.signingPin !== form.confirmSigningPin) {
          throw new Error('Pasirašymo PIN turi būti 4 skaitmenys, o abu įrašai turi sutapti.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            data: {
              full_name: form.fullName.trim(),
              account_type: signupRole,
              ...(signupRole === 'manager' ? { plan_code: 'up_to_20' } : { plan_code: 'free' }),
              signing_pin: form.signingPin,
              legal_terms_accepted: true,
              terms_version: TERMS_VERSION,
              privacy_policy_version: PRIVACY_POLICY_VERSION,
            },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data.session) {
          const loadedWorkspace = await loadManagerWorkspace(data.session.user);
          setSession(data.session);
          setWorkspace(loadedWorkspace);
          setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
        } else {
          setNotice('Paskyra sukurta. Patvirtinkite el. paštą ir prisijunkite; PIN nustatymas bus užbaigtas prieš įmonės kūrimą.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
        if (error) throw error;
        setSession(data.session);
      }
    } catch (error) {
      const message = error.message?.toLowerCase() ?? '';
      setErrorMessage(error.code === 'email_not_confirmed' || message.includes('email not confirmed')
        ? 'Prieš prisijungdami patvirtinkite el. paštą. Patikrinkite gautuosius ir brukalo aplanką.'
        : error.message || 'Nepavyko prisijungti. Patikrinkite duomenis ir bandykite dar kartą.');
    } finally {
      setSubmitting(false);
    }
  };

  const finishSigningPinSetup = async (event) => {
    event.preventDefault();
    if (!session?.user) return;
    setErrorMessage('');
    if (!/^\d{4}$/.test(form.signingPin) || form.signingPin !== form.confirmSigningPin) {
      setErrorMessage('Pasirašymo PIN turi būti 4 skaitmenys, o abu įrašai turi sutapti.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('set_signing_pin', { input_pin: form.signingPin });
      if (error) throw error;
      const loadedWorkspace = await loadManagerWorkspace(session.user);
      setWorkspace(loadedWorkspace);
      setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
      if (loadedWorkspace?.companyName) {
        setForm((current) => ({ ...current, companyName: loadedWorkspace.companyName, companyCode: loadedWorkspace.companyCode }));
      }
      setForm((current) => ({ ...current, signingPin: '', confirmSigningPin: '' }));
    } catch (error) {
      setErrorMessage(error.message || 'Nepavyko nustatyti pasirašymo PIN.');
    } finally {
      setSubmitting(false);
    }
  };

  const finishEmployeePasswordSetup = async (event) => {
    event.preventDefault();
    if (form.password.length < 8 || form.password !== form.confirmPassword) {
      setErrorMessage('Slaptažodis turi būti bent 8 simbolių, o abu įrašai turi sutapti.');
      return;
    }
    setErrorMessage('');
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        password: form.password,
        data: { employee_needs_password: false },
      });
      if (error) throw error;
      const updatedUser = data.user ?? session?.user;
      if (!updatedUser) throw new Error('Nepavyko patvirtinti darbuotojo paskyros.');
      const loadedWorkspace = await loadManagerWorkspace(updatedUser);
      setSession((current) => current ? { ...current, user: updatedUser } : current);
      setWorkspace(loadedWorkspace);
      setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
      setForm((current) => ({ ...current, password: '', confirmPassword: '' }));
    } catch (error) {
      setErrorMessage(error.message || 'Nepavyko nustatyti slaptažodžio.');
    } finally {
      setSubmitting(false);
    }
  };

  const createOrganization = async (event) => {
    event.preventDefault();
    if (!session?.user) return;
    setErrorMessage('');
    setSubmitting(true);
    let organizationCreated = false;
    try {
      const { data: organizationId, error } = await supabase.rpc('create_organization_with_billing_details', {
        organization_name: form.companyName.trim(),
        organization_code: form.companyCode.trim() || null,
        input_billing_address: form.billingAddress.trim(),
        input_vat_code: form.vatCode.trim(),
      });
      if (error) throw error;
      organizationCreated = true;
      const loadedWorkspace = await loadManagerWorkspace(session.user, organizationId);
      loadedWorkspace.initialOrganizationResourcePresetId = selectedOrganizationPresetId;
      if (loadedWorkspace?.requiresOrganization || loadedWorkspace?.organization?.id !== organizationId) {
        throw new Error('Įmonė sukurta, bet jos darbo srities duomenys dar nepasiekiami. Bandykite įkelti iš naujo.');
      }
      setInitialWorkspaceTab('prenumerata');
      setInitialWorkspaceNotice(session.user.user_metadata?.plan_code === 'individual_request'
        ? 'Įmonė sukurta. Parašykite dsspro@inbox.lt ir nurodykite įmonės pavadinimą bei darbuotojų skaičių. Paruoštą individualų planą rasite prenumeratos skiltyje.'
        : 'Įmonė sukurta. Pasirinkite prenumeratos laikotarpį ir pateikite užsakymą.');
      setWorkspace(loadedWorkspace);
      setWorkspaceStatus('ready');
    } catch (error) {
      setErrorMessage(error.message || 'Nepavyko sukurti įmonės.');
      if (organizationCreated) setWorkspaceStatus('error');
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = () => {
    setWorkspace(null);
    setCreatorPreview(null);
    setSelectedOrganizationPresetId('basic');
    setWorkspaceStatus('idle');
    setSession(null);
    setForm({ fullName: '', email: '', password: '', confirmPassword: '', signingPin: '', confirmSigningPin: '', companyName: '', companyCode: '', billingAddress: '', vatCode: '' });
    onExit?.();
    void supabase.auth.signOut().then(({ error }) => {
      if (error) console.error('Could not complete sign out.', error);
    }).catch((error) => console.error('Could not complete sign out.', error));
  };

  const refreshCreatorWorkspace = async ({ exitPreview = false } = {}) => {
    if (!session?.user) return;
    const loadedWorkspace = await loadManagerWorkspace(session.user);
    setWorkspace(loadedWorkspace);
    setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
    if (exitPreview) setCreatorPreview(null);
    return loadedWorkspace;
  };

  const refreshSignedInWorkspace = useCallback(async (organizationId = workspace?.organization?.id, initialTab = '', initialOrganizationResourcePresetId = 'basic') => {
    if (!session?.user) return null;
    const loadedWorkspace = await loadManagerWorkspace(session.user, organizationId);
    if (loadedWorkspace?.initializeCreatorDefaults) {
      loadedWorkspace.initialOrganizationResourcePresetId = initialOrganizationResourcePresetId;
    }
    if (initialTab) setInitialWorkspaceTab(initialTab);
    setWorkspace(loadedWorkspace);
    setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
    return loadedWorkspace;
  }, [session, workspace?.organization?.id]);

  const refreshSignedInSubscription = useCallback(async (organizationId) => {
    if (!organizationId) return [];
    const [subscriptionsResult, plansResult] = await Promise.all([
      supabase.from('workspace_subscriptions')
        .select('id, organization_id, plan_code, plan_name, status, amount_cents, is_addon, starts_at, ends_at, cancel_at_period_end, manual_access_override, order_code, ordered_at, order_months, payment_status, plan_adjustment_data, preinvoice_number:preinvoice_data->>invoiceNumber, preinvoice_issue_date:preinvoice_data->>issueDate, preinvoice_due_date:preinvoice_data->>dueDate, preinvoice_plan_change:preinvoice_data->>planChange, preinvoice_renewal:preinvoice_data->>renewal, preinvoice_reactivation:preinvoice_data->>reactivation, preinvoice_initial_trial_access:preinvoice_data->>initialTrialAccess, preinvoice_service_start:preinvoice_data->>serviceStart, preinvoice_service_end:preinvoice_data->>serviceEnd, preinvoice_total_amount_cents:preinvoice_data->>totalAmountCents, final_invoice_number, final_invoice_issue_date:final_invoice_data->>issueDate, paid_at, created_at, updated_at')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false }),
      supabase.from('subscription_plans')
        .select('code, name, amount_cents, employee_limit, active, organization_id, created_at')
        .order('employee_limit'),
    ]);
    if (subscriptionsResult.error) throw subscriptionsResult.error;
    if (plansResult.error) throw plansResult.error;
    const { data: subscriptionRows } = subscriptionsResult;
    const subscriptions = prioritizeEffectiveSubscription((subscriptionRows ?? []).map(formatSubscription));
    setWorkspace((current) => current?.organization?.id === organizationId
      ? {
        ...current,
        subscriptionPlans: plansResult.data ?? [],
        subscriptionAccess: getSubscriptionAccess(subscriptions[0], subscriptions),
        data: { ...current.data, subscriptions },
      }
      : current);
    return subscriptions;
  }, []);

  const switchManagerOrganization = async (organizationId) => {
    if (!session?.user) return;
    setErrorMessage('');
    setSubmitting(true);
    try {
      const loadedWorkspace = await loadManagerWorkspace(session.user, organizationId);
      setWorkspace(loadedWorkspace);
      setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
    } catch (error) {
      setErrorMessage(error.message || 'Nepavyko pakeisti įmonės darbo srities.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchEmployeeOrganization = async (organizationId) => {
    if (!session?.user) return;
    const { error } = await supabase.rpc('set_employee_organization', {
      input_organization_id: organizationId,
    });
    if (error) throw error;
    const loadedWorkspace = await loadManagerWorkspace(session.user);
    setWorkspace(loadedWorkspace);
    setWorkspaceStatus(getWorkspaceStatus(loadedWorkspace));
  };

  const openCreatorPreview = async (organizationId, role, previewUserId = '') => {
    setErrorMessage('');
    setCreatorPreviewLoading(true);
    try {
      const { error: assetMigrationError } = await invokeCreatorAssetMigration({ organizationId });
      if (assetMigrationError) {
        const details = assetMigrationError.context instanceof Response
          ? await assetMigrationError.context.clone().json().catch(() => null)
          : null;
        throw new Error(`Nepavyko paruošti įmonės failų: ${details?.error ?? assetMigrationError.message}`);
      }
      if (role === 'dss') {
        const [
          savedWorkspace,
          { data: assignments, error: assignmentsError },
          { data: protocolSignatures, error: protocolSignaturesError },
          { data: resourceAccess, error: resourceAccessError },
          { data: employeeSubscriptionActive, error: employeeSubscriptionError },
        ] = await Promise.all([
          loadOrganizationWorkspace(organizationId, workspace?.data.resources ?? []),
          supabase.rpc('get_organization_commission_assignments', { input_organization_id: organizationId }),
          supabase.rpc('get_organization_protocol_commission_signatures', { input_organization_id: organizationId }),
          supabase.from('organization_resource_access')
            .select('document_id, settings')
            .eq('organization_id', organizationId),
          supabase.rpc('has_active_employee_subscription', { input_organization_id: organizationId }),
        ]);
        if (assignmentsError) throw assignmentsError;
        if (protocolSignaturesError) throw protocolSignaturesError;
        if (resourceAccessError) throw resourceAccessError;
        if (employeeSubscriptionError) throw employeeSubscriptionError;
        if (!savedWorkspace) throw new Error('Įmonės darbo sritis dar nesukurta.');

        const organizationMemberships = (workspace.creatorAccounts ?? []).flatMap((account) => (account.organizations ?? [])
          .filter((membership) => membership.id === organizationId)
          .map((membership) => ({ ...account, membership })));
        const dssMembership = organizationMemberships.find((account) => (
          account.membership.role === 'dss_specialist'
          && (!previewUserId || account.id === previewUserId)
        ));
        if (!dssMembership) throw new Error('Pasirinkto DSS specialisto prieiga prie įmonės nerasta.');
        const specialistId = dssMembership.id;
        const listedOrganization = workspace.data.organizations.find((item) => item.id === organizationId);
        if (!listedOrganization) throw new Error('Įmonė nerasta.');

        const hydratedWorkspace = await hydrateWorkspaceAssets(savedWorkspace);
        const savedOrganization = hydratedWorkspace.organizations?.find((item) => item.id === organizationId);
        const organization = buildDssOrganization({
          summary: {
            ...listedOrganization,
            dss: organizationMemberships
              .filter((account) => account.membership.role === 'dss_specialist')
              .map((account) => account.id),
          },
          savedOrganization,
          resourceAccess: resourceAccess ?? [],
          specialistId,
          canManageWorkspace: dssMembership?.membership.canManageWorkspace,
        });
        const specialist = hydratedWorkspace.specialists?.find((item) => item.id === specialistId)
          ?? {
            id: specialistId,
            name: dssMembership?.fullName ?? 'DSS specialistas (peržiūra)',
            email: dssMembership?.email ?? '',
            status: 'Peržiūra',
          };
        const data = {
          ...hydratedWorkspace,
          organizations: [organization],
          employees: (hydratedWorkspace.employees ?? []).filter((employee) => employee.orgId === organizationId),
          archivedEmployees: [],
          protocolBatches: (hydratedWorkspace.protocolBatches ?? []).filter((batch) => batch.orgId === organizationId),
          commissionAssignments: (assignments ?? []).map((assignment) => ({
            ...assignment,
            signaturePath: assignment.consentSignaturePath,
          })),
          protocolCommissionSignatures: protocolSignatures ?? [],
          signatures: (hydratedWorkspace.signatures ?? []).filter((signature) => signature.orgId === organizationId),
          specialists: [specialist],
          subscriptions: (hydratedWorkspace.subscriptions ?? []).filter((subscription) => subscription.orgId === organizationId),
          employeeSubscriptionActive: employeeSubscriptionActive === true,
        };
        setCreatorPreview({
          organizationId,
          role,
          previewUserId: specialistId,
          data,
          subscriptionAccess: getSubscriptionAccess(data.subscriptions[0], data.subscriptions),
        });
      } else {
        const [
          { data: savedWorkspace, error },
          { data: subscriptionRows, error: subscriptionError },
        ] = await Promise.all([
          supabase
            .from('organization_data')
            .select('data')
            .eq('organization_id', organizationId)
            .maybeSingle(),
          supabase.from('workspace_subscriptions')
            .select('id, organization_id, plan_code, plan_name, status, amount_cents, is_addon, starts_at, ends_at, cancel_at_period_end, manual_access_override, order_code, ordered_at, order_months, payment_status, preinvoice_number:preinvoice_data->>invoiceNumber, preinvoice_issue_date:preinvoice_data->>issueDate, preinvoice_due_date:preinvoice_data->>dueDate, preinvoice_plan_change:preinvoice_data->>planChange, preinvoice_renewal:preinvoice_data->>renewal, preinvoice_reactivation:preinvoice_data->>reactivation, preinvoice_initial_trial_access:preinvoice_data->>initialTrialAccess, preinvoice_service_start:preinvoice_data->>serviceStart, preinvoice_service_end:preinvoice_data->>serviceEnd, preinvoice_total_amount_cents:preinvoice_data->>totalAmountCents, final_invoice_number, final_invoice_issue_date:final_invoice_data->>issueDate, paid_at, created_at, updated_at')
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false }),
        ]);
        if (error) throw error;
        if (subscriptionError) throw subscriptionError;
        const hydratedData = await hydrateWorkspaceAssets(savedWorkspace?.data ?? null);
        const data = {
          ...(hydratedData ?? {}),
          subscriptions: prioritizeEffectiveSubscription((subscriptionRows ?? []).map(formatSubscription)),
        };
        setCreatorPreview({ organizationId, role, data });
      }
    } catch (error) {
      setErrorMessage(`Įmonės darbo vietos įkelti nepavyko: ${error.message}`);
      window.alert(`Įmonės darbo vietos įkelti nepavyko: ${error.message}`);
    } finally {
      setCreatorPreviewLoading(false);
    }
  };

  const loadDssOrganization = useCallback(async (organizationId) => {
    const organizationSummary = workspace?.data.organizations.find((item) => item.id === organizationId);
    if (!organizationSummary || !organizationSummary.dss?.includes(session?.user.id)) {
      throw new Error('Neturite prieigos prie šios įmonės.');
    }

    const [
      { data: currentMembership, error: currentMembershipError },
      savedWorkspace,
      { data: assignments, error: assignmentsError },
      { data: protocolSignatures, error: protocolSignaturesError },
      { data: resourceAccess, error: resourceAccessError },
      { data: employeeSubscriptionActive, error: employeeSubscriptionError },
    ] = await Promise.all([
      supabase.from('organization_memberships')
        .select('can_manage_workspace')
        .eq('organization_id', organizationId)
        .eq('user_id', session.user.id)
        .eq('role', 'dss_specialist')
        .maybeSingle(),
      loadOrganizationWorkspace(organizationId, workspace.data.resources ?? []),
      supabase.rpc('get_organization_commission_assignments', { input_organization_id: organizationId }),
      supabase.rpc('get_organization_protocol_commission_signatures', { input_organization_id: organizationId }),
      supabase.from('organization_resource_access')
        .select('document_id, settings')
        .eq('organization_id', organizationId),
      supabase.rpc('has_active_employee_subscription', { input_organization_id: organizationId }),
    ]);
    if (currentMembershipError) throw currentMembershipError;
    if (!currentMembership) throw new Error('Neturite prieigos prie šios įmonės.');
    if (assignmentsError) throw assignmentsError;
    if (protocolSignaturesError) throw protocolSignaturesError;
    if (resourceAccessError) throw resourceAccessError;
    if (employeeSubscriptionError) throw employeeSubscriptionError;
    if (!savedWorkspace) throw new Error('Įmonės darbo sritis dar nesukurta.');

    const storedWorkspace = savedWorkspace;
    const savedOrganization = storedWorkspace.organizations?.find((item) => item.id === organizationId);
    const hydratedWorkspace = await hydrateWorkspaceAssets(storedWorkspace);
    const hydratedAssignments = (assignments ?? []).map((assignment) => ({
      ...assignment,
      signaturePath: assignment.consentSignaturePath,
    }));
    const hydratedProtocolSignatures = protocolSignatures ?? [];
    const organization = buildDssOrganization({
      summary: organizationSummary,
      savedOrganization,
      resourceAccess: resourceAccess ?? [],
      specialistId: session.user.id,
      canManageWorkspace: currentMembership.can_manage_workspace,
    });
    const globalResources = workspace.catalog?.resources?.filter((resource) => !resource.organizationId) ?? [];
    const resourcesById = new Map(globalResources.map((resource) => [resource.id, resource]));
    for (const resource of hydratedWorkspace.resources ?? []) resourcesById.set(resource.id, resource);

    return {
      organization,
      subscriptionAccess: getSubscriptionAccess(
        hydratedWorkspace.subscriptions?.[0],
        hydratedWorkspace.subscriptions ?? [],
      ),
      data: {
        employees: hydratedWorkspace.employees ?? [],
        archivedEmployees: [],
        protocolBatches: hydratedWorkspace.protocolBatches ?? [],
        commissionAssignments: hydratedAssignments,
        protocolCommissionSignatures: hydratedProtocolSignatures,
        signatures: hydratedWorkspace.signatures ?? [],
        subscriptions: hydratedWorkspace.subscriptions ?? [],
        employeeSubscriptionActive: employeeSubscriptionActive === true,
        resources: [...resourcesById.values()],
      },
    };
  }, [session, workspace]);

  if (!authReady) {
    return <main className="grid min-h-screen place-items-center bg-slate-100 px-4"><p className="text-sm text-slate-600">Tikrinama prisijungimo būsena…</p></main>;
  }
  if (authMode === 'reset') {
    return <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10 text-slate-900">
      <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Nustatykite naują slaptažodį</h1>
        <p className="mt-2 text-sm text-slate-600">Įveskite ir patvirtinkite naują slaptažodį.</p>
        <form onSubmit={handleAuth} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">Naujas slaptažodis<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
          <label className="block text-sm font-medium">Pakartokite slaptažodį<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={8} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} required /></label>
          <button className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={submitting}><LogIn size={16} />{submitting ? 'Keičiamas…' : 'Pakeisti slaptažodį'}</button>
        </form>
        {notice && <p role="status" className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
        {errorMessage && <p role="alert" className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">{errorMessage}</p>}
      </section>
    </main>;
  }
  if (authMode !== 'reset' && session && (workspaceStatus === 'idle' || workspaceStatus === 'loading')) {
    return <main className="grid min-h-screen place-items-center bg-slate-100 px-4"><div role="status" className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm"><span className="size-4 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" aria-hidden="true" /><span><strong className="block text-slate-900">Prisijungta</strong><span className="text-slate-500">Kraunama jūsų darbo sritis…</span></span></div></main>;
  }

  if (authMode !== 'reset' && session && workspaceStatus === 'ready' && workspace) {
    if (workspace.creator && creatorPreviewLoading) {
      return <main className="grid min-h-screen place-items-center bg-slate-100 px-4"><p className="text-sm text-slate-600">Įkeliama pasirinktos įmonės darbo vieta…</p></main>;
    }
    if (workspace.creator && creatorPreview) {
      const sourceData = creatorPreview.data;
      const listedOrganization = workspace.data.organizations.find((item) => item.id === creatorPreview.organizationId);
      const organizationMemberships = workspace.creatorAccounts.flatMap((account) => (account.organizations ?? [])
        .filter((membership) => membership.id === creatorPreview.organizationId)
        .map((membership) => ({ ...account, membership })));
      const managerAccount = organizationMemberships.find((account) => account.membership.role === 'manager');
      const savedOrganization = sourceData?.organizations?.find((item) => item.id === creatorPreview.organizationId);
      const sourceOrganization = listedOrganization && {
        ...savedOrganization,
        ...listedOrganization,
        manager: managerAccount?.fullName ?? savedOrganization?.manager ?? '',
        dss: organizationMemberships.filter((account) => account.membership.role === 'dss_specialist').map((account) => account.id),
      };
      if (sourceOrganization) {
        const dssId = creatorPreview.previewUserId ?? sourceOrganization.dss?.[0] ?? '';
        const dssSpecialist = sourceData?.specialists?.find((specialist) => specialist.id === dssId)
          ?? { id: dssId, name: 'DSS specialistas (peržiūra)', email: '', status: 'Peržiūra' };
        const previewOrganization = creatorPreview.role === 'dss'
          ? { ...sourceOrganization, dss: [...new Set([...(sourceOrganization.dss ?? []), dssId])] }
          : sourceOrganization;
        const previewData = {
          ...(sourceData ?? {}),
          organizations: [previewOrganization],
          employees: (sourceData?.employees ?? []).filter((employee) => employee.orgId === creatorPreview.organizationId),
          archivedEmployees: (sourceData?.archivedEmployees ?? []).filter((record) => record.orgId === creatorPreview.organizationId),
          protocolBatches: (sourceData?.protocolBatches ?? []).filter((batch) => batch.orgId === creatorPreview.organizationId),
          specialists: creatorPreview.role === 'dss' ? [dssSpecialist] : sourceData?.specialists ?? [],
          signatures: (sourceData?.signatures ?? []).filter((signature) => signature.orgId === creatorPreview.organizationId),
          resources: sourceData?.resources ?? workspace.data.resources,
          resourceTypes: sourceData?.resourceTypes ?? workspace.data.resourceTypes,
          subscriptions: (sourceData?.subscriptions ?? []).filter((subscription) => subscription.orgId === creatorPreview.organizationId),
        };
        return <WorkspaceRenderBoundary><Suspense fallback={<WorkspaceLoading />}><LocalWorkspace
          key={`creator-preview-${creatorPreview.organizationId}-${creatorPreview.role}-${creatorPreview.previewUserId ?? ''}`}
          userRole={creatorPreview.role}
          onRoleChange={() => {}}
          onExit={signOut}
          initialCloudData={previewData}
          cloudOrganization={{
            id: sourceOrganization.id,
            name: sourceOrganization.name,
            company_code: sourceOrganization.companyCode,
            billing_address: sourceOrganization.billingAddress,
            vat_code: sourceOrganization.vatCode,
          }}
          cloudManagerName={sourceOrganization.manager}
          cloudUserCreatedAt={managerAccount?.createdAt ?? ''}
          subscriptionPlans={workspace.subscriptionPlans ?? []}
          onRefreshSubscription={refreshSignedInSubscription}
          cloudMode
          cloudUserId={session.user.id}
          creatorManagementContext={creatorPreview.role === 'vadovas' ? `${sourceOrganization.name} · vadovo peržiūra` : ''}
          creatorPreviewContext={creatorPreview.role === 'dss' ? `${sourceOrganization.name} · ${dssSpecialist.name}` : ''}
          previewUserId={creatorPreview.role === 'dss' ? creatorPreview.previewUserId : ''}
          onExitCreatorPreview={() => setCreatorPreview(null)}
          onCreatorWorkspaceChanged={() => refreshCreatorWorkspace()}
          onCreatorOrganizationDeleted={() => refreshCreatorWorkspace({ exitPreview: true })}
          onCreatorAccountDeleted={() => refreshCreatorWorkspace()}
          initialOpenedDssOrganizationId={creatorPreview.role === 'dss' ? creatorPreview.organizationId : ''}
          initialDssSubscriptionAccess={creatorPreview.subscriptionAccess ?? null}
        /></Suspense></WorkspaceRenderBoundary>;
      }
    }
    return <WorkspaceRenderBoundary><Suspense fallback={<WorkspaceLoading />}><LocalWorkspace
        key={workspace.creator ? 'creator-workspace' : `signed-in-workspace-${workspace.organization?.id ?? workspace.data.organizations?.[0]?.id ?? ''}`}
      userRole={workspace.creator ? 'kurejas' : workspace.employee ? 'darbuotojas' : workspace.dss ? 'dss' : 'vadovas'}
      onRoleChange={() => {}}
      onExit={signOut}
      initialCloudData={workspace.data}
      creatorCatalog={workspace.catalog}
      initializeCreatorDefaults={workspace.initializeCreatorDefaults}
      initialOrganizationResourcePresetId={workspace.initialOrganizationResourcePresetId}
      creatorAccounts={workspace.creatorAccounts}
      onCreatorPreview={openCreatorPreview}
      onCreatorWorkspaceChanged={() => refreshCreatorWorkspace()}
      onCreatorOrganizationDeleted={() => refreshCreatorWorkspace({ exitPreview: true })}
      onCreatorAccountDeleted={() => refreshCreatorWorkspace()}
      onRefreshSubscription={refreshSignedInSubscription}
      cloudOrganization={workspace.organization}
      initialActiveTab={initialWorkspaceTab}
      onInitialTabApplied={() => setInitialWorkspaceTab('')}
      initialNotice={initialWorkspaceNotice}
      onInitialNoticeApplied={() => setInitialWorkspaceNotice('')}
      availableOrganizations={workspace.availableOrganizations ?? []}
      subscriptionPlans={workspace.subscriptionPlans ?? []}
      subscriptionAccess={workspace.subscriptionAccess ?? { readOnly: false, locked: false }}
      individualPlanRequested={session.user.user_metadata?.plan_code === 'individual_request'}
      cloudManagerName={workspace.managerName}
      cloudUserCreatedAt={session.user.created_at ?? ''}
      onLoadDssOrganization={workspace.dss ? loadDssOrganization : undefined}
      onRefreshWorkspace={refreshSignedInWorkspace}
      onSwitchOrganization={switchManagerOrganization}
      employeeOrganizations={workspace.employeeOrganizations ?? []}
      onSwitchEmployeeOrganization={switchEmployeeOrganization}
      cloudMode
      cloudUserId={session.user.id}
    /></Suspense></WorkspaceRenderBoundary>;
  }

  return <main className="grid min-h-screen place-items-center bg-slate-100 px-4 py-10 text-slate-900">
    <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-md bg-emerald-950 text-emerald-200"><Building2 size={21} /></span><div><p className="text-lg font-bold">DSS Pro</p><p className="text-sm text-slate-500">Prisijungimas prie paskyros</p></div></div>
      {session && workspaceStatus === 'employee-password-needed' ? <>
        <h1 className="text-xl font-bold">Susikurkite slaptažodį</h1><p className="mt-1 text-sm text-slate-600">Kvietimo nuoroda patvirtinta. Susikurkite slaptažodį, o kitame žingsnyje nustatykite PIN dokumentams pasirašyti.</p>
        <form onSubmit={finishEmployeePasswordSetup} className="mt-5 space-y-4"><label className="block text-sm font-medium">Naujas slaptažodis<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label><label className="block text-sm font-medium">Pakartokite slaptažodį<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={8} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} required /></label><button className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={submitting}><LogIn size={16} />{submitting ? 'Išsaugoma…' : 'Sukurti slaptažodį'}</button></form>
      </> : session && workspaceStatus === 'employee-account' ? <>
        <h1 className="text-xl font-bold">Darbuotojo paskyra</h1><p className="mt-1 text-sm text-slate-600">Prisijungėte kaip darbuotojas, bet šiuo metu neturite aktyvios vietos įmonės plane. Taip gali būti, jei vadovas dar neatsiuntė kvietimo, įmonės planas neapmokėtas arba visos apmokėtos vietos užimtos. Kreipkitės į įmonės vadovą.</p><button type="button" className="mt-5 w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold" onClick={signOut}>Atsijungti</button>
      </> : session && workspaceStatus === 'dss-specialist' ? <>
        <h1 className="text-xl font-bold">DSS specialisto paskyra</h1><p className="mt-1 text-sm text-slate-600">Jūsų paskyra aktyvi. Šiuo metu neturite prižiūrimų įmonių; galėsite peržiūrėti ir priimti vadovų kvietimus prisijungę šiuo el. paštu: <strong>{session.user.email}</strong>.</p><button type="button" className="mt-5 w-full rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold" onClick={signOut}>Atsijungti</button>
      </> : session && workspaceStatus === 'pin-needed' ? <>
        <h1 className="text-xl font-bold">Nustatykite pasirašymo PIN</h1><p className="mt-1 text-sm text-slate-600">PIN bus naudojamas dokumentams pasirašyti. Jis saugomas užšifruotu hash’u ir niekada nerodomas nustatymuose.</p>
        <form onSubmit={finishSigningPinSetup} className="mt-5 space-y-4"><label className="block text-sm font-medium">4 skaitmenų PIN<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" value={form.signingPin} onChange={(event) => setForm({ ...form, signingPin: event.target.value })} required /></label><label className="block text-sm font-medium">Pakartokite PIN<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" value={form.confirmSigningPin} onChange={(event) => setForm({ ...form, confirmSigningPin: event.target.value })} required /></label><button className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={submitting}><LogIn size={16} />{submitting ? 'Išsaugoma…' : 'Nustatyti PIN'}</button></form>
      </> : session && workspaceStatus === 'organization-needed' ? <>
        <h1 className="text-xl font-bold">Sukurkite įmonę</h1><p className="mt-1 text-sm text-slate-600">Įmonės duomenys bus atskirti nuo kitų paskyrų. Pateikti rekvizitai bus naudojami sąskaitoms, o PVM kodą ir adresą vėliau galėsite keisti įmonės nustatymuose.</p><p className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{session.user.user_metadata?.plan_code === 'individual_request'
          ? <>Jūsų įmonei reikalingas individualus planas. Sukūrę įmonę, parašykite <a className="font-semibold underline" href="mailto:dsspro@inbox.lt">dsspro@inbox.lt</a> ir nurodykite įmonės pavadinimą bei darbuotojų skaičių. Paruoštą planą rasite prenumeratos skiltyje.</>
          : `Pasirinktas planas: ${({ up_to_20: 'Iki 20 darbuotojų · 29,99 €/mėn.', up_to_50: 'Iki 50 darbuotojų · 49,99 €/mėn.', up_to_75: 'Iki 75 darbuotojų · 59,99 €/mėn.', up_to_200: 'Iki 200 darbuotojų · 129,99 €/mėn.' })[session.user.user_metadata?.plan_code] ?? 'Iki 20 darbuotojų · 29,99 €/mėn.'}. Išankstinę sąskaitą apmokėkite per 5 dienas.`}</p>
        <form onSubmit={createOrganization} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">Įmonės bibliotekos rinkinys<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={selectedOrganizationPresetId} onChange={(event) => setSelectedOrganizationPresetId(event.target.value)}>{organizationResourcePresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-600">Pasirinkti šablonai bus priskirti sukūrus įmonę. Vėliau galėsite pasirinkti kitą rinkinį ir koreguoti šablonų varneles bibliotekoje.</span></label>
          <label className="block text-sm font-medium">Įmonės pavadinimas<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" autoComplete="organization" value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} required /></label>
          <label className="block text-sm font-medium">Įmonės kodas<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.companyCode} onChange={(event) => setForm({ ...form, companyCode: event.target.value })} /></label>
          <label className="block text-sm font-medium">PVM mokėtojo kodas<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" maxLength={40} value={form.vatCode} onChange={(event) => setForm({ ...form, vatCode: event.target.value })} placeholder="LT123456789" /></label>
          <label className="block text-sm font-medium">Adresas<textarea className="mt-1 min-h-20 w-full rounded-md border border-slate-300 px-3 py-2" maxLength={500} value={form.billingAddress} onChange={(event) => setForm({ ...form, billingAddress: event.target.value })} placeholder="Gatvė, miestas, pašto kodas, šalis" /></label>
          <button className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={submitting}><Building2 size={16} />{submitting ? 'Kuriama…' : 'Sukurti įmonę'}</button>
        </form>
      </> : session && workspaceStatus === 'error' ? <>
        <h1 className="text-xl font-bold">Nepavyko atidaryti darbo srities</h1>
        <p className="mt-2 text-sm text-rose-700">{errorMessage}</p>
        <button type="button" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700" onClick={() => { setErrorMessage(''); setWorkspaceStatus('idle'); setWorkspaceLoadAttempt((attempt) => attempt + 1); }}>Bandyti dar kartą</button>
        <button type="button" className="mt-3 w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={signOut}>Atsijungti</button>
      </> : <>
        <h1 className="text-xl font-bold">{authMode === 'signup' ? signupRole === 'manager' ? 'Sukurkite vadovo paskyrą' : 'Sukurkite DSS specialisto paskyrą' : authMode === 'forgot' ? 'Atkurkite slaptažodį' : authMode === 'reset' ? 'Nustatykite naują slaptažodį' : 'Prisijunkite'}</h1>{authMode === 'signup' && <p className="mt-1 text-sm text-slate-600">{signupRole === 'manager' ? 'Patvirtinus el. paštą galėsite sukurti įmonės paskyrą.' : 'Patvirtinę el. paštą iškart galėsite naudotis DSS specialisto paskyra. Įmonės duomenų įvesti nereikia; vadovų kvietimus priimsite prisijungę.'}</p>}
        {authMode === 'forgot' && <p className="mt-2 text-sm text-slate-600">Įveskite paskyros el. pašto adresą. Jei jis registruotas, atsiųsime slaptažodžio atkūrimo nuorodą.</p>}
        {authMode === 'reset' && <p className="mt-2 text-sm text-slate-600">Įveskite ir patvirtinkite naują slaptažodį.</p>}
        {authMode === 'signup' && <div className="mt-4 grid grid-cols-2 gap-2 rounded-md bg-slate-100 p-1 text-xs font-semibold"><button type="button" className={`rounded px-2 py-2 ${signupRole === 'manager' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`} onClick={() => setSignupRole('manager')}>Vadovo paskyra</button><button type="button" className={`rounded px-2 py-2 ${signupRole === 'dss_specialist' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`} onClick={() => setSignupRole('dss_specialist')}>DSS specialisto paskyra</button></div>}
        <form onSubmit={handleAuth} className="mt-5 space-y-4">
          {authMode === 'signup' && <label className="block text-sm font-medium">Vardas ir pavardė<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" autoComplete="name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required /></label>}
          {authMode !== 'reset' && <label className="block text-sm font-medium">El. paštas<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>}
          {authMode !== 'forgot' && <label className="block text-sm font-medium">Slaptažodis<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>}
          {authMode === 'reset' && <label className="block text-sm font-medium">Pakartokite slaptažodį<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={8} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} required /></label>}
          {authMode === 'login' && <button type="button" className="block text-sm font-semibold text-emerald-800 hover:text-emerald-950" onClick={() => { setAuthMode('forgot'); setErrorMessage(''); setNotice(''); }}>Pamiršau slaptažodį</button>}
          {authMode === 'signup' && <>
            <label className="block text-sm font-medium">Pasirašymo PIN (4 skaitmenys)<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" value={form.signingPin} onChange={(event) => setForm({ ...form, signingPin: event.target.value })} required /></label>
            <label className="block text-sm font-medium">Pakartokite pasirašymo PIN<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} pattern="[0-9]{4}" value={form.confirmSigningPin} onChange={(event) => setForm({ ...form, confirmSigningPin: event.target.value })} required /></label>
            <label className="flex items-start gap-2 text-sm leading-5 text-slate-600"><input className="mt-1" type="checkbox" checked={legalTermsAccepted} onChange={(event) => setLegalTermsAccepted(event.target.checked)} required /><span>Sutinku su <a className="font-semibold text-emerald-800 underline" href="/naudojimo-salygos" target="_blank" rel="noreferrer">Naudojimo sąlygomis</a> ir patvirtinu, kad susipažinau su <a className="font-semibold text-emerald-800 underline" href="/privatumo-politika" target="_blank" rel="noreferrer">Privatumo politika</a>. Tai nėra sutikimas analitiniams slapukams.</span></label>
          </>}
          <button className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={submitting}>{authMode === 'signup' ? <UserPlus size={16} /> : <LogIn size={16} />}{submitting ? 'Vykdoma…' : authMode === 'signup' ? 'Sukurti paskyrą' : authMode === 'forgot' ? 'Siųsti atkūrimo nuorodą' : authMode === 'reset' ? 'Pakeisti slaptažodį' : 'Prisijungti'}</button>
        </form>
        {(authMode === 'forgot' || authMode === 'reset') ? <button type="button" className="mt-4 w-full text-sm font-semibold text-emerald-800 hover:text-emerald-950" onClick={() => { setAuthMode('login'); setErrorMessage(''); setNotice(''); setForm((current) => ({ ...current, password: '', confirmPassword: '' })); }}>Grįžti į prisijungimą</button>
          : onBackToLanding ? <button type="button" className="mt-4 w-full text-sm font-semibold text-emerald-800 hover:text-emerald-950" onClick={onBackToLanding}>Pasirinkti planą ir registruotis</button>
            : <button type="button" className="mt-4 w-full text-sm font-semibold text-emerald-800 hover:text-emerald-950" onClick={() => { setAuthMode(authMode === 'signup' ? 'login' : 'signup'); setErrorMessage(''); setNotice(''); }}>{authMode === 'signup' ? 'Jau turite paskyrą? Prisijunkite' : 'Neturite paskyros? Registruokitės'}</button>}
      </>}
      {notice && <p role="status" className="mt-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {errorMessage && workspaceStatus !== 'error' && <p role="alert" className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">{errorMessage}</p>}
      {session && workspaceStatus !== 'error' && <button type="button" className="mt-4 inline-flex w-full items-center justify-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900" onClick={signOut}><LogOut size={15} />Atsijungti</button>}
    </section>
    <p className="mt-5 text-center text-xs text-slate-500"><button type="button" className="font-semibold text-emerald-800 underline" onClick={() => window.dispatchEvent(new Event('dsspro:open-cookie-settings'))}>Slapukų nustatymai</button></p>
  </main>;
}