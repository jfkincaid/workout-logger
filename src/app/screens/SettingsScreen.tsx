import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { SettingDef } from '../../plugin-api';
import type { CoreSettings } from '../../core/services/settingsService';
import { Button } from '../../ui';
import { Slot } from '../../plugin-host/Slot';
import { useExtensionList, usePluginHost } from '../../plugin-host/extensionPoints';
import { useCore } from '../coreContext';
import { version as appVersion } from '../../../package.json';

/** One setting as a labelled control. `value` is what is stored (or the default). */
export function SettingControl(props: {
  def: SettingDef;
  value: unknown;
  onChange: (value: unknown) => void;
}): JSX.Element {
  const { def, value, onChange } = props;
  const id = `setting-${def.key}`;
  let control: JSX.Element;
  switch (def.type) {
    case 'boolean':
      control = (
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
      );
      break;
    case 'number':
      control = (
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={typeof value === 'number' ? value : def.default}
          {...(def.min !== undefined ? { min: def.min } : {})}
          {...(def.max !== undefined ? { max: def.max } : {})}
          {...(def.step !== undefined ? { step: def.step } : {})}
          onChange={(e) => {
            const n = Number(e.currentTarget.value);
            if (e.currentTarget.value.trim() === '' || !Number.isFinite(n)) return;
            if (def.min !== undefined && n < def.min) return;
            if (def.max !== undefined && n > def.max) return;
            onChange(n);
          }}
        />
      );
      break;
    case 'select':
      control = (
        <select id={id} value={String(value)} onChange={(e) => onChange(e.currentTarget.value)}>
          {def.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
      break;
    case 'text':
      control = (
        <input
          id={id}
          type="text"
          value={typeof value === 'string' ? value : def.default}
          {...(def.maxLength !== undefined ? { maxLength: def.maxLength } : {})}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
      );
      break;
  }
  const label = (
    <label for={id} class="setting-row__label">
      {def.label}
      {def.type === 'number' && def.unit ? <span> ({def.unit})</span> : null}
    </label>
  );
  if (def.type === 'boolean') {
    return (
      <div class="setting-row setting-row--inline">
        {label}
        {control}
        {def.help ? <small class="setting-row__help">{def.help}</small> : null}
      </div>
    );
  }
  return (
    <div class="setting-row">
      {label}
      {control}
      {def.help ? <small class="setting-row__help">{def.help}</small> : null}
    </div>
  );
}

type CoreRow = { name: keyof CoreSettings; def: SettingDef };

const CORE_ROWS: readonly CoreRow[] = [
  {
    name: 'defaultRestSeconds',
    def: {
      key: 'defaultRestSeconds',
      label: 'Default rest',
      type: 'number',
      default: 120,
      min: 0,
      step: 5,
      unit: 'seconds',
    },
  },
  {
    name: 'weightStep',
    def: {
      key: 'weightStep',
      label: 'Weight step',
      type: 'number',
      default: 5,
      min: 0.25,
      step: 0.25,
      help: 'How much the + and − buttons change the weight.',
    },
  },
  {
    name: 'weekStartsOn',
    def: {
      key: 'weekStartsOn',
      label: 'Week starts on',
      type: 'select',
      default: '0',
      options: [
        { value: '0', label: 'Sunday' },
        { value: '1', label: 'Monday' },
      ],
    },
  },
  {
    name: 'screenAwake',
    def: {
      key: 'screenAwake',
      label: 'Keep screen on',
      type: 'select',
      default: 'off',
      options: [
        { value: 'off', label: 'Off' },
        { value: 'workout', label: 'During workout' },
        { value: '2min', label: '2 min after last tap' },
        { value: '5min', label: '5 min after last tap' },
        { value: '10min', label: '10 min after last tap' },
      ],
      help: "Timed choices let your phone's own Auto-Lock take over after that long with no taps.",
    },
  },
  {
    name: 'askSessionEffort',
    def: {
      key: 'askSessionEffort',
      label: 'Ask how hard each workout was',
      type: 'boolean',
      default: true,
      help: 'After Finish, rate the whole workout from 0 to 10.',
    },
  },
  {
    name: 'rateEachRound',
    def: {
      key: 'rateEachRound',
      label: 'Rate each boxing round',
      type: 'boolean',
      default: false,
      help: 'Shows Effort (0–10) on each round of a boxing card. Your rating after Finish stays the main number.',
    },
  },
  {
    name: 'backupNudgeDays',
    def: {
      key: 'backupNudgeDays',
      label: 'Remind me to back up after',
      type: 'number',
      default: 7,
      min: 0,
      step: 1,
      unit: 'days',
      help: '0 turns the reminder off.',
    },
  },
];

function CoreSettingsSection(): JSX.Element {
  const core = useCore();
  const [values, setValues] = useState<Partial<Record<keyof CoreSettings, unknown>>>({});
  useEffect(() => {
    let live = true;
    void Promise.all(
      CORE_ROWS.map(async (r) => [r.name, await core.settings.get(r.name)] as const),
    ).then((pairs) => {
      if (live) setValues(Object.fromEntries(pairs));
    });
    return () => {
      live = false;
    };
  }, [core]);

  const save = (name: keyof CoreSettings, shown: unknown): void => {
    const value = name === 'weekStartsOn' ? Number(shown) : shown;
    setValues((v) => ({ ...v, [name]: value }));
    // The service checks the shape; a rejected value just isn't saved.
    void (core.settings.set as (n: keyof CoreSettings, v: unknown) => Promise<void>)(
      name,
      value,
    ).catch(() => undefined);
  };

  return (
    <section aria-labelledby="settings-core">
      <h3 id="settings-core">Workout</h3>
      {CORE_ROWS.map(({ name, def }) => (
        <SettingControl
          key={name}
          def={def}
          value={name === 'weekStartsOn' ? String(values[name] ?? 0) : values[name]}
          onChange={(v) => save(name, v)}
        />
      ))}
    </section>
  );
}

function PluginSettingsSections(): JSX.Element | null {
  const core = useCore();
  const { extensions, statuses } = usePluginHost();
  const defs = useExtensionList(extensions.settings);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const fullKey = (pluginId: string, key: string): string => `plugin.${pluginId}.${key}`;

  useEffect(() => {
    let live = true;
    void Promise.all(
      defs.map(
        async (e) =>
          [
            fullKey(e.pluginId, e.def.key),
            await core.settings.getRaw(fullKey(e.pluginId, e.def.key)),
          ] as const,
      ),
    ).then((pairs) => {
      if (live) setValues(Object.fromEntries(pairs));
    });
    return () => {
      live = false;
    };
  }, [core, defs]);

  const pluginIds = [...new Set(defs.map((d) => d.pluginId))];
  if (pluginIds.length === 0) return null;
  return (
    <>
      {pluginIds.map((pluginId) => {
        const title = statuses.find((s) => s.id === pluginId)?.name ?? pluginId;
        return (
          <section key={pluginId} aria-label={title}>
            <h3>{title}</h3>
            {defs
              .filter((d) => d.pluginId === pluginId)
              .map(({ def }) => {
                const k = fullKey(pluginId, def.key);
                const stored = values[k];
                return (
                  <SettingControl
                    key={k}
                    def={def}
                    value={stored === undefined ? def.default : stored}
                    onChange={(v) => {
                      setValues((all) => ({ ...all, [k]: v }));
                      void core.settings.setRaw(k, v);
                    }}
                  />
                );
              })}
          </section>
        );
      })}
    </>
  );
}

function PluginsSection(): JSX.Element {
  const core = useCore();
  const { statuses } = usePluginHost();
  const [disabled, setDisabled] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    void core.settings.get('disabledPlugins').then((d) => {
      if (live) setDisabled(d);
    });
    return () => {
      live = false;
    };
  }, [core]);

  const toggle = (id: string, enable: boolean): void => {
    const next = enable
      ? (disabled ?? []).filter((d) => d !== id)
      : [...new Set([...(disabled ?? []), id])];
    setDisabled(next);
    void core.settings.set('disabledPlugins', next);
  };

  const isOn = (id: string): boolean => !(disabled ?? []).includes(id);
  // A change only shows once the app restarts: compare with how the plugin started.
  const pending = statuses.some(
    (s) =>
      s.id !== '' && !s.required && disabled !== null && isOn(s.id) === (s.status === 'disabled'),
  );

  return (
    <section aria-labelledby="settings-plugins">
      <h3 id="settings-plugins">Plugins</h3>
      {statuses.length === 0 ? <p>No plugins installed.</p> : null}
      <ul class="plugin-list">
        {statuses.map((s, i) => (
          <li key={`${s.id}:${i}`}>
            <strong>{s.name}</strong>
            <span class="plugin-list__status">{s.status}</span>
            {s.detail ? <small class="plugin-list__status">{s.detail}</small> : null}
            {s.id !== '' && s.status !== 'broken' ? (
              s.required ? (
                <small class="plugin-list__tag">Required</small>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    aria-label={`Enable ${s.name}`}
                    checked={isOn(s.id)}
                    disabled={disabled === null}
                    onChange={(e) => toggle(s.id, e.currentTarget.checked)}
                  />{' '}
                  On
                </label>
              )
            ) : null}
          </li>
        ))}
      </ul>
      {pending ? (
        <p role="status">
          Takes effect after reload.{' '}
          <Button onClick={() => window.location.reload()}>Reload now</Button>
        </p>
      ) : null}
    </section>
  );
}

export function SettingsScreen(): JSX.Element {
  return (
    <section>
      <h2>Settings</h2>
      <a class="back-link" href="#/more">
        <span aria-hidden="true">‹</span>
        More
      </a>
      <CoreSettingsSection />
      <PluginSettingsSections />
      <Slot name="settings.section" />
      <PluginsSection />
      <p class="settings-version">
        <small>Workout Logger version {appVersion}</small>
      </p>
    </section>
  );
}
