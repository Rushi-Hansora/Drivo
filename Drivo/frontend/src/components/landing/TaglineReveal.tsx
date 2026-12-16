import type { CSSProperties } from 'react';
import { LANDING_CONTENT } from '@/lib/content';

const TOTAL_WORDS = LANDING_CONTENT.taglineStatement.lines
  .join(' ')
  .trim()
  .split(/\s+/).length;

export function TaglineReveal() {
  let runningWordIdx = 0;

  return (
    <section
      id="tagline-statement"
      data-reveal
      aria-labelledby="tagline-reveal-heading"
      className="border-b border-[#E2E8F0] bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-[680px]">
          <h2
            id="tagline-reveal-heading"
            className="drivo-tagline-reveal text-3xl font-semibold leading-[1.15] tracking-tight text-[#101D35] sm:text-5xl sm:leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            {LANDING_CONTENT.taglineStatement.lines.map((line, lineIdx) => {
              const words = line.trim().split(/\s+/);
              return (
                <span key={line} className={lineIdx > 0 ? 'mt-2 block' : 'block'}>
                  {words.map((word) => {
                    const currentIdx = runningWordIdx;
                    runningWordIdx += 1;
                    return (
                      <span
                        key={`${word}-${currentIdx}`}
                        className="drivo-tagline-word mr-[0.26em] inline-block"
                        style={
                          {
                            '--wi': currentIdx,
                            '--wt': TOTAL_WORDS,
                          } as CSSProperties
                        }
                      >
                        {word}
                      </span>
                    );
                  })}
                </span>
              );
            })}
          </h2>
        </div>
      </div>
    </section>
  );
}
