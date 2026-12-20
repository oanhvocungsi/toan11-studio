import type { ConstructionItem } from './geometry/types';
import { lessons } from './lessons';

/** Một bước lời giải giáo viên tự soạn. `focus` là tên đoạn hoặc mặt cần làm nổi, ví dụ SAB. */
export interface OwnStep {
  body: string;
  focus: string;
}
export interface Board {
  number: number;
  text: string;
  items: ConstructionItem[];
  steps?: OwnStep[];
}
export interface SavedLesson {
  id: string;
  title: string;
  board: Board;
}

const prefix = 'toan11.v2.';
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function isBoard(v: unknown): v is Board {
  return (
    isObject(v) &&
    Number.isInteger(v.number) &&
    lessons[v.number as number] !== undefined &&
    typeof v.text === 'string' &&
    Array.isArray(v.items) &&
    v.items.every((it) => isObject(it) && typeof it.kind === 'string' && typeof it.id === 'string') &&
    (v.steps === undefined ||
      (Array.isArray(v.steps) &&
        v.steps.every((s) => isObject(s) && typeof s.body === 'string' && typeof s.focus === 'string')))
  );
}
export const isLesson = (v: unknown): v is SavedLesson =>
  isObject(v) && typeof v.id === 'string' && typeof v.title === 'string' && isBoard(v.board);

/** Dữ liệu được phép khôi phục. Khóa lạ hoặc sai kiểu bị bỏ qua để không làm hỏng ứng dụng. */
const allowed: Record<string, (v: unknown) => boolean> = {
  theme: (v) => v === 'whiteboard' || v === 'chalkboard',
  board: isBoard,
  shelf: (v) => Array.isArray(v) && v.every(isLesson),
  notes: (v) => Array.isArray(v) && v.length > 0 && v.every((n) => typeof n === 'string'),
  names: (v) => typeof v === 'string',
  sketch: (v) => Array.isArray(v) && v.every(isObject),
  snap: (v) => typeof v === 'boolean',
  spatial3d_v1: isObject,
};

export function makeBackup(store: Pick<Storage, 'getItem'>): string {
  const data: Record<string, unknown> = {};
  for (const key of Object.keys(allowed)) {
    const raw = store.getItem(prefix + key);
    if (raw !== null) data[key] = JSON.parse(raw);
  }
  return JSON.stringify({ app: 'toan11-studio', version: 1, data }, null, 1);
}

/** Đọc tệp sao lưu. Trả về các mục hợp lệ, hoặc null nếu không phải tệp của ứng dụng. */
export function readBackup(text: string): [key: string, value: string][] | null {
  try {
    const file: unknown = JSON.parse(text);
    if (!isObject(file) || file.app !== 'toan11-studio' || !isObject(file.data)) return null;
    const entries = Object.entries(file.data)
      .filter(([key, value]) => Object.hasOwn(allowed, key) && allowed[key](value))
      .map(([key, value]): [string, string] => [prefix + key, JSON.stringify(value)]);
    return entries.length ? entries : null;
  } catch {
    return null;
  }
}
