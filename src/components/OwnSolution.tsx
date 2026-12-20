import { useState } from 'react';
import { ChevronDown, ListChecks, Plus, Trash2 } from 'lucide-react';
import type { OwnStep } from '../board';
import { MathText } from './MathText';

/** Lời giải do giáo viên soạn cho đề riêng, mở từng bước như bài mẫu. */
export function OwnSolution({
  steps,
  change,
  opened,
  open,
}: {
  steps: OwnStep[];
  change: (steps: OwnStep[]) => void;
  opened: number[];
  open: (v: number[]) => void;
}) {
  const [editing, edit] = useState(!steps.length);
  const update = (i: number, next: Partial<OwnStep>) =>
    change(steps.map((s, k) => (k === i ? { ...s, ...next } : s)));
  const all = steps.length > 0 && steps.every((_, i) => opened.includes(i));
  return (
    <div className="steps">
      <div className="heading">
        <h2>
          <ListChecks />
          Lời giải của tôi
        </h2>
        {steps.length > 0 && (
          <span className="pair tight">
            {!editing && (
              <button className="link" onClick={() => open(all ? [] : steps.map((_, i) => i))}>
                {all ? 'Thu gọn' : 'Mở tất cả'}
              </button>
            )}
            <button
              className="link"
              onClick={() => {
                edit(!editing);
                open([]);
              }}
            >
              {editing ? 'Xem như trên lớp' : 'Sửa'}
            </button>
          </span>
        )}
      </div>
      {editing ? (
        <>
          {steps.map((s, i) => (
            <div className="own-step" key={i}>
              <div className="heading">
                <b>Bước {i + 1}</b>
                <button
                  title={`Xóa bước ${i + 1}`}
                  onClick={() => {
                    change(steps.filter((_, k) => k !== i));
                    open([]);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <textarea
                rows={2}
                aria-label={`Nội dung bước ${i + 1}`}
                placeholder="Ví dụ: Vì $SA vuong (ABCD)$ nên $SA vuong BC$."
                value={s.body}
                onChange={(e) => update(i, { body: e.target.value })}
              />
              <label>
                Làm nổi trên hình
                <input
                  placeholder="SAB"
                  maxLength={12}
                  value={s.focus}
                  onChange={(e) => update(i, { focus: e.target.value.toUpperCase() })}
                />
              </label>
              {s.body.includes('$') && <MathText text={s.body} />}
            </div>
          ))}
          <button className="secondary wide" onClick={() => change([...steps, { body: '', focus: '' }])}>
            <Plus />
            Thêm bước giải
          </button>
        </>
      ) : (
        steps.map((s, i) => (
          <div className="step" key={i}>
            <button
              aria-expanded={opened.includes(i)}
              onClick={() => open(opened.includes(i) ? opened.filter((n) => n !== i) : [...opened, i])}
            >
              <span>{i + 1}</span>
              Bước {i + 1}
              <ChevronDown />
            </button>
            {opened.includes(i) && <MathText text={s.body} />}
          </div>
        ))
      )}
    </div>
  );
}
