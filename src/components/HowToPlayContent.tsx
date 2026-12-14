import { HOW_TO_PLAY } from '@/content/howToPlay';
import { useGameStore } from '@/store/gameStore';
import { getGameloopCacheSync } from '@/utils/contentLoaderSync';
import HowToPlayNarration from './HowToPlayNarration';

interface HowToPlayContentProps {
  titleId: string;
  titleLevel: 1 | 2;
}

export default function HowToPlayContent({ titleId, titleLevel }: HowToPlayContentProps) {
  const ready = useGameStore((state) => state.session.contentReady);
  const prologue = ready ? getGameloopCacheSync().prologue : null;
  const transcript = prologue && (
    <div className="transmission">
      <p>{prologue.narrator}</p>
      <blockquote>{prologue.readingRoom}</blockquote>
      <p>{prologue.alexandria}</p>
    </div>
  );
  const Title = titleLevel === 1 ? 'h1' : 'h2';
  const SectionTitle = titleLevel === 1 ? 'h2' : 'h3';

  return (
    <div className="how-to-guide">
      <p className="how-to-guide__eyebrow">{HOW_TO_PLAY.eyebrow}</p>
      <Title id={titleId} className="how-to-guide__title" tabIndex={-1} data-autofocus>
        {HOW_TO_PLAY.title}
      </Title>
      {titleLevel === 1 && transcript}
      <p id={`${titleId}-intro`} className="how-to-guide__intro">
        {HOW_TO_PLAY.intro}
      </p>
      <HowToPlayNarration
        transmission={prologue ? [prologue.narrator, prologue.readingRoom, prologue.alexandria].join(' ') : undefined}
      />
      {titleLevel === 2 && transcript && (
        <details>
          <summary>Radio call transcript</summary>
          {transcript}
        </details>
      )}

      {HOW_TO_PLAY.sections.map((section) => (
        <section key={section.id} aria-labelledby={`${titleId}-${section.id}`}>
          <SectionTitle id={`${titleId}-${section.id}`}>{section.heading}</SectionTitle>
          {section.kind === 'ordered' ? (
            <ol>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          ) : null}
          {section.kind === 'controls' ? (
            <dl className="how-to-guide__controls">
              <div>
                <dt>
                  <kbd>L</kbd>
                </dt>
                <dd>Browse the archive aboard ship. Walk to the desk or the pad and press E to use it.</dd>
              </div>
              <div>
                <dt>
                  <kbd>K</kbd> or <kbd>F</kbd>
                </dt>
                <dd>Visit Kit Finch, the bookbinder, or Felix Moss, the archive keeper. You can also click either of them.</dd>
              </div>
              <div>
                <dt>
                  <kbd>Click</kbd>
                </dt>
                <dd>Walk to a visible object or explored floor. Click the action prompt to interact.</dd>
              </div>
              {section.items.map((item) => (
                <div key={item.description}>
                  <dt>
                    {item.keyGroups.map((group, groupIndex) => (
                      <span key={group.join('+')}>
                        {groupIndex > 0 ? ` ${item.keyGroupJoiner} ` : null}
                        {group.map((key, keyIndex) => (
                          <span key={key}>
                            {keyIndex > 0 ? '+' : null}
                            <kbd>{key}</kbd>
                          </span>
                        ))}
                      </span>
                    ))}
                  </dt>
                  <dd>{item.description}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {section.kind === 'prose'
            ? section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
            : null}
        </section>
      ))}
    </div>
  );
}
