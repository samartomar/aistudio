import React, { useState } from 'react';
import {
  CatalogItem,
  FindingDisposition,
  PINNED_WS2_R8,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  downloadJsonFile,
  getActiveUserDraft,
  getWholeSources,
  ROLE_META,
  shortHash,
} from '../utils/workbenchLogic';
import { FoldRegion, RequiredLabel } from './UiPrimitives';

interface EvidenceViewProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  onAddDisposition: (disp: FindingDisposition) => void;
  onNotify: (msg: string) => void;
}

const CAPTURED_SCAN = PINNED_WS2_R8.scanEvidence;

export const EvidenceView: React.FC<EvidenceViewProps> = ({
  store,
  staticData,
  onAddDisposition,
  onNotify,
}) => {
  const role = store.role;
  const isAdmin = role === 'admin';

  // Items relevant to the current setup (capped for selector ergonomics, always putting captured scan item first if present)
  const setupItemIds = new Set<string>();
  if (isAdmin) {
    store.adminDraft.items.forEach((id) => setupItemIds.add(id));
    const { whole } = getWholeSources(store.adminDraft);
    staticData.items.forEach((item) => {
      if (whole.includes(item.frameworkName) && setupItemIds.size < 25) setupItemIds.add(item.id);
    });
  } else {
    const ud = getActiveUserDraft(store);
    ud.items.forEach((id) => setupItemIds.add(id));
    Object.values(ud.baseItems).forEach((arr) => arr.forEach((id) => setupItemIds.add(id)));
  }

  const capturedItem = staticData.items.find((i) => i.scanEvidenceCaptured);
  const setupItems = staticData.items.filter((i) => setupItemIds.has(i.id));
  const displaySubjects: CatalogItem[] =
    setupItems.length > 0
      ? setupItems.slice(0, 24)
      : capturedItem
        ? [capturedItem, ...staticData.items.filter((i) => i.id !== capturedItem.id).slice(0, 3)]
        : staticData.items.slice(0, 4);

  const defaultId =
    displaySubjects.find((i) => i.scanEvidenceCaptured)?.id ??
    displaySubjects[0]?.id ??
    staticData.items[0].id;

  const [selectedItemId, setSelectedItemId] = useState<string>(defaultId);
  const activeItem = staticData.items.find((i) => i.id === selectedItemId) ?? displaySubjects[0];
  const isCapturedItem = Boolean(activeItem?.scanEvidenceCaptured);

  // Finding disposition form
  const [findingTitle, setFindingTitle] = useState(activeItem?.findings[0]?.title ?? '');
  const [disposition, setDisposition] = useState<FindingDisposition['disposition']>('acknowledged');
  const [organization, setOrganization] = useState(
    store.adminDraft.organization || PINNED_WS2_R8.recorded.adminTeamSelection.organization
  );
  const [reviewer, setReviewer] = useState(store.adminDraft.accountable || '');
  const [reason, setReason] = useState('');
  const [conditions, setConditions] = useState('');
  const [gapsAccepted, setGapsAccepted] = useState('');
  const [reviewByDate, setReviewByDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Local / repo scan contract notice
  const [scanTarget, setScanTarget] = useState('');
  const [scanOutput, setScanOutput] = useState<string | null>(null);

  const handleSelectItem = (item: CatalogItem) => {
    setSelectedItemId(item.id);
    setFindingTitle(item.findings[0]?.title ?? item.title);
    setFormError(null);
  };

  const handleSaveDisposition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewer.trim() || !reason.trim()) {
      setFormError('Reviewer name and rationale are required to record a finding disposition.');
      return;
    }
    if (disposition === 'accepted-risk' && (!conditions.trim() || !reviewByDate.trim())) {
      setFormError('Accepted-risk dispositions require conditions and a review-by date.');
      return;
    }
    setFormError(null);
    onAddDisposition({
      id: `disp-${Date.now()}`,
      itemId: activeItem.id,
      findingTitle: findingTitle.trim() || activeItem.title,
      disposition,
      organization: organization.trim() || 'Local workspace',
      reviewer: reviewer.trim(),
      reason: reason.trim(),
      conditions: disposition === 'accepted-risk' ? conditions.trim() : undefined,
      gapsAccepted: disposition === 'accepted-risk' ? gapsAccepted.trim() : undefined,
      reviewByDate: disposition === 'accepted-risk' ? reviewByDate.trim() : undefined,
      recordedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setReason('');
    setConditions('');
    setGapsAccepted('');
    onNotify(`Recorded ${disposition} note for ${activeItem.title}.`);
  };

  const itemDispositions = store.findingDispositions.filter((d) => d.itemId === activeItem.id);
  const summary = CAPTURED_SCAN.assessment.summary;

  return (
    <div className="flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
          Check it · {ROLE_META[role].label}
        </span>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Evidence
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Read supplied Scan evidence on demand, distinguish acquisition, authentication, applicability, and assessment, and keep local finding dispositions in a separate file.
        </p>
      </header>

      {/* On this setup */}
      <section
        id="evidence-setup"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            On this setup ({setupItems.length})
          </h2>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              1 item has a captured WS2 r8 Scan summary
            </span>
            {capturedItem && !displaySubjects.some((i) => i.id === capturedItem.id) && (
              <button
                type="button"
                onClick={() => handleSelectItem(capturedItem)}
                className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Inspect captured summary (brainstorming)
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-gutter-sm">
          {displaySubjects.map((item) => {
            const active = item.id === activeItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectItem(item)}
                className={`px-gutter-md py-2 rounded-md border text-left transition-colors cursor-pointer flex items-center gap-gutter-xs ${
                  active
                    ? 'bg-light-primary-container dark:bg-dark-primary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline'
                }`}
              >
                <span className="font-body text-body-sm">{item.title}</span>
                <span
                  className={`font-mono text-label-sm ${
                    item.scanEvidenceCaptured
                      ? 'text-light-error dark:text-dark-error'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  · {item.scanEvidenceCaptured ? 'DO NOT INSTALL (58)' : 'not-supplied'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Evidence for one item */}
      <section
        id="evidence-detail"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Evidence for {activeItem.title}
            </h2>
            <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 break-all">
              {activeItem.itemId} · {activeItem.frameworkName} · contentSha256 {shortHash(activeItem.contentSha256, 12)}
            </p>
          </div>
          {isCapturedItem ? (
            <span className="px-gutter-md py-1 rounded-md border bg-light-error-container/60 dark:bg-dark-error-container/60 border-light-error dark:border-dark-error text-light-on-error-container dark:text-dark-on-error-container font-mono text-label-md font-semibold">
              {summary.label} · Score {summary.score}
            </span>
          ) : (
            <span className="px-gutter-md py-1 rounded-md border bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-md">
              Scan summary: not-supplied
            </span>
          )}
        </div>

        {isCapturedItem ? (
          <>
            {/* Separate provenance & trust states per WS2 r8 contract */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Acquisition
                </span>
                <span className="font-mono text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                  {CAPTURED_SCAN.acquisition}
                </span>
                <span className="block font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  status: {CAPTURED_SCAN.status} · live advisories: {String(CAPTURED_SCAN.liveAdvisoriesAvailable)}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-success/40 p-gutter-md">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Authentication
                </span>
                <span className="font-mono text-body-md font-medium text-success">
                  {CAPTURED_SCAN.authentication} ({CAPTURED_SCAN.verification.status})
                </span>
                <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 break-all">
                  signer: {CAPTURED_SCAN.verification.signer.identity} · withdrawn: {String(CAPTURED_SCAN.verification.withdrawn)}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-warning/40 p-gutter-md">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Applicability
                </span>
                <span className="font-mono text-body-md font-medium text-warning">
                  {CAPTURED_SCAN.applicability.status}
                </span>
                <span className="block font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {CAPTURED_SCAN.applicability.reason}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-error/40 dark:border-dark-error/40 p-gutter-md">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Assessment
                </span>
                <span className="font-mono text-body-md font-medium text-light-error dark:text-dark-error">
                  {summary.label} ({summary.score})
                </span>
                <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  coverage: {summary.coverage} · reason: {summary.reason}
                </span>
              </div>
            </div>

            {/* Scanner metadata, tools, and notAnalysed files */}
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm font-mono text-body-sm">
              <div className="flex flex-wrap gap-x-gutter-lg gap-y-1 text-light-on-surface dark:text-dark-on-surface">
                <span>Scanner: {summary.scanner}</span>
                <span>Files: {summary.files.length}</span>
                <span>Scan key: {summary.scanKey}</span>
                <span>Signed: {CAPTURED_SCAN.verification.signedAt[0]}</span>
              </div>
              <div className="flex flex-wrap gap-x-gutter-lg gap-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Issuer: {CAPTURED_SCAN.verification.signer.issuer}</span>
                <span>Bundle SHA-256: {shortHash(CAPTURED_SCAN.verification.bundleSha256, 16)}…</span>
                <span>Originals: {CAPTURED_SCAN.originals.length}</span>
              </div>
              <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-1">
                <span className="text-light-on-surface font-medium">Tools executed ({summary.tools.length}):</span>
                {summary.tools.map((t) => (
                  <span key={t.tool} className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    • {t.tool} {t.version} → result: <strong>{t.result}</strong> (high: {t.counts.high ?? 0}, medium: {t.counts.medium ?? 0}, low: {t.counts.low ?? 0})
                  </span>
                ))}
              </div>
              {summary.notAnalysed.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-warning">
                  Not analysed ({summary.notAnalysed.length}):{' '}
                  {summary.notAnalysed
                    .map((na) => `${na.path} (secretsChecked: ${String(na.secretsChecked)})`)
                    .join(', ')}
                </div>
              )}
            </div>

            {/* All 11 real findings */}
            <div className="flex flex-col gap-gutter-sm">
              <h3 className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Captured Scan findings ({activeItem.findings.length} ·{' '}
                {activeItem.findings.filter((f) => f.severity === 'high').length} high,{' '}
                {activeItem.findings.filter((f) => f.severity === 'medium').length} medium,{' '}
                {activeItem.findings.filter((f) => f.severity === 'low').length} low)
              </h3>
              {activeItem.findings.map((f) => (
                <div
                  key={f.id}
                  className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {f.title}
                      </span>
                      {f.ruleId && (
                        <span className="font-mono text-label-sm px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {f.ruleId}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-label-sm uppercase font-semibold ${
                        f.severity === 'high'
                          ? 'text-light-error dark:text-dark-error'
                          : f.severity === 'medium'
                            ? 'text-warning'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {f.severity}
                    </span>
                  </div>
                  <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {f.detail}
                  </p>
                  {f.fingerprint && (
                    <p className="font-mono text-label-sm text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                      fingerprint: {f.fingerprint}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              No captured Scan summary is supplied for <code className="font-mono">{activeItem.itemId}</code> in the pinned WS2 r8 packet.
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Scan release status on this host: <code className="font-mono">{store.host.scanReleaseStatus}</code>. In WS2 r8, verified Scan evidence was captured for{' '}
              <button
                type="button"
                onClick={() => capturedItem && handleSelectItem(capturedItem)}
                className="font-mono text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                superpowers.skill.brainstorming
              </button>
              .
            </p>
          </div>
        )}

        {/* Recorded dispositions for this item */}
        {itemDispositions.length > 0 && (
          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between">
              <h3 className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Recorded dispositions ({itemDispositions.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile('aihq-finding-dispositions.json', store.findingDispositions);
                  onNotify('Exported finding review notes JSON.');
                }}
                className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Export notes JSON
              </button>
            </div>
            {itemDispositions.map((d) => (
              <div
                key={d.id}
                className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                    {d.findingTitle} · <code className="font-mono">{d.disposition}</code>
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {d.reviewer} ({d.organization}) · {d.recordedAt}
                  </span>
                </div>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {d.reason}
                </p>
                {d.conditions && (
                  <p className="font-mono text-label-sm text-warning mt-1">
                    Conditions: {d.conditions} · Review by: {d.reviewByDate}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Record a finding disposition fold */}
        <FoldRegion
          id="evidence-disposition-form"
          title="Record a finding disposition"
          subtitle="Local review notes travel in a separate JSON file."
        >
          <form onSubmit={handleSaveDisposition} className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium">Finding</span>
              <input
                type="text"
                value={findingTitle}
                onChange={(e) => setFindingTitle(e.target.value)}
                placeholder="e.g., Tool Parameter Abuse (TM1)"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium">Disposition</span>
              <select
                value={disposition}
                onChange={(e) => setDisposition(e.target.value as FindingDisposition['disposition'])}
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              >
                <option value="acknowledged">Acknowledged</option>
                <option value="mitigated">Mitigated</option>
                <option value="accepted-risk">Accepted risk</option>
                <option value="false-positive">False positive</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium">Organization</span>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium">
                <RequiredLabel complete={Boolean(reviewer.trim())}>Reviewer</RequiredLabel>
              </span>
              <input
                type="text"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                placeholder="Reviewer name"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-body text-label-sm font-medium">
                <RequiredLabel complete={Boolean(reason.trim())}>Reason / evidence note</RequiredLabel>
              </span>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this finding is acknowledged, mitigated, or accepted…"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              />
            </label>

            {disposition === 'accepted-risk' && (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-label-sm font-medium">
                    <RequiredLabel complete={Boolean(conditions.trim())}>Conditions</RequiredLabel>
                  </span>
                  <input
                    type="text"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    placeholder="e.g., Internal repos only"
                    className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-label-sm font-medium">
                    <RequiredLabel complete={Boolean(reviewByDate.trim())}>Review-by date</RequiredLabel>
                  </span>
                  <input
                    type="date"
                    value={reviewByDate}
                    onChange={(e) => setReviewByDate(e.target.value)}
                    className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs md:col-span-2">
                  <span className="font-body text-label-sm font-medium">Gaps accepted (optional)</span>
                  <input
                    type="text"
                    value={gapsAccepted}
                    onChange={(e) => setGapsAccepted(e.target.value)}
                    className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                  />
                </label>
              </>
            )}

            {formError && (
              <p className="md:col-span-2 font-body text-body-sm text-light-error dark:text-dark-error">
                {formError}
              </p>
            )}

            <div className="md:col-span-2 flex flex-wrap items-center gap-gutter-sm">
              <button
                type="submit"
                className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                Save disposition note
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile('aihq-finding-dispositions.json', store.findingDispositions);
                  onNotify('Exported all finding dispositions.');
                }}
                className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md cursor-pointer"
              >
                Export notes JSON
              </button>
            </div>
          </form>
        </FoldRegion>
      </section>

      {/* Scan your material — truthful WS2 r8 host contract */}
      <section
        id="evidence-scan-material"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Scan your material
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            This host can inspect supplied evidence. It does not start a repository scan.
          </p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <input
            type="text"
            value={scanTarget}
            onChange={(e) => setScanTarget(e.target.value)}
            placeholder="Local folder path or https://github.com/org/repo…"
            className="flex-1 min-w-[240px] px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
          />
          <button
            type="button"
            onClick={() => {
              const target = scanTarget.trim() || '(no target entered)';
              setScanOutput(
                `Host capability check (${new Date().toLocaleTimeString()}):\n` +
                  `• Target: ${target}\n` +
                  `• Installed @aihq/scan: ${store.host.installedVersions.scan} (commit ${shortHash(PINNED_WS2_R8.identities.packages.scan.commit, 10)})\n` +
                  `• Result: unavailable — This host can inspect supplied evidence. It does not start a repository scan.`
              );
            }}
            className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Check scan host capability
          </button>
        </div>
        {scanOutput && (
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm whitespace-pre-wrap">
            {scanOutput}
          </pre>
        )}
      </section>

      <FoldRegion id="evidence-coverage" title="Coverage" subtitle="What Scan checks and what remains for human review.">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Pinned WS2 r8 package: <code className="font-mono">@aihq/scan {store.host.installedVersions.scan}</code> (scan release status: <code className="font-mono">{store.host.scanReleaseStatus}</code>). In this packet, 1 of {staticData.items.length} Catalog items (<code className="font-mono">superpowers.skill.brainstorming</code>) has a supplied, signature-verified Scan summary with partial coverage (<code className="font-mono">scripts/frame-template.html</code> not analysed) and unchecked applicability (source bytes and modes were not checked).
        </p>
      </FoldRegion>
    </div>
  );
};
