import { useRef, useState, type RefObject } from 'react';
import { ArrowDown, ArrowUp, Download, FolderOpen, Save, Trash2, Upload, X } from 'lucide-react';
import { makeBackup, readBackup, type Board, type SavedLesson } from '../board';
import { download, useSaved } from '../storage';

function firstWords(text: string) {
  const words = text.trim().split(/\s+/);
  return words.slice(0, 9).join(' ') + (words.length > 9 ? '…' : '') || 'Bài chưa đặt tên';
}

export function LessonShelf({
  dialog,
  board,
  load,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  board: Board;
  load: (board: Board) => void;
}) {
  const [shelf, setShelf, saved] = useSaved<SavedLesson[]>('shelf', []);
  const [title, setTitle] = useState('');
  const [message, say] = useState('');
  const [doomed, doom] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const restore = useRef<[string, string][] | null>(null);
  const [ready, setReady] = useState(false);

  function backup(name: string) {
    const url = URL.createObjectURL(new Blob([makeBackup(localStorage)], { type: 'application/json' }));
    download(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  function move(i: number, by: number) {
    const next = [...shelf];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setShelf(next);
  }
  async function read(input: HTMLInputElement) {
    const picked = input.files?.[0];
    input.value = '';
    if (!picked) return;
    restore.current = readBackup(await picked.text());
    setReady(!!restore.current);
    say(restore.current ? '' : 'Tệp này không phải bản sao lưu của Toán 11 Studio.');
  }
  function apply() {
    backup('truoc-khi-khoi-phuc.json');
    try {
      for (const [key, value] of restore.current!) localStorage.setItem(key, value);
    } catch {
      say('Trình duyệt không đủ chỗ để khôi phục. Dữ liệu cũ nằm trong tệp vừa tải về.');
      return;
    }
    // Chờ trình duyệt bắt đầu tải tệp sao lưu rồi mới nạp lại trang.
    setTimeout(() => location.reload(), 400);
  }
  return (
    <dialog ref={dialog} className="modal shelf" aria-label="Bài của tôi">
      <div className="heading">
        <h2>
          <FolderOpen />
          Bài của tôi
        </h2>
        <button title="Đóng" onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <form
        className="pair"
        onSubmit={(e) => {
          e.preventDefault();
          setShelf([...shelf, { id: crypto.randomUUID(), title: title.trim() || firstWords(board.text), board }]);
          setTitle('');
          say('Đã lưu đề, hình và lời giải đang mở.');
        }}
      >
        <input
          aria-label="Tên bài"
          placeholder={firstWords(board.text)}
          maxLength={100}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="primary">
          <Save />
          Lưu bài đang mở
        </button>
      </form>
      {!saved && <p role="alert">Trình duyệt không cho lưu. Hãy tải bản sao lưu trước khi đóng trang.</p>}
      <ol>
        {shelf.map((it, i) => (
          <li key={it.id}>
            <button
              className="name"
              onClick={() => {
                load(it.board);
                dialog.current?.close();
              }}
            >
              {i + 1}. {it.title}
            </button>
            {doomed === it.id ? (
              <>
                <button
                  className="link danger"
                  onClick={() => setShelf(shelf.filter((x) => x.id !== it.id))}
                >
                  Xóa hẳn
                </button>
                <button className="link" onClick={() => doom('')}>
                  Giữ lại
                </button>
              </>
            ) : (
              <>
                <button title={'Cập nhật ' + it.title + ' bằng bài đang mở'} onClick={() => {
                  setShelf(shelf.map((x) => (x.id === it.id ? { ...x, board } : x)));
                  say('Đã cập nhật “' + it.title + '”.');
                }}>
                  <Save />
                </button>
                <button title={'Đưa ' + it.title + ' lên'} disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </button>
                <button
                  title={'Đưa ' + it.title + ' xuống'}
                  disabled={i === shelf.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </button>
                <button title={'Xóa ' + it.title} onClick={() => doom(it.id)}>
                  <Trash2 />
                </button>
              </>
            )}
          </li>
        ))}
      </ol>
      {!shelf.length && <p>Chưa có bài nào. Dựng hình, soạn lời giải rồi bấm “Lưu bài đang mở”.</p>}
      <div className="pair">
        <button className="secondary" onClick={() => backup('sao-luu.json')}>
          <Download />
          Tải bản sao lưu
        </button>
        <button className="secondary" onClick={() => file.current?.click()}>
          <Upload />
          Khôi phục từ tệp
        </button>
        <input
          ref={file}
          hidden
          type="file"
          accept=".json,application/json"
          aria-label="Tệp sao lưu"
          onChange={(e) => void read(e.currentTarget)}
        />
      </div>
      {ready && (
        <div className="confirm" role="alert">
          Khôi phục sẽ thay các bài, hình, ghi chú và danh sách lớp hiện có. Bản hiện tại sẽ được tải về máy
          trước.
          <div className="pair">
            <button className="primary" onClick={apply}>
              Thay bằng tệp này
            </button>
            <button className="secondary" onClick={() => setReady(false)}>
              Hủy
            </button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <p className="muted">
        Bản sao lưu gồm bài đã lưu, hình, bảng vẽ, ghi chú và danh sách lớp. Dùng để chuyển sang máy khác.
      </p>
    </dialog>
  );
}
