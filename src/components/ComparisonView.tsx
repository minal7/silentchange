import { Fragment, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileJson,
  FileText,
  GitBranch,
  History,
  Search,
  ShieldCheck,
  Upload,
  Code2,
  Check,
  AlertTriangle,
  Fingerprint,
  SlidersHorizontal,
  ListFilter,
  X,
  Loader2,
  Clipboard,
  Sparkles,
} from 'lucide-react';
import type {
  ComparisonReport,
  ScenarioResult,
  ResultStatus,
  Contract,
  Fixture,
} from '../../core/types';
import { FIXTURES } from '../../core/index.mjs';
import { reportToHtml, reportToMarkdown } from '../../core/export.mjs';
import {
  dateLabel,
  downloadFile,
  humanKey,
  readableValue,
  simpleInput,
} from '../lib';
import { CategoryIcon, EmptyState, Modal, Status } from './UI';
import { findingToMarkdown, findingToRepairPrompt, ownValue } from '../finding.mjs';

type Filter = 'all' | ResultStatus;
const priority: Record<ResultStatus, number> = {
  error: 0,
  regression: 1,
  'baseline-drift': 2,
  fixed: 3,
  pass: 4,
};

function EvidenceValue({ field, value, currency }: { field: string; value: unknown; currency?: string }) {
  const text = readableValue(field, value, currency);
  if (typeof value === 'number' && Number.isSafeInteger(value) && /(?:cents|minorunits)$/i.test(field)) {
    // A currency code may wrap before its amount; digits must remain together.
    // Very large amounts scroll inside their own value rather than losing precision.
    return <span className="money-value">{text.split(/\s+/u).map((part, index) => <Fragment key={index}>{index > 0 && ' '}<span className="money-value-part">{part}</span></Fragment>)}</span>;
  }
  return <>{text}</>;
}

function ResultValue({ result, side, currency }: { result: ScenarioResult; side: 'expected' | 'baseline' | 'candidate'; currency?: string }) {
  const mismatches = result.evidence.candidateMismatches.length
    ? result.evidence.candidateMismatches
    : result.evidence.baselineMismatches;
  const field = mismatches[0]?.field ?? result.displayKey;
  return <EvidenceValue field={field} value={ownValue(result[side], field)} currency={currency} />;
}

export function ComparisonView({
  report,
  reports,
  onSelect,
  onImport,
  onGuide,
  onNew,
  onNotify,
  showIntro,
  onDismissIntro,
}: {
  report: ComparisonReport;
  reports: ComparisonReport[];
  onSelect: (id: string) => void;
  onImport: () => void;
  onGuide: () => void;
  onNew: () => void;
  onNotify: (msg: string) => void;
  showIntro: boolean;
  onDismissIntro: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<ScenarioResult | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const filtered = useMemo(
    () =>
      [...report.results]
        .sort((a, b) => priority[a.status] - priority[b.status])
        .filter(
          (r) =>
            (filter === 'all' || r.status === filter) &&
            `${r.name} ${r.category} ${r.description}`
              .toLowerCase()
              .includes(query.toLowerCase())
        ),
    [report, filter, query]
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 6));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(currentPage * 6, currentPage * 6 + 6);
  const summary = report.summary;
  const imported =
    Boolean(report.provenance.importedAt) ||
    report.provenance.kind !== 'controlled-fixture';
  const experiment = !imported && report.fixtureId === null;
  const provenanceLabel = report.provenance.kind === 'json-snapshot'
    ? 'Imported JSON snapshots'
    : imported
    ? 'Imported evidence'
    : experiment
      ? 'Policy experiment'
      : 'Controlled example';
  const needsReview =
    summary.regressions + summary.baselineDrift + summary.errors;
  function changeFilter(value: Filter) {
    setFilter(value);
    setPage(0);
  }
  async function exportReport(format: 'json' | 'markdown' | 'html') {
    setExporting(true);
    try {
      const name = `silentchange-${report.id}`;
      if (format === 'json')
        downloadFile(`${name}.json`, JSON.stringify(report, null, 2));
      if (format === 'markdown')
        downloadFile(
          `${name}.md`,
          await reportToMarkdown(report),
          'text/markdown'
        );
      if (format === 'html')
        downloadFile(`${name}.html`, await reportToHtml(report), 'text/html');
      setExportOpen(false);
      onNotify(
        `Complete ${format === 'html' ? 'HTML' : format === 'json' ? 'JSON' : 'Markdown'} report downloaded.`
      );
    } catch (error) {
      onNotify(
        error instanceof Error
          ? error.message
          : 'The report could not be exported.'
      );
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <section className="page-heading">
        <div>
          <h1>Changes, without surprises.</h1>
          <p>Compare what your code does with what your business promises.</p>
        </div>
        <button className="button primary" onClick={onNew}>
          <span className="plus">+</span>New comparison
        </button>
      </section>
      {showIntro && (
        <section className="onboarding-note" aria-label="Getting started">
          <span className="onboarding-icon">
            <BookOpen size={20} />
          </span>
          <div>
            <h2>Start with one finding.</h2>
            <p>
              This example includes deliberate policy changes. See the input,
              the promise, and what changed.
            </p>
          </div>
          <button
            className="button secondary"
            onClick={() => {
              const first = report.results.find(
                (result) => result.status === 'regression'
              );
              if (first) setDetail(first);
              else onGuide();
              onDismissIntro();
            }}
          >
            Explore the evidence
          </button>
          <button
            className="icon-button"
            aria-label="Dismiss getting started"
            onClick={onDismissIntro}
          >
            <X size={17} />
          </button>
        </section>
      )}
      <section className="report-panel" aria-label="Comparison report">
        <div className="report-heading">
          <div>
            <div className="report-title-line">
              <h2>{report.title}</h2>
              <span className="provenance-badge">{provenanceLabel}</span>
            </div>
            <p>
              {report.provenance.kind === 'json-snapshot'
                ? 'Supplied JSON observations. Store code was not executed; the capture process is not authenticated.'
                : imported
                ? 'User-supplied evidence, imported for review. Execution is not authenticated.'
                : report.fixtureId === 'safe-refactor'
                  ? 'A layout refresh with no policy changes, checked against your contract.'
                  : report.fixtureId === 'checkout-redesign'
                    ? 'A visual refresh with three seeded behavior changes.'
                    : report.provenance.description}
            </p>
          </div>
          <div className="report-tools">
            <button
              className="icon-button history-button"
              title="Comparison history"
              aria-label="Comparison history"
              onClick={() => setHistoryOpen(true)}
            >
              <History size={18} />
            </button>
            <button
              className="button secondary"
              aria-label="Export report"
              onClick={() => setExportOpen(true)}
            >
              <Download size={16} />
              Export report
            </button>
          </div>
        </div>
        <div className="revision-line">
          <span>
            <GitBranch size={16} />
            {report.baseline.label}
          </span>
          <ArrowRight size={17} className="revision-arrow" />
          <span>
            <GitBranch size={16} />
            {report.candidate.label}
          </span>
          <span className="contract-version" title={report.contractHash}>
            <ShieldCheck size={14} />
            Contract v{report.contract.version}
          </span>
        </div>
        <div className="summary-strip">
          <div>
            <strong>{summary.total}</strong>
            <span>Checks</span>
          </div>
          <div className={needsReview ? 'tone-danger' : 'tone-success'}>
            <strong>{summary.regressions}</strong>
            <span>Regressions</span>
          </div>
          <div className="tone-success">
            <strong>{summary.passed}</strong>
            <span>Preserved</span>
          </div>
          <div>
            <strong>{report.contract.rules.length}</strong>
            <span>Business rules</span>
          </div>
        </div>
        {(summary.baselineDrift > 0 ||
          summary.errors > 0 ||
          summary.fixed > 0) && (
          <div className="run-notice">
            <AlertTriangle size={17} />
            <span>
              {summary.baselineDrift > 0 &&
                `${summary.baselineDrift} ${summary.baselineDrift === 1 ? 'check already fails' : 'checks already fail'} in the original version. `}
              {summary.errors > 0 &&
                `${summary.errors} ${summary.errors === 1 ? 'check' : 'checks'} could not complete. `}
              {summary.fixed > 0 &&
                `${summary.fixed} existing ${summary.fixed === 1 ? 'failure is' : 'failures are'} fixed by the update. `}
              Open a finding for the full evidence.
            </span>
          </div>
        )}
        <div className="table-toolbar">
          <div
            className="filter-tabs"
            role="group"
            aria-label="Filter comparison checks"
          >
            <button
              className={filter === 'all' ? 'selected' : ''}
              aria-pressed={filter === 'all'}
              onClick={() => changeFilter('all')}
            >
              All checks<span>{summary.total}</span>
            </button>
            <button
              className={filter === 'regression' ? 'selected' : ''}
              aria-pressed={filter === 'regression'}
              onClick={() => changeFilter('regression')}
            >
              Regressions<span>{summary.regressions}</span>
            </button>
            <button
              className={filter === 'pass' ? 'selected' : ''}
              aria-pressed={filter === 'pass'}
              onClick={() => changeFilter('pass')}
            >
              Preserved<span>{summary.passed}</span>
            </button>
            {summary.baselineDrift > 0 && (
              <button
                className={filter === 'baseline-drift' ? 'selected' : ''}
                aria-pressed={filter === 'baseline-drift'}
                onClick={() => changeFilter('baseline-drift')}
              >
                Baseline drift<span>{summary.baselineDrift}</span>
              </button>
            )}
            {summary.errors > 0 && (
              <button
                className={filter === 'error' ? 'selected' : ''}
                aria-pressed={filter === 'error'}
                onClick={() => changeFilter('error')}
              >
                Errors<span>{summary.errors}</span>
              </button>
            )}
            {summary.fixed > 0 && (
              <button
                className={filter === 'fixed' ? 'selected' : ''}
                aria-pressed={filter === 'fixed'}
                onClick={() => changeFilter('fixed')}
              >
                Fixed<span>{summary.fixed}</span>
              </button>
            )}
          </div>
          <label className="search-control">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search checks"
              placeholder="Search checks…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <kbd>/</kbd>
          </label>
        </div>
        <div className="checks-table-wrap">
          <table className="checks-table">
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col">Expected</th>
                <th scope="col">Before</th>
                <th scope="col">After</th>
                <th scope="col">Result</th>
                <th scope="col">
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((result) => (
                <tr
                  key={result.id}
                  className={
                    result.status === 'regression' ? 'regression-row' : ''
                  }
                >
                  <td>
                    <button
                      className="check-name"
                      onClick={() => setDetail(result)}
                    >
                      <span className="category-icon">
                        <CategoryIcon category={result.category} />
                      </span>
                      <span>
                        <strong>{result.name}</strong>
                        <small>{result.category}</small>
                      </span>
                    </button>
                  </td>
                  <td data-label="Expected"><ResultValue result={result} side="expected" currency={report.contract.currency} /></td>
                  <td data-label="Before"><ResultValue result={result} side="baseline" currency={report.contract.currency} /></td>
                  <td
                    data-label="After"
                    className={
                      result.status === 'regression' ? 'changed-value' : ''
                    }
                  >
                    <ResultValue result={result} side="candidate" currency={report.contract.currency} />
                  </td>
                  <td className="status-cell">
                    <Status status={result.status} />
                  </td>
                  <td className="inspect-cell">
                    <button
                      className="icon-button"
                      onClick={() => setDetail(result)}
                      aria-label={`Inspect ${result.name}`}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <EmptyState
              icon={<ListFilter size={23} />}
              title="No matching checks"
            >
              <p>Try another search or return to all checks.</p>
              <button
                className="button secondary"
                onClick={() => {
                  setQuery('');
                  changeFilter('all');
                }}
              >
                Show all checks
              </button>
            </EmptyState>
          )}
        </div>
        <div className="table-footer">
          <p>
            Every finding includes the input, expected result, and actual
            outputs.
          </p>
          <div className="pagination">
            <span>
              {filtered.length ? currentPage * 6 + 1 : 0}–
              {Math.min((currentPage + 1) * 6, filtered.length)} of{' '}
              {filtered.length}
            </span>
            <button
              className="icon-button"
              disabled={currentPage === 0}
              aria-label="Previous checks"
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              className="icon-button"
              disabled={currentPage + 1 >= pageCount}
              aria-label="Next checks"
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div className="import-callout">
          <BookOpen size={23} strokeWidth={1.5} />
          <div>
            <h3>Bring your own comparison</h3>
            <p>Run the local CLI, then import your evidence.</p>
          </div>
          <button className="button secondary" onClick={onImport}>
            <Upload size={16} />
            Import report
          </button>
        </div>
      </section>
      <div className="report-footnote">
        <span>
          <Clock3 size={13} />
          Checked {dateLabel(report.createdAt)}
        </span>
        <button onClick={onGuide}>How SilentChange verifies behavior</button>
      </div>
      {detail && (
        <EvidenceModal
          report={report}
          result={detail}
          onClose={() => setDetail(null)}
        />
      )}
      {exportOpen && (
        <Modal
          title="Take the evidence with you."
          subtitle="Every export includes all checks and the contract used for this run."
          onClose={() => {
            if (!exporting) setExportOpen(false);
          }}
          closeDisabled={exporting}
        >
          <div className="export-options" aria-busy={exporting}>
            <button
              disabled={exporting}
              onClick={() => {
                void exportReport('html');
              }}
            >
              <Code2 size={22} />
              <span>
                <strong>Standalone HTML</strong>
                <small>
                  A complete, readable report. Opens in any browser.
                </small>
              </span>
              <Download size={17} />
            </button>
            <button
              disabled={exporting}
              onClick={() => {
                void exportReport('markdown');
              }}
            >
              <FileText size={22} />
              <span>
                <strong>Markdown summary</strong>
                <small>Ready for a pull request, issue, or review.</small>
              </span>
              <Download size={17} />
            </button>
            <button
              disabled={exporting}
              onClick={() => {
                void exportReport('json');
              }}
            >
              <FileJson size={22} />
              <span>
                <strong>JSON evidence</strong>
                <small>
                  Full inputs and outputs. Import it into SilentChange later.
                </small>
              </span>
              <Download size={17} />
            </button>
          </div>
          <p className="modal-note">
            Review report contents before sharing. Exports may include your
            code’s inputs, outputs, and local paths.
          </p>
        </Modal>
      )}
      {historyOpen && (
        <Modal
          title="Your comparisons"
          subtitle="The latest 30 reports are kept in this browser."
          onClose={() => setHistoryOpen(false)}
        >
          <div className="history-list">
            {reports.map((item) => (
              <button
                key={item.id}
                className={item.id === report.id ? 'active' : ''}
                onClick={() => {
                  onSelect(item.id);
                  setHistoryOpen(false);
                  setFilter('all');
                  setQuery('');
                  setPage(0);
                }}
              >
                <span
                  className={`history-symbol ${item.summary.regressions || item.summary.errors || item.summary.baselineDrift ? 'danger' : 'success'}`}
                >
                  {item.summary.regressions ||
                  item.summary.errors ||
                  item.summary.baselineDrift ? (
                    <AlertTriangle size={18} />
                  ) : (
                    <Check size={18} />
                  )}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {dateLabel(item.createdAt)} · Contract v
                    {item.contract.version}
                  </small>
                </span>
                <span className="history-count">
                  {item.summary.regressions +
                    item.summary.baselineDrift +
                    item.summary.errors >
                  0
                    ? `${item.summary.regressions + item.summary.baselineDrift + item.summary.errors} to review`
                    : `${item.summary.total} checks clear`}
                </span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

function EvidenceModal({
  report,
  result,
  onClose,
}: {
  report: ComparisonReport;
  result: ScenarioResult;
  onClose: () => void;
}) {
  const [copying, setCopying] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [copyFallback, setCopyFallback] = useState<{ label: string; text: string } | null>(null);
  const fallback = useRef<HTMLTextAreaElement>(null);
  const repairLabel = result.status === 'pass' || result.status === 'fixed'
    ? 'Copy review prompt'
    : result.status === 'error' ? 'Copy diagnostic prompt' : 'Copy repair prompt';
  async function copyFinding(kind: 'finding' | 'repair') {
    setCopying(true);
    setCopyStatus('');
    setCopyFallback(null);
    let text: string;
    try {
      text = kind === 'finding'
        ? await findingToMarkdown(report, result.id)
        : await findingToRepairPrompt(report, result.id);
    } catch (error) {
      setCopyStatus(error instanceof Error ? error.message : 'This evidence could not be prepared. Download the finding as JSON.');
      setCopying(false);
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setCopyStatus(kind === 'finding'
        ? 'Finding copied. Review the evidence before posting it.'
        : 'Prompt copied. Review it, then paste it into your coding agent.');
    } catch {
      setCopyFallback({ label: kind === 'finding' ? 'Finding Markdown' : 'Agent prompt', text });
      setCopyStatus('Clipboard access is unavailable. Select and copy the text below, or download the finding as JSON.');
    } finally {
      setCopying(false);
    }
  }
  const keys = [
    ...new Set([
      ...Object.keys(result.expected),
      ...Object.keys(result.baseline ?? {}),
      ...Object.keys(result.candidate ?? {}),
    ]),
  ];
  const rule = report.contract.rules.find((item) => item.id === result.ruleId)!;
  return (
    <Modal
      title={result.name}
      subtitle={result.description}
      onClose={onClose}
      wide
    >
      <div className="evidence-body">
        <div className="evidence-status">
          <Status status={result.status} />
          <span className="severity">{result.severity} impact</span>
          <span className="provenance-badge">
            {report.provenance.kind === 'json-snapshot'
              ? 'JSON snapshot evidence'
              : report.provenance.importedAt ||
            report.provenance.kind !== 'controlled-fixture'
              ? 'Imported evidence'
              : report.fixtureId
                ? 'Seeded fixture'
                : 'Policy experiment'}
          </span>
        </div>
        <section className="evidence-contract">
          <span className="section-label">The business promise</span>
          <h3>{rule.title}</h3>
          <p>{rule.description}</p>
          <small>
            <ShieldCheck size={13} />
            Frozen with contract v{report.contract.version}
          </small>
        </section>
        <section>
          <span className="section-label">Test input</span>
          <div className="input-facts">
            {Object.entries(result.input).map(([key, value]) => (
              <div key={key} className={value !== null && typeof value === 'object' ? 'input-fact-json' : undefined}>
                <span>{humanKey(key)}</span>
                {value !== null && typeof value === 'object'
                  ? <pre className="input-json" tabIndex={0} aria-label={`${humanKey(key)} JSON`}><code>{JSON.stringify(value, null, 2)}</code></pre>
                  : <strong><EvidenceValue field={key} value={value} currency={report.contract.currency} /></strong>}
              </div>
            ))}
          </div>
        </section>
        <section>
          <div className="section-title">
            <span className="section-label">Actual outputs</span>
            <span className="secondary-text">
              Only specified fields are asserted
            </span>
          </div>
          <div className="evidence-table-wrap">
            <table className="evidence-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Expected</th>
                  <th>Before</th>
                  <th>After</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr
                    key={key}
                    className={
                      result.evidence.candidateMismatches.some(
                        (m) => m.field === key
                      )
                        ? 'mismatch'
                        : ''
                    }
                  >
                    <td>{humanKey(key)}</td>
                    <td>
                      {Object.hasOwn(result.expected, key) ? (
                        <EvidenceValue field={key} value={ownValue(result.expected, key)} currency={report.contract.currency} />
                      ) : (
                        <span className="unasserted">Not asserted</span>
                      )}
                    </td>
                    <td><EvidenceValue field={key} value={ownValue(result.baseline, key)} currency={report.contract.currency} /></td>
                    <td><EvidenceValue field={key} value={ownValue(result.candidate, key)} currency={report.contract.currency} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {result.errors && (
          <div className="error-box">
            {result.errors.baseline && (
              <p>Original: {result.errors.baseline}</p>
            )}
            {result.errors.candidate && (
              <p>Updated: {result.errors.candidate}</p>
            )}
          </div>
        )}
        {result.evidence.policyChanges.length > 0 && (
          <section>
            <span className="section-label">Related policy changes</span>
            <p className="evidence-caption">
              Policy configuration changes related to this rule. Open the source
              or adapter to review the full implementation.
            </p>
            <div className="code-diff">
              {result.evidence.policyChanges.map((change) => (
                <div key={change.field}>
                  <div className="diff-file">
                    <Code2 size={13} />
                    {change.sourcePath}
                  </div>
                  <code className="removed">− {change.beforeCode}</code>
                  <code className="added">+ {change.afterCode}</code>
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="evidence-hash">
          <Fingerprint size={16} />
          <span>
            Contract SHA-256 <code>{report.contractHash}</code>
          </span>
        </div>
        <p className="modal-note">
          A passing result covers the declared scenarios. It does not prove
          every behavior in the application. Review inputs, outputs, and paths
          before sharing copied evidence or an agent prompt.
        </p>
        {copyFallback && (
          <section className="finding-copy-panel" aria-label="Manual copy">
            <label htmlFor="finding-copy-text">{copyFallback.label}</label>
            <textarea
              ref={fallback}
              id="finding-copy-text"
              readOnly
              autoFocus
              spellCheck={false}
              rows={8}
              value={copyFallback.text}
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              className="button secondary"
              onClick={() => { fallback.current?.focus(); fallback.current?.select(); }}
            >
              Select text
            </button>
          </section>
        )}
      </div>
      <div className="modal-actions finding-actions">
        <div className="finding-action-group" aria-busy={copying}>
          <button className="button secondary" disabled={copying} onClick={() => { void copyFinding('finding'); }}>
            <Clipboard size={15} /> Copy finding
          </button>
          <button className="button secondary" disabled={copying} onClick={() => { void copyFinding('repair'); }}>
            <Sparkles size={15} /> {repairLabel}
          </button>
        </div>
        <button
          className="button secondary"
          onClick={() => {
            downloadFile(
              `silentchange-${report.id}-check-${result.id}.json`,
              JSON.stringify(
                {
                  reportId: report.id,
                  contractHash: report.contractHash,
                  result,
                },
                null,
                2
              )
            );
          }}
        >
          Download this finding
        </button>
        <button className="button primary" onClick={onClose}>
          Done
        </button>
        {copyStatus && <p className="finding-copy-status" role="status">{copyStatus}</p>}
      </div>
    </Modal>
  );
}

export function NewComparisonModal({
  contract,
  onClose,
  onRun,
  onImport,
  running,
}: {
  contract: Contract;
  onClose: () => void;
  onRun: (fixtureId: string) => Promise<void>;
  onImport: () => void;
  running: boolean;
}) {
  const [fixtureId, setFixtureId] = useState('checkout-redesign');
  const [runError, setRunError] = useState<string | null>(null);
  const selected = (FIXTURES as readonly Fixture[]).find(
    (f) => f.id === fixtureId
  )!;
  async function run() {
    if (running) return;
    setRunError(null);
    try {
      await onRun(fixtureId);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'The comparison could not finish. Try again.');
    }
  }
  return (
    <Modal
      title="Start with a change."
      subtitle="Choose a controlled example and run your current business contract."
      onClose={() => {
        if (!running) onClose();
      }}
      closeDisabled={running}
    >
      <div className="new-comparison-body">
        <div
          className="fixture-choices"
          role="radiogroup"
          aria-label="Choose a comparison"
        >
          {(FIXTURES as readonly Fixture[]).map((fixture) => (
            <label
              key={fixture.id}
              className={`fixture-choice ${fixtureId === fixture.id ? 'selected' : ''}`}
            >
              <input
                type="radio"
                name="fixture"
                checked={fixtureId === fixture.id}
                onChange={() => { setFixtureId(fixture.id); setRunError(null); }}
                disabled={running}
              />
              <span className={`fixture-symbol ${fixture.accent}`}>
                {fixture.accent === 'success' ? (
                  <ShieldCheck size={20} />
                ) : fixture.accent === 'warning' ? (
                  <SlidersHorizontal size={20} />
                ) : (
                  <GitBranch size={20} />
                )}
              </span>
              <span>
                <strong>{fixture.name}</strong>
                <small>{fixture.description}</small>
              </span>
              <span className="radio-visual" />
            </label>
          ))}
        </div>
        <div className="task-brief">
          <span className="section-label">The requested change</span>
          <p>“{selected.request}”</p>
        </div>
        <div className="contract-summary">
          <ShieldCheck size={18} />
          <span>
            <strong>{contract.name}</strong>
            <small>
              Version {contract.version} · {contract.rules.length} rules ·{' '}
              {contract.scenarios.length} checks
            </small>
          </span>
        </div>
        <p className="modal-note">
          Examples contain deliberate policy changes. No AI provider is called.
          Checks execute locally against the original and updated behavior.
        </p>
        {runError && <p className="workspace-form-error" role="alert">{runError}</p>}
      </div>
      <div className="modal-actions">
        <button className="button ghost" disabled={running} onClick={onImport}>
          <Upload size={16} />
          Import your own report
        </button>
        <button
          className="button primary"
          disabled={running}
          onClick={() => void run()}
        >
          {running ? (
            <>
              <span className="spinner" />
              Running checks…
            </>
          ) : (
            <>
              <GitBranch size={16} />
              Run comparison
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
