import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ListChecks } from 'lucide-react';
import type { Step } from '../math/sequences';
import { MathText } from './MathText';

/** Lời giải mở dần từng bước. Đổi `reset` (ví dụ khi sang bài khác) để ẩn lại. */
export function StepList({ title, steps, reset }: { title: string; steps: Step[]; reset: string }) {
  const [opened, open] = useState<number[]>([]);
  useEffect(() => open([]), [reset]);
  const all = steps.every((_, i) => opened.includes(i));
  const next = steps.findIndex((_, i) => !opened.includes(i));
  return (
    <section className="card">
      <div className="heading">
        <h2>
          <ListChecks />
          {title}
        </h2>
        <button className="link" onClick={() => open(all ? [] : steps.map((_, i) => i))}>
          {all ? 'Thu gọn' : 'Mở tất cả'}
        </button>
      </div>
      {steps.map((s, i) => (
        <div className="step" key={i}>
          <button
            aria-expanded={opened.includes(i)}
            onClick={() => open(opened.includes(i) ? opened.filter((n) => n !== i) : [...opened, i])}
          >
            <span>{i + 1}</span>
            {s.title}
            <ChevronDown />
          </button>
          {opened.includes(i) && <MathText text={s.body} />}
        </div>
      ))}
      {next >= 0 && (
        <button className="secondary wide" onClick={() => open([...opened, next])}>
          Mở bước tiếp theo
          <ChevronRight />
        </button>
      )}
    </section>
  );
}
