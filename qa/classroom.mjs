// Thao tác thật trên các công cụ dạy học: dãy số, thống kê, phiếu bài, bài của tôi, công cụ lớp.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { browser, capture } from './browser.mjs';

const url = process.env.URL || 'http://127.0.0.1:5174/';
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await context.newPage();
p.setDefaultTimeout(8000);
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const nav = (name) => p.locator('nav').getByRole('button', { name, exact: true }).click();
const steps = [];
const test = async (name, run) => {
  try {
    await run();
    steps.push('OK   ' + name);
  } catch (e) {
    steps.push('LỖI  ' + name + ' · ' + e.message.split('\n').slice(0, 6).join(' | '));
    process.exitCode = 1;
    await p.keyboard.press('Escape');
  }
};
await p.goto(url);
await p.waitForSelector('.orbit svg');

await test('Dãy số: mở từng bước, đổi loại, báo lỗi, tìm vị trí', async () => {
  await nav('Dãy số');
  await p.getByText('Mở bước tiếp theo').click();
  assert.equal(await p.locator('.lab .step [aria-expanded=true]').count(), 1);
  await p.getByLabel('Công sai d').fill('abc');
  await p.getByRole('alert').getByText('công sai').waitFor();
  await p.getByLabel('Công sai d').fill('-1/2');
  assert.equal(await p.locator('.badge').textContent(), 'Giảm');
  await p.getByLabel('Số này là số hạng thứ mấy?').fill('1');
  await p.getByText('số hạng thứ 5 của dãy').waitFor();
  await p.getByLabel('Ví dụ').selectOption({ label: 'Dãy truy hồi hội tụ' });
  await p.getByText('Mở tất cả').click();
  await capture(p, 'seq-open');
});
await test('Thống kê: sửa bảng, lỗi nhóm, số liệu thô', async () => {
  await nav('Thống kê');
  await p.getByLabel('Đầu mút phải nhóm 2').fill('45');
  assert.equal(await p.getByLabel('Đầu mút trái nhóm 3').inputValue(), '45');
  await p.getByLabel('Tần số nhóm 1', { exact: true }).fill('-2');
  await p.locator('.lab').getByRole('alert').waitFor();
  await p.getByText('Ghép nhóm từ số liệu thô').click();
  await p.getByLabel(/Dán số liệu/).fill('7,5 8 6 9,25 5 7 6,5 8 4 7');
  await p.getByLabel('Bắt đầu từ').fill('4');
  await p.getByLabel('Độ dài nhóm').fill('1,5');
  await p.getByRole('button', { name: 'Ghép nhóm', exact: true }).click();
  await p.getByText('cỡ mẫu 10').waitFor();
  await p.getByText('Hiện số đặc trưng').click();
  await capture(p, 'stats-open');
});
await test('Phiếu bài: bốn mã đề, đáp án, bản in', async () => {
  await nav('Phiếu bài');
  await p.getByRole('button', { name: 'Đạo hàm' }).click();
  await p.getByLabel('Số mã đề').selectOption('4');
  await p.locator('.lab .fields select:visible').nth(1).selectOption('full');
  assert.equal(await p.locator('.paper-page').count(), 5);
  assert.equal(await p.locator('.paper-page').first().locator('li').count(), 10);
  assert.equal(await p.locator('.katex-error').count(), 0);
  const pdf = await p.pdf({ path: 'qa/phieu.pdf', format: 'A4', preferCSSPageSize: false });
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)?.length ?? 0;
  assert.ok(pages >= 5 && pages <= 14, 'số trang in: ' + pages);
  await p.emulateMedia({ media: 'print' });
  assert.equal(await p.locator('.top').isVisible(), false);
  assert.equal(await p.getByText('In hoặc lưu PDF').isVisible(), false);
  await p.emulateMedia({ media: 'screen' });
});
await test('Trình chiếu bài mẫu bằng phím mũi tên', async () => {
  await nav('Hình học 3D');
  await p.keyboard.press('f');
  await p.locator('.presenter').waitFor();
  await p.keyboard.press('ArrowRight');
  await p.locator('.presenter').getByText('Xác định hình chiếu').waitFor();
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  await p.getByText('3 / 3 bước').waitFor();
  await capture(p, 'presenter');
  await p.keyboard.press('ArrowLeft');
  await p.getByText('2 / 3 bước').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.presenter').waitFor({ state: 'detached' });
});
await test('Soạn đề riêng, lưu, mở lại sau khi tải trang, hoàn tác giữ lời giải', async () => {
  await p.getByLabel('Đề bài hình học').fill('Cho hình chóp S.ABCD có SA vuông góc đáy. M là trung điểm SC, nối AM.');
  await p.getByRole('button', { name: 'Dựng hình từ đề' }).click();
  await p.getByRole('button', { name: 'Thêm bước giải' }).click();
  await p.getByLabel('Nội dung bước 1').fill('Vì $SA vuong (ABCD)$ nên $SA vuong AC$.');
  await p.getByLabel('Làm nổi trên hình').fill('sac');
  await capture(p, 'own-lesson');
  await p.getByTitle('Bài của tôi').click();
  await p.getByLabel('Tên bài').fill('Bài thử');
  await p.getByRole('button', { name: 'Lưu bài đang mở' }).click();
  await p.locator('.shelf li').first().waitFor();
  await p.locator('.shelf').getByTitle('Đóng').click();
  await p.getByRole('button', { name: 'Bài sau' }).click();
  await p.reload();
  await p.getByTitle('Bài của tôi').click();
  await capture(p, 'shelf');
  await p.locator('.shelf .name').click();
  await p.locator('.sheet .step button').first().click();
  await p.locator('.sheet .step .katex').first().waitFor();
  assert.match(await p.getByLabel('Đề bài hình học').inputValue(), /trung điểm SC/);
});
await test('Sao lưu rồi khôi phục sang trình duyệt khác', async () => {
  await p.getByTitle('Bài của tôi').click();
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('button', { name: 'Tải bản sao lưu' }).click(),
  ]);
  await file.saveAs('qa/sao-luu.json');
  await p.locator('.shelf').getByTitle('Đóng').click();
  const other = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const q = await other.newPage();
  q.setDefaultTimeout(8000);
  await q.goto(url);
  await q.getByTitle('Bài của tôi').click();
  await q.getByLabel('Tệp sao lưu').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await q.getByText('không phải bản sao lưu').waitFor();
  await q.getByLabel('Tệp sao lưu').setInputFiles('qa/sao-luu.json');
  await Promise.all([q.waitForEvent('load'), q.getByText('Thay bằng tệp này').click()]);
  await q.getByTitle('Bài của tôi').click();
  await q.locator('.shelf .name').getByText('Bài thử').waitFor();
  await other.close();
  fs.rmSync('qa/sao-luu.json');
});
await test('Công cụ lớp: đồng hồ chạy khi đóng bảng, gọi tên không lặp, chia nhóm', async () => {
  await p.keyboard.press('t');
  const box = p.locator('.class-tools');
  await box.getByText('1 phút', { exact: true }).click();
  await box.getByText('Bắt đầu').click();
  await p.waitForTimeout(1300);
  await box.getByTitle('Đóng công cụ lớp').click();
  assert.match(await p.locator('.clock-chip').textContent(), /^00:5\d$/);
  await p.locator('.clock-chip').click();
  await box.getByText('Đặt lại').click();
  await box.getByText('Gọi tên').click();
  await box.locator('textarea').fill('An\nBình\nChi\nDũng\nGiang');
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    await box.getByText('Gọi ngẫu nhiên').click();
    seen.add(await box.locator('.picked').textContent());
  }
  assert.equal(seen.size, 5);
  await box.getByText('Chia nhóm', { exact: true }).first().click();
  await box.getByLabel(/Tối đa/).selectOption('2');
  await box.locator('.primary').click();
  assert.equal(await box.locator('.teams li').count(), 3);
  await capture(p, 'class-tools');
});
await test('Không có lỗi JavaScript', async () => assert.deepEqual(errors, []));
console.log(steps.join('\n'));
await browser.close();
