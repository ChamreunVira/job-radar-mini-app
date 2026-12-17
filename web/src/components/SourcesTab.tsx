import { useState } from 'react';
import { useAsyncData } from '../hooks/useAsyncData';
import { api } from '../lib/api';
import { formatTimeAgo } from '../lib/format';
import type { SourceItem } from '../lib/types';
import { Group, StateMessage, Switch } from './Controls';
import { Icon } from './Icon';

interface SourcesTabProps {
  onSourcesChanged: () => void;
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
                <th className="num">New (24 h)</th>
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
