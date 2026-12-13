import type { Tab } from '../types'

type MainTabsProps = {
  activeTab: Tab
  onChooseTab: (tab: Tab) => void
}

export default function MainTabs({
  activeTab,
  onChooseTab,
}: MainTabsProps) {
  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'rounds', label: 'All rounds' },
    { id: 'courses', label: 'Courses' },
    { id: 'account', label: 'Account' },
  ]

  return (
    <nav className="main-tabs" aria-label="Main navigation">
      {tabs.map((tab) => (
        <button
          className={
            activeTab === tab.id ? 'tab-button active' : 'tab-button'
          }
          type="button"
          key={tab.id}
          onClick={() => onChooseTab(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}