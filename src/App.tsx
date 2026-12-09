import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Info,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  AlertTriangle,
  Download,
  FileJson,
  FlaskConical,
  FolderOpen,
  Loader2,
  Menu,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_CONTRACT,
  runComparison,
  verifyReport,
} from '../core/index.mjs';
import type { ComparisonReport, Contract, Policy } from '../core/types';
import {
  readWorkspace,
  saveWorkspace,
  preserveRecovery,
  readRecovery,
  downloadFile,
} from './lib';
import { Logo, Modal } from './components/UI';
import {
  ComparisonView,
  NewComparisonModal,
} from './components/ComparisonView';
import ContractsView from './components/ContractsView';
import PlaygroundView from './components/PlaygroundView';
import GuideView from './components/GuideView';

type Page = 'comparisons' | 'contracts' | 'playground' | 'guide';
const navigation = [
  { id: 'comparisons', label: 'Comparisons', icon: ArrowLeftRight },
  { id: 'contracts', label: 'Contracts', icon: ShieldCheck },
  { id: 'playground', label: 'Playground', icon: FlaskConical },
  { id: 'guide', label: 'Get started', icon: BookOpen },
] as const;
function initialPage(): Page {
  const page = location.hash.slice(1);
  return navigation.some((item) => item.id === page)
    ? (page as Page)
    : 'comparisons';
}

export default function App() {
  const [page, setPage] = useState<Page>(initialPage);
  const [reports, setReports] = useState<ComparisonReport[]>([]);
  const [activeId, setActiveId] = useState('');
  const [contract, setContract] = useState<Contract>(DEFAULT_CONTRACT);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<{
    message: string;
    raw: string;
  } | null>(null);
  const [recoveryCopy, setRecoveryCopy] = useState<string | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenuButton = useRef<HTMLButtonElement>(null);
  const activeReport =
    reports.find((report) => report.id === activeId) ?? reports[0];

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const saved = readWorkspace();
        const validations = await Promise.all(
          saved.reports.map((report) => verifyReport(report))
        );
        const valid = saved.reports.filter((_, i) => validations[i].valid);
        const initial = valid.length
          ? valid
          : [
              await runComparison({
                fixtureId: 'checkout-redesign',
                contract: saved.contract ?? DEFAULT_CONTRACT,
              }),
            ];
        if (cancelled) return;
        setReports(initial);
        setActiveId(
          valid.some((report) => report.id === saved.activeId)
            ? saved.activeId
            : initial[0].id
        );
        setContract(saved.contract ?? DEFAULT_CONTRACT);
        setOnboardingDismissed(saved.onboardingDismissed);
        setRecoveryCopy(readRecovery());
        const recoveryMessage =
          saved.error ??
          (valid.length !== saved.reports.length
            ? 'Some saved evidence failed contract verification. Valid comparisons are still available.'
            : null);
        if (recoveryMessage && saved.raw)
          setRecovery({ message: recoveryMessage, raw: saved.raw });
        if (saved.unavailable)
          setNotice(
            'Browser storage is unavailable. Export reports to keep your work.'
          );
        setReady(true);
      } catch (error) {
        if (!cancelled)
          setLoadError(
            error instanceof Error
              ? error.message
              : 'The workspace could not be opened.'
          );
      }
    }
    void initialize();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (ready && !recovery)
      setSaveError(
        !saveWorkspace(reports, contract, { activeId, onboardingDismissed })
      );
  }, [reports, contract, ready, recovery, activeId, onboardingDismissed]);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    function changed() {
      setPage(initialPage());
      setMobileOpen(false);
    }
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) &&
        !target.isContentEditable &&
        !document.querySelector('dialog[open]')
      ) {
        const search = document.querySelector<HTMLInputElement>(
          'input[aria-label="Search checks"]'
        );
        if (search) {
          event.preventDefault();
          search.focus();
        }
      }
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setWorkspaceOpen(false);
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const panel = sidebar.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeMenuButton.current?.focus();
    function trapFocus(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !panel) return;
      const elements = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]'
        )
      ).filter((element) => element.getClientRects().length > 0);
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !panel.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !panel.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    function resized() {
      if (window.innerWidth > 760) setMobileOpen(false);
    }
    document.addEventListener('keydown', trapFocus);
    window.addEventListener('resize', resized);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      window.removeEventListener('resize', resized);
      document.body.style.overflow = previousOverflow;
      menuButton.current?.focus();
    };
  }, [mobileOpen]);

  function navigate(next: Page) {
    setPage(next);
    setMobileOpen(false);
    setWorkspaceOpen(false);
    location.hash = next;
    window.scrollTo({ top: 0 });
  }
  function addReport(report: ComparisonReport) {
    setReports((previous) =>
      [report, ...previous.filter((item) => item.id !== report.id)].slice(0, 30)
    );
    setActiveId(report.id);
  }
  async function compare(fixtureId: string, candidatePolicy?: Policy) {
    setRunning(true);
    try {
      const report = await runComparison({
        fixtureId,
        contract,
        ...(candidatePolicy ? { candidatePolicy } : {}),
      });
      addReport(report);
      setNewOpen(false);
      navigate('comparisons');
      const issues =
        report.summary.regressions +
        report.summary.baselineDrift +
        report.summary.errors;
      setNotice(
        issues
          ? `Comparison complete. ${issues} ${issues === 1 ? 'check needs' : 'checks need'} review.`
          : `All ${report.summary.total} checks match the contract.`
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'The comparison could not complete. Please try again.'
      );
    } finally {
      setRunning(false);
    }
  }
  function beginImport() {
    setNewOpen(false);
    setWorkspaceOpen(false);
    setMobileOpen(false);
    setImportError(null);
    setImportOpen(true);
  }
  async function importReport(file?: File) {
    if (!file) return;
    setImporting(true);
    setImportError(null);
    try {
      if (file.size > 5 * 1024 * 1024)
        throw new Error(
          'This report is larger than 5 MB. Import a smaller JSON report.'
        );
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error(
          'This file is not valid JSON. Export a full JSON report from SilentChange.'
        );
      }
      if (parsed && typeof parsed === 'object') {
        if ('scenarios' in parsed && !('results' in parsed))
          throw new Error(
            'This is a contract. Import a full JSON evidence report from Comparisons → Export report, or from the local CLI.'
          );
        if ('reportId' in parsed && 'result' in parsed)
          throw new Error(
            'This file contains one finding. Export the complete report as JSON to import the comparison.'
          );
        if ('reports' in parsed && 'version' in parsed)
          throw new Error(
            'This is workspace recovery data. Import an individual JSON evidence report, which includes results and a contract fingerprint.'
          );
      }
      const verification = await verifyReport(parsed);
      if (!verification.valid)
        throw new Error(
          `This report could not be verified: ${verification.errors[0] ?? 'invalid evidence'}`
        );
      const report = parsed as ComparisonReport;
      const imported: ComparisonReport = {
        ...report,
        provenance: {
          ...report.provenance,
          importedAt: new Date().toISOString(),
        },
      };
      addReport(imported);
      navigate('comparisons');
      setImportOpen(false);
      setOnboardingDismissed(true);
      setNotice(
        'Report imported. Structure, outcomes, and contract fingerprint verified.'
      );
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : 'This report could not be imported.'
      );
    } finally {
      setImporting(false);
      if (upload.current) upload.current.value = '';
    }
  }
  function replaceWorkspace() {
    if (!recovery) return;
    const copied = preserveRecovery(recovery.raw);
    if (copied) setRecoveryCopy(recovery.raw);
    if (!saveWorkspace(reports, contract, { activeId, onboardingDismissed })) {
      setSaveError(true);
      setNotice(
        'The recovered workspace could not be saved. Your original data is still preserved. Export reports to keep them.'
      );
      setReplaceOpen(false);
      return;
    }
    setRecovery(null);
    setReplaceOpen(false);
    setSaveError(false);
    setNotice(
      copied
        ? 'Recovered workspace saved. A recovery copy is available in the workspace menu.'
        : 'Recovered workspace saved. Browser storage could not hold an additional recovery copy.'
    );
  }

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Skip to content
      </a>
      {mobileOpen && (
        <button
          className="sidebar-scrim"
          tabIndex={-1}
          aria-label="Close navigation backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        ref={sidebar}
        className={`sidebar ${mobileOpen ? 'is-open' : ''}`}
        role={mobileOpen ? 'dialog' : undefined}
        aria-modal={mobileOpen || undefined}
        aria-label="Main navigation"
      >
        <div className="nav-brand-row">
          <button
            className="brand-button"
            aria-label="SilentChange home"
            onClick={() => navigate('comparisons')}
          >
            <Logo />
          </button>
          <button
            ref={closeMenuButton}
            className="icon-button mobile-sidebar-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="workspace-picker-wrap">
          <button
            className={`workspace-picker ${workspaceOpen ? 'is-open' : ''}`}
            aria-expanded={workspaceOpen}
            onClick={() => setWorkspaceOpen((value) => !value)}
          >
            <span className="workspace-avatar">
              <FolderOpen size={17} />
            </span>
            <span>
              <strong>My workspace</strong>
              <small>Local workspace</small>
            </span>
            <ChevronDown size={15} />
          </button>
          {workspaceOpen && (
            <div className="workspace-popover">
              <p>My workspace</p>
              <button onClick={() => navigate('contracts')}>
                <ShieldCheck size={16} />
                View active contract
              </button>
              <button onClick={beginImport}>
                <Upload size={16} />
                Import a comparison
              </button>
              {recoveryCopy && (
                <button
                  onClick={() =>
                    downloadFile(
                      'silentchange-workspace-recovery.json',
                      recoveryCopy
                    )
                  }
                >
                  <Download size={16} />
                  Download recovery copy
                </button>
              )}
              <span>Reports are stored on this device.</span>
            </div>
          )}
        </div>
        <span className="nav-section-label">Workspace</span>
        <nav>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              {item.id === 'contracts' && (
                <span className="nav-count">{contract.rules.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon">
              <ShieldCheck size={17} />
            </span>
            <p>
              Confidence in every change.
              <span>One business rule at a time.</span>
            </p>
          </div>
          <button className="sidebar-help" onClick={() => navigate('guide')}>
            <CircleHelp size={16} />
            Getting started
            <ChevronRight size={14} />
          </button>
          <div
            className={`save-status ${saveError || recovery ? 'has-error' : ''}`}
          >
            <span />
            {recovery
              ? 'Recovery needed · saving paused'
              : saveError
                ? 'Not saved · export your work'
                : ready
                  ? 'Saved in this browser'
                  : 'Opening workspace'}
            <span className="version-label">v0.2</span>
          </div>
        </div>
      </aside>
      <div className="app-content" inert={mobileOpen}>
        <header className="topbar">
          <button
            ref={menuButton}
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumbs">
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>
              {navigation.find((item) => item.id === page)?.label}
            </strong>
          </div>
          <button
            className="documentation-link"
            onClick={() => navigate('guide')}
          >
            <BookOpen size={15} />
            Documentation
          </button>
        </header>
        <main
          id="main-content"
          className={`main-content page-${page}`}
          tabIndex={-1}
        >
          {recovery && (
            <section
              className="workspace-recovery"
              aria-label="Workspace recovery"
            >
              <AlertTriangle size={20} />
              <div>
                <h2>Your original saved data is preserved.</h2>
                <p>
                  {recovery.message} Automatic saving is paused until you choose
                  how to continue.
                </p>
                <div>
                  <button
                    className="button secondary"
                    onClick={() =>
                      downloadFile(
                        'silentchange-original-workspace.json',
                        recovery.raw
                      )
                    }
                  >
                    <Download size={15} />
                    Download original data
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setReplaceOpen(true)}
                  >
                    Use recovered workspace
                  </button>
                </div>
              </div>
            </section>
          )}
          {saveError && !recovery && (
            <div className="storage-warning" role="status">
              <Info size={17} />
              <span>
                This browser cannot save your workspace. Export important
                reports before closing the tab.
              </span>
            </div>
          )}
          {loadError ? (
            <div className="startup-state">
              <ShieldCheck size={32} />
              <h1>We couldn’t open your workspace.</h1>
              <p>{loadError}</p>
              <button
                className="button primary"
                onClick={() => location.reload()}
              >
                Try again
              </button>
            </div>
          ) : !ready ? (
            <div className="startup-state">
              <Loader2 className="spinning" size={28} />
              <h2>Checking the business promises.</h2>
              <p>Running the first comparison in your browser…</p>
            </div>
          ) : (
            <>
              {page === 'comparisons' && activeReport && (
                <ComparisonView
                  key={activeReport.id}
                  report={activeReport}
                  reports={reports}
                  onSelect={setActiveId}
                  onNew={() => setNewOpen(true)}
                  onImport={beginImport}
                  onGuide={() => navigate('guide')}
                  onNotify={setNotice}
                  showIntro={
                    !onboardingDismissed &&
                    activeReport.fixtureId === 'checkout-redesign' &&
                    !activeReport.provenance.importedAt
                  }
                  onDismissIntro={() => setOnboardingDismissed(true)}
                />
              )}
              {page === 'contracts' && (
                <ContractsView
                  contract={contract}
                  onSave={(next) => {
                    setContract(next);
                    setNotice(
                      `Contract v${next.version} is ready for future comparisons. Saved reports keep their original contract.`
                    );
                  }}
                  onNotify={setNotice}
                />
              )}
              {page === 'playground' && (
                <PlaygroundView
                  contract={contract}
                  onCompare={(policy) => compare('safe-refactor', policy)}
                  onNotify={setNotice}
                />
              )}
              {page === 'guide' && (
                <GuideView
                  onImport={beginImport}
                  onNew={() => setNewOpen(true)}
                  onNotify={setNotice}
                />
              )}
            </>
          )}
        </main>
      </div>
      <input
        ref={upload}
        className="sr-only"
        type="file"
        accept="application/json,.json"
        tabIndex={-1}
        aria-label="Import JSON evidence report"
        onChange={(event) => {
          void importReport(event.target.files?.[0]);
        }}
      />
      {newOpen && (
        <NewComparisonModal
          contract={contract}
          running={running}
          onClose={() => {
            if (!running) setNewOpen(false);
          }}
          onRun={(id) => {
            void compare(id);
          }}
          onImport={beginImport}
        />
      )}
      {importOpen && (
        <Modal
          title="Bring the evidence."
          subtitle="Import a complete JSON comparison report from SilentChange or the local CLI."
          onClose={() => {
            if (!importing) setImportOpen(false);
          }}
          closeDisabled={importing}
        >
          <div className="import-modal-body">
            <div className={`import-drop-area ${importing ? 'is-busy' : ''}`}>
              <span>
                {importing ? (
                  <Loader2 size={30} className="spinning" />
                ) : (
                  <FileJson size={30} />
                )}
              </span>
              <h3>
                {importing
                  ? 'Verifying your evidence…'
                  : 'A full report, ready to review.'}
              </h3>
              <p>JSON · up to 5 MB · processed in this browser</p>
              <button
                className="button primary"
                disabled={importing}
                onClick={() => upload.current?.click()}
              >
                <Upload size={16} />
                {importing ? 'Checking report…' : 'Choose JSON report'}
              </button>
            </div>
            {importError && (
              <div className="import-error" role="alert">
                <AlertTriangle size={18} />
                <p>{importError}</p>
              </div>
            )}
            <p className="modal-note">
              We verify the contract fingerprint, individual outcomes, and
              totals. Uploaded evidence is labeled as imported; validation does
              not authenticate its execution.
            </p>
          </div>
        </Modal>
      )}
      {replaceOpen && recovery && (
        <Modal
          title="Use the recovered workspace?"
          subtitle="This replaces the saved workspace in this browser with the valid records and settings currently shown."
          onClose={() => setReplaceOpen(false)}
        >
          <div className="recovery-modal-body">
            <p>
              Download your original data first if you want to inspect or
              recover anything that could not be read. We will also keep a
              browser recovery copy when storage permits.
            </p>
            <button
              className="button secondary"
              onClick={() =>
                downloadFile(
                  'silentchange-original-workspace.json',
                  recovery.raw
                )
              }
            >
              <Download size={15} />
              Download original data
            </button>
          </div>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setReplaceOpen(false)}
            >
              Keep original data
            </button>
            <button className="button primary" onClick={replaceWorkspace}>
              Replace saved workspace
            </button>
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status" inert={mobileOpen}>
          <span className="toast-marker">
            <Info size={16} />
          </span>
          <p>{notice}</p>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
