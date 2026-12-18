import { useState, type FormEvent } from 'react';
import { useAsyncData } from '../hooks/useAsyncData';
import { api } from '../lib/api';
import { formatTimeAgo } from '../lib/format';
import type { HtmlSelectors, SelectorTestResult, SourceItem } from '../lib/types';
import { Group, StateMessage, Switch } from './Controls';
import { Icon } from './Icon';

interface SourcesTabProps {
  onSourcesChanged: () => void;
}

function SelectorEditor({
  source,
  onSave,
  onTest,
}: {
  source: SourceItem;
  onSave: (selectors: HtmlSelectors) => Promise<void>;
  onTest: (selectors: HtmlSelectors) => Promise<SelectorTestResult>;
}) {
  const [selectors, setSelectors] = useState<HtmlSelectors>(source.selectors ?? { listItem: '', title: '', link: '' });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [preview, setPreview] = useState<SelectorTestResult | null>(null);
  const [testError, setTestError] = useState('');

  const cleanedSelectors = (): HtmlSelectors => ({
    listItem: selectors.listItem.trim(),
    title: selectors.title.trim(),
    link: selectors.link.trim(),
    ...(selectors.company?.trim() ? { company: selectors.company.trim() } : {}),
    ...(selectors.location?.trim() ? { location: selectors.location.trim() } : {}),
    ...(selectors.description?.trim() ? { description: selectors.description.trim() } : {}),
    renderJavascript: Boolean(selectors.renderJavascript),
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(cleanedSelectors());
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestError('');
    setPreview(null);
    try {
      setPreview(await onTest(cleanedSelectors()));
    } catch (caught) {
      setTestError(caught instanceof Error ? caught.message : 'Could not test these selectors.');
    } finally {
      setTesting(false);
    }
  };

  const field = (key: 'listItem' | 'title' | 'link' | 'company' | 'location' | 'description', label: string, required = false) => (
    <label className="selector-field" key={key}>
      <span>{label}{required ? ' *' : ''}</span>
      <input
        value={selectors[key] ?? ''}
        required={required}
        placeholder={key === 'description' ? 'Optional' : '.job-card'}
        onChange={(event) => setSelectors((current) => ({ ...current, [key]: event.target.value }))}
      />
    </label>
  );

  return (
    <details className="selector-editor">
      <summary>{source.selectors ? 'Edit website selectors' : 'Set up website selectors'}</summary>
      <p>Tailwind classes work as CSS selectors. Prefer stable class combinations or attributes over styling-only classes. <strong>Test selectors</strong> checks the page without saving or importing jobs.</p>
      <form onSubmit={submit}>
        {field('listItem', 'Job card selector', true)}
        {field('title', 'Title selector', true)}
        {field('link', 'Job link selector', true)}
        {field('company', 'Company selector')}
        {field('location', 'Location selector')}
        {field('description', 'Description selector')}
        <label className="selector-render">
          <input
            type="checkbox"
            checked={Boolean(selectors.renderJavascript)}
            onChange={(event) => setSelectors((current) => ({ ...current, renderJavascript: event.target.checked }))}
          />
          <span>Run page JavaScript before scraping</span>
        </label>
        <div className="selector-actions">
          <button type="button" className="selector-test" onClick={test} disabled={testing || saving}>{testing ? 'Checking…' : 'Test selectors'}</button>
          <button className="selector-save" disabled={saving || testing}>{saving ? 'Saving…' : 'Save selectors'}</button>
        </div>
      </form>
      {testError && <p className="selector-test-result error" role="alert">{testError}</p>}
      {preview && (
        <div className="selector-test-result" role="status">
          <strong>{preview.count} jobs matched</strong>
          {preview.samples.map((job) => <small key={job.url}>{job.title}</small>)}
        </div>
      )}
    </details>
  );
}

function describeStatus(source: SourceItem): { label: string; className: string } {
  if (source.lastError?.startsWith('Needs setup')) return { label: 'Needs setup', className: 'failing' };
  if (source.status === 'failing') return { label: 'Retrying', className: 'failing' };
  if (source.status === 'pending') return { label: 'First scan pending', className: 'pending' };
  return { label: 'Healthy', className: '' };
}

export function SourcesTab({ onSourcesChanged }: SourcesTabProps) {
  const { data, error, isLoading, reload } = useAsyncData(api.listSources, []);
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [formError, setFormError] = useState('');

  const runAndRefresh = async (action: () => Promise<unknown>) => {
    try {
      await action();
      setFormError('');
      reload();
      onSourcesChanged();
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Something went wrong.');
    }
  };

  const addSource = () =>
    runAndRefresh(async () => {
      await api.addSource(newSourceUrl);
      setNewSourceUrl('');
    });

  return (
    <>
      {data?.canManage && (
        <Group title="Add a source" hint="Paste a job site page or a public Telegram channel link.">
          <div className="field" style={{ marginTop: 0 }}>
            <input
              value={newSourceUrl}
              placeholder="https://… or t.me/channel"
              aria-label="Source link"
              aria-invalid={Boolean(formError)}
              onChange={(event) => setNewSourceUrl(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && addSource()}
            />
            <button onClick={addSource}>
              <Icon name="plus" />
              Add
            </button>
          </div>
        </Group>
      )}
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      {error && <StateMessage title="Could not load sources">{error}</StateMessage>}
      {!data && isLoading && <StateMessage>Loading sources…</StateMessage>}

      {data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Last scan</th>
                <th className="num">New</th>
                <th className="num">On</th>
                {data.canManage && <th />}
              </tr>
            </thead>
            <tbody>
              {data.sources.map((source) => {
                const status = describeStatus(source);
                return (
                  <tr key={source.id}>
                    <td>
                      {source.name}
                      <small>{source.kind === 'telegram_channel' ? 'Channel' : 'Website'}</small>
                      {data.canManage && source.kind === 'html' && (
                        <SelectorEditor
                          source={source}
                          onSave={(selectors) => runAndRefresh(() => api.updateSourceSelectors(source.id, selectors))}
                          onTest={(selectors) => api.testSourceSelectors(source.id, selectors)}
                        />
                      )}
                    </td>
                    <td>
                      {formatTimeAgo(source.lastScanAt)}
                      <small className={`status ${status.className}`} title={source.lastError ?? undefined}>
                        {status.label}
                      </small>
                    </td>
                    <td className="num">{source.newJobsLast24Hours}</td>
                    <td className="num">
                      <Switch
                        label={`Scan ${source.name}`}
                        checked={source.isEnabledForMe}
                        onChange={(enabled) => runAndRefresh(() => api.setSourceEnabled(source.id, enabled))}
                      />
                    </td>
                    {data.canManage && (
                      <td className="num">
                        <button
                          className="remove-source"
                          aria-label={`Remove ${source.name}`}
                          onClick={() => runAndRefresh(() => api.removeSource(source.id))}
                        >
                          <Icon name="x" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">Every source is scanned once for all users and always links back to the original post.</p>
    </>
  );
}
