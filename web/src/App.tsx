import { useState } from 'react';
import { FiltersTab } from './components/FiltersTab';
import { Icon } from './components/Icon';
import { JobDetailScreen } from './components/JobDetailScreen';
import { JobListTab } from './components/JobListTab';
import { ScheduleTab } from './components/ScheduleTab';
import { SourcesTab } from './components/SourcesTab';
import { TABS, TabBar, type TabId } from './components/TabBar';
import { StateMessage } from './components/Controls';
import { useMe } from './hooks/useMe';
import { useTelegramBackButton } from './hooks/useTelegramBackButton';

/** Job alert messages open the app with `?job=123` to jump straight to that job. */
const initialJobId = Number(new URLSearchParams(window.location.search).get('job')) || null;

export default function App() {
  const { subscription, isAdmin, updateSubscription, feedVersion, bumpFeedVersion, error } = useMe();
  const [activeTab, setActiveTab] = useState<TabId>('feed');
  const [openJobId, setOpenJobId] = useState<number | null>(initialJobId);

  useTelegramBackButton(openJobId !== null, () => setOpenJobId(null));

  if (openJobId !== null) {
    return (
      <div className="app">
        <JobDetailScreen jobId={openJobId} onBack={() => setOpenJobId(null)} />
      </div>
    );
  }

  const currentTab = TABS.find((tab) => tab.id === activeTab)!;

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>{currentTab.label}</h1>
          <p>{currentTab.subtitle}</p>
        </div>
        {subscription && (
          <button
            className="icon-button"
            aria-pressed={subscription.alertsPaused}
            aria-label={subscription.alertsPaused ? 'Resume alerts' : 'Pause alerts'}
            onClick={() => updateSubscription({ alertsPaused: !subscription.alertsPaused })}
          >
            <Icon name={subscription.alertsPaused ? 'bell-off' : 'bell'} />
          </button>
        )}
      </header>

      {error && (
        <div className="banner" role="alert">
          {error}
        </div>
      )}

      <main>
        {!subscription && !error && <StateMessage>Loading…</StateMessage>}
        {subscription && activeTab === 'feed' && <JobListTab feedVersion={feedVersion} onOpenJob={setOpenJobId} />}
        {subscription && activeTab === 'filters' && (
          <FiltersTab subscription={subscription} onChange={updateSubscription} />
        )}
        {subscription && activeTab === 'schedule' && (
          <ScheduleTab subscription={subscription} onChange={updateSubscription} />
        )}
        {activeTab === 'sources' && <SourcesTab onSourcesChanged={bumpFeedVersion} />}
      </main>

      <TabBar activeTab={activeTab} onChange={setActiveTab} />
    </div>
  );
}
