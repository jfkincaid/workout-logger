import type { JSX } from 'preact';
import { version as appVersion } from '../../../package.json';
import { HELP_SECTIONS, type HelpBlock } from './helpContent';

function Block({ block }: { block: HelpBlock }): JSX.Element {
  switch (block.kind) {
    case 'text':
      return <p>{block.text}</p>;
    case 'steps':
      return (
        <ol>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case 'list':
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
  }
}

/** The user guide, short version, built into the app so it works offline. */
export function HelpScreen(): JSX.Element {
  return (
    <section>
      <h2>Help</h2>
      <a class="back-link" href="#/more">
        <span aria-hidden="true">‹</span>
        More
      </a>
      {HELP_SECTIONS.map((section) => (
        <details class="help-section" key={section.id}>
          <summary>{section.title}</summary>
          {section.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </details>
      ))}
      <p class="help-version">
        <small>Workout Logger version {appVersion}</small>
      </p>
    </section>
  );
}
