import { useState, type FormEvent } from 'react';
import { useAsyncData } from '../hooks/useAsyncData';
import { api } from '../lib/api';
import { formatTimeAgo } from '../lib/format';
import type { HtmlSelectors, SourceItem } from '../lib/types';
import { Group, StateMessage, Switch } from './Controls';
import { Icon } from './Icon';

interface SourcesTabProps {
  onSourcesChanged: () => void;
}

function SelectorEditor({ source, onSave }: { source: SourceItem; onSave: (selectors: HtmlSelectors) => Promise<void> }) {
  const [selectors, setSelectors] = useState<HtmlSelectors>(source.selectors ?? { listItem: '', title: '', link: '' });
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const cleaned: HtmlSelectors = {
        listItem: selectors.listItem.trim(),
        title: selectors.title.trim(),
        link: selectors.link.trim(),
        ...(selectors.company?.trim() ? { company: selectors.company.trim() } : {}),
        ...(selectors.location?.trim() ? { location: selectors.location.trim() } : {}),
        ...(selectors.description?.trim() ? { description: selectors.description.trim() } : {}),
      };
      await onSave(cleaned);
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof HtmlSelectors, label: string, required = false) => (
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
      <p>Use the CSS selectors for one job card, its title, and its link. Company, location, and description are optional.</p>
      <form onSubmit={submit}>
        {field('listItem', 'Job card selector', true)}
        {field('title', 'Title selector', true)}
        {field('link', 'Job link selector', true)}
        {field('company', 'Company selector')}
        {field('location', 'Location selector')}
        {field('description', 'Description selector')}
        <button className="selector-save" disabled={saving}>{saving ? 'Saving…' : 'Save selectors'}</button>
      </form>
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
