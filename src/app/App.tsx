import type { JSX } from 'preact';
import { useUpdatePrompt } from './hooks/useUpdatePrompt';
import { buildTabs } from './nav';
import { routePath, useRoute, type Route } from './router';
import { ExerciseEditScreen } from './screens/ExerciseEditScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { LogScreen } from './screens/LogScreen';
import { MoreScreen } from './screens/MoreScreen';
import { PluginScreen } from './screens/PluginScreen';
import { RoutineEditScreen } from './screens/RoutineEditScreen';
import { RoutinesScreen } from './screens/RoutinesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { WorkoutDetailScreen } from './screens/WorkoutDetailScreen';
import { ConfirmHost, Icon, ToastHost } from '../ui';
import '../ui/styles/tokens.css';
import '../ui/styles/base.css';
import '../ui/styles/components.css';

function renderRoute(route: Route): JSX.Element {
  switch (route.name) {
    case 'log':
      return <LogScreen />;
    case 'routines':
      return <RoutinesScreen />;
    case 'routine':
      return <RoutineEditScreen />;
    case 'workout':
      return <WorkoutDetailScreen />;
    case 'library':
      return <LibraryScreen />;
    case 'exercise':
      return <ExerciseEditScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'more':
      return <MoreScreen />;
    case 'plugin':
      return <PluginScreen />;
  }
}

export function App() {
  const { updateReady, reload } = useUpdatePrompt();
  const route = useRoute();
  const current = routePath(route);
  const tabs = buildTabs();
  return (
    <div class="app-shell">
      <h1 class="visually-hidden">Workout Logger</h1>
      <main class="app-main">
        {updateReady && (
          <div role="status">
            Update ready:{' '}
            <button type="button" onClick={reload}>
              Reload
            </button>
          </div>
        )}
        {renderRoute(route)}
      </main>
      <nav class="app-nav" aria-label="Main">
        {tabs.map((tab) => (
          <a
            key={tab.id}
            href={`#${tab.path}`}
            aria-current={current === tab.path ? 'page' : undefined}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </a>
        ))}
      </nav>
      <ConfirmHost />
      <ToastHost />
    </div>
  );
}
