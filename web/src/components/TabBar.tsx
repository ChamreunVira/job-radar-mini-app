import { Icon, type IconName } from './Icon';

export type TabId = 'feed' | 'filters' | 'schedule' | 'sources';

export const TABS: ReadonlyArray<{ id: TabId; label: string; icon: IconName; subtitle: string }> = [
  { id: 'feed', label: 'Jobs', icon: 'feed', subtitle: 'New jobs that match your filters' },
  { id: 'filters', label: 'Filters', icon: 'filters', subtitle: 'Choose what counts as a match' },
  { id: 'schedule', label: 'Schedule', icon: 'clock', subtitle: 'Choose when the bot messages you' },
  { id: 'sources', label: 'Sources', icon: 'sources', subtitle: 'Where jobs are collected from' },
];

interface TabBarProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
}

export function TabBar({ activeTab, onChange }: TabBarProps) {
  return (
    <div className="tabbar">
      <nav aria-label="Main">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            aria-current={tab.id === activeTab ? 'page' : undefined}
            onClick={() => onChange(tab.id)}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
