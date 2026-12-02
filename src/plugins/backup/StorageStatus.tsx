import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SlotProps } from '../../plugin-api';

export function StorageStatus({ ctx }: SlotProps): JSX.Element {
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void ctx.platform
      .isPersisted()
      .catch(() => false)
      .then((value) => {
        if (!cancelled) setPersisted(value);
      });
    return () => {
      cancelled = true;
    };
  }, [ctx]);

  return (
    <section aria-label="Storage">
      <h3>Storage</h3>
      <p>
        {persisted === null
          ? 'Checking…'
          : persisted
            ? 'Protected from automatic clearing'
            : 'May be cleared by iOS; back up regularly'}
      </p>
    </section>
  );
}
