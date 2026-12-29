import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { backTarget, type BackTarget } from './back';
import { useEdgeSwipeBack } from './useEdgeSwipeBack';
import { ScreenErrorBoundary } from './ScreenErrorBoundary';
import { InstallHint } from './components/InstallHint';
import { useCore } from './coreContext';
import { useQuery } from './hooks/useQuery';
import { useUpdatePrompt } from './hooks/useUpdatePrompt';
import { layoutTabs, toNavTab } from './nav';
import { useExtensionList, usePluginHost } from '../plugin-host/extensionPoints';
import { routePath, useRoute, type Route } from './router';
import { ExerciseEditScreen } from './screens/ExerciseEditScreen';
import { HelpScreen } from './help/HelpScreen';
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

function renderRoute(route: Route, back: BackTarget | null): JSX.Element {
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
    case 'help':
      return <HelpScreen />;
    case 'more':
      return <MoreScreen />;
    case 'plugin':
      return (
        <PluginScreen
          pluginId={route.pluginId}
          screenId={route.screenId}
          rest={route.rest}
          back={back}
        />
      );
  }
}

export function App() {
  const { updateReady, reload } = useUpdatePrompt();
  const core = useCore();
  // Never show the update notice while a workout is in progress (docs section 7).
  const { data: active } = useQuery<boolean>(
    async () => (await core.workouts.getActive()) !== undefined,
    [],
    {
      events: [
        'workout.started',
        'workout.finished',
        'workout.reopened',
        'workout.discarded',
        'data.restored',
      ],
    },
  );
  const showUpdate = updateReady && active === false;
  const route = useRoute();
  const { extensions } = usePluginHost();
  const pluginTabs = useExtensionList(extensions.navTabs);
  const { bar: tabs } = layoutTabs(pluginTabs.map(toNavTab));
  const back = backTarget(route, tabs);
  const mainRef = useRef<HTMLElement>(null);
  useEdgeSwipeBack(mainRef, back);
  const path = routePath(route);
  // A screen with no tab of its own (Library, Settings, a plugin screen) lives under More.
  const current = tabs.some((t) => t.path === path) ? path : '/more';
  return (
    <div class="app-shell">
      <h1 class="visually-hidden">Workout Logger</h1>
      <main class="app-main" ref={mainRef}>
        <InstallHint />
        {showUpdate && (
          <div role="status">
            Update ready:{' '}
            <button type="button" onClick={reload}>
              Reload
            </button>
          </div>
        )}
        <ScreenErrorBoundary resetKey={path}>{renderRoute(route, back)}</ScreenErrorBoundary>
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
