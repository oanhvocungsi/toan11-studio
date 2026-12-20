import { browser, save, capture } from './browser.mjs';
import assert from 'node:assert/strict';
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [],
  checks = [];
p.on('pageerror', (e) => errors.push(e.message));
p.setDefaultTimeout(4000);
const click = (name) => p.getByRole('button', { name, exact: true }).click();
const title = (t) => p.getByTitle(t, { exact: true }).click();
const find = (s) => p.locator(s);
const nav = (i) => find('nav button').nth(i).click();
const note = (v) => {
  checks.push(v);
  console.log(v);
  save('interactions', { checks, errors });
};
const url = process.env.URL || 'http://127.0.0.1:5174/';
const text = () => find('.problem textarea').inputValue();
async function drag(x, y) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 70, y + 80, { steps: 12 });
  await p.mouse.up();
}
try {
  await p.goto(url);
  await find('.orbit svg').waitFor({ timeout: 20000 });
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Hình học 3D');
  await p.keyboard.press('Enter');
  const before = await find('.orbit circle').first().getAttribute('cx');
  await drag(440, 450);
  assert.notEqual(await find('.orbit circle').first().getAttribute('cx'), before);
  await title('Phóng to');
  assert.match(await find('.zoom').innerText(), /125%/);
  await title('Đặt lại góc nhìn');
  await title('Tùy chỉnh hiển thị');
  await p.getByText('Tên các điểm').click();
  assert.equal(await find('.orbit text').count(), 0);
  await click('Khôi phục mặc định');
  await find('.orbit text').first().waitFor();
  for (const pose of ['top', 'front', 'isometric', 'textbook'])
    await find('.camera select').selectOption(pose);
  const download = p.waitForEvent('download');
  await title('Tải hình SVG');
  assert.ok((await download).suggestedFilename().endsWith('.svg'));
  note('Bàn phím, xoay, thu phóng, đặt lại, 4 góc nhìn, nhãn, tải SVG');
  const count = () => find('.orbit text').count();
  await click('Trung điểm');
  await click('S');
  await click('C');
  assert.equal(await count(), 7);
  await p.keyboard.press('Control+z');
  assert.equal(await count(), 6);
  await p.keyboard.press('Control+y');
  assert.equal(await count(), 7);
  await click('Chia tỉ lệ');
  await click('S');
  await click('D');
  assert.equal(await count(), 8);
  await click('Nối đoạn');
  await click('M');
  await click('N');
  await click('Hạ ⊥ đường');
  await click('O');
  await click('S');
  await click('B');
  assert.equal(await count(), 9);
  await click('Hạ ⊥ mặt');
  await click('A');
  await click('S');
  await click('B');
  await click('C');
  assert.equal(await count(), 10);
  await click('Tô mặt');
  await click('A');
  await click('O');
  await click('C');
  assert.match(await find('.guide').innerText(), /thẳng hàng/);
  await click('S');
  await click('D');
  await click('C');
  await click('Thiết diện');
  await click('A');
  await click('M');
  await click('N');
  await find('.slice input').focus();
  await p.keyboard.press('ArrowRight');
  await title('Đặt lại thiết diện');
  await click('Xong');
  await capture(p, 'constructions');
  await title('Xóa nét dựng');
  assert.equal(await count(), 6);
  note('8 công cụ dựng hình, báo lỗi thẳng hàng, hoàn tác, làm lại, dịch chuyển thiết diện');
  const input = find('.problem textarea');
  const original = await text();
  await title('Xóa đề để nhập bài mới');
  assert(await find('.build').isDisabled());
  await input.fill('Đề không hợp lệ');
  await find('.build').click();
  assert.match(await find('.feedback').innerText(), /giữ lại/);
  await input.fill(
    'Cho hình chóp S.ABCD, SA vuông góc đáy. M là trung điểm SC, nối AM. Dựng thêm đường tròn.'
  );
  await find('.build').click();
  assert.match(await find('.feedback').innerText(), /trung điểm SC/);
  await find('.orbit text').getByText('M', { exact: true }).waitFor();
  for (let i = 0; i < 6; i++) {
    await click('Thư viện bài mẫu');
    await find('.catalog').nth(i).click();
    await click('Dựng hình từ đề');
    await click('Mở tất cả');
    assert.equal(await find('.step button[aria-expanded=true]').count(), 3);
    assert.equal(await find('.katex-error').count(), 0);
    await click('Thu gọn');
  }
  await click('Bài sau');
  assert.equal(await text(), original);
  note('Đề trống, sai, khớp một phần, 6 bài mẫu và 18 bước giải');
  await click('Ghi chú');
  await find('.notes textarea').fill('Góc $pi/2$');
  await click('Thêm dòng');
  await title('Căn bậc hai');
  await p.keyboard.type('3');
  assert.match(await find('.notes textarea').inputValue(), /sqrt\{3\}/);
  await title('Thu gọn bảng bên');
  await title('Mở bảng bên');
  await click('Ghi chú');
  assert.equal(await find('.note-row').count(), 2);
  await title('Bút chú thích (P)');
  await drag(360, 420);
  await p.waitForTimeout(80);
  const hasInk = () =>
    find('.scene canvas').evaluate((c) =>
      c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.some((v) => v)
    );
  assert(await hasInk());
  await title('Xóa mực chú thích (C)');
  await p.waitForTimeout(80);
  assert(!(await hasInk()));
  await title('Laser (L)');
  await drag(460, 320);
  assert(await hasInk());
  await p.keyboard.press('Escape');
  note('Ghi chú, ký hiệu, ẩn và hiện bảng, bút, xóa mực, laser');
  await nav(1);
  await click('Tam giác');
  await title('Hoàn tác nét vừa vẽ');
  await title('Làm lại nét vẽ');
  await drag(460, 450);
  await nav(2);
  await p.locator('.trig-studio').getByRole('button', { name: /^90°/ }).first().click();
  assert.match(await find('.trig-studio').innerText(), /KXĐ/);
  await click('sin(x) = m');
  await find('.trig-studio .katex').waitFor();
  await click('√3/2');
  await capture(p, 'trig-solved');
  await nav(3);
  const expr = find('.graph-studio input[type=text]');
  await expr.fill('t+2');
  await p.getByText(/Chỉ dùng biến/).waitFor();
  await click('Tiệm cận đứng');
  assert.match(await find('.results').innerText(), /∞/);
  await click('Tiếp tuyến bậc 3');
  assert.match(await find('.results').innerText(), /1.32/);
  await find('.quick input').fill('sin(x)/x');
  await click('Mở trong Đồ thị');
  assert.equal(await expr.inputValue(), 'sin(x)/x');
  note('Bảng vẽ, hoàn tác và làm lại, nghiệm lượng giác, nhập lỗi, tiệm cận, tiếp tuyến, chuyển hàm số');
  await nav(6);
  assert(await find('.exercise .primary').isDisabled());
  await find('.choices button').nth(1).click();
  await click('Kiểm tra');
  await p.reload();
  await nav(6);
  assert.match(await find('.exercise').innerText(), /Chính xác/);
  for (let i = 0; i < 8; i++) {
    await find('.topics button').nth(i).click();
    for (let j = 0; j < 3; j++) {
      if (i + j !== 0) {
        await find('.choices button').first().click();
        await click('Kiểm tra');
      }
      assert.equal(await find('.choices button.correct').count(), 1);
      assert.equal(await find('.exercise .katex-error').count(), 0);
      await find('.exercise .primary').click();
    }
    assert.equal(await find('.review').count(), 3);
  }
  await click('Làm lại');
  await nav(1);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('toan11.v2.sketch')).length), 2);
  await nav(0);
  await click('Ghi chú');
  assert.equal(await find('.note-row').count(), 2);
  note('Khôi phục sau tải lại, kiểm tra 24 câu, tổng kết 8 chủ đề, làm lại');
  await title('Trình chiếu (F)');
  await p.waitForTimeout(350);
  assert.equal(await find('.sheet').count(), 0);
  await click('Thoát');
  await p.waitForTimeout(200);
  await p.evaluate(() => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('denied'));
  });
  await title('Trình chiếu (F)');
  await click('Thoát');
  note('Trình chiếu, thoát và dự phòng khi quyền toàn màn hình bị từ chối');
  await p.setViewportSize({ width: 375, height: 812 });
  await click('Trung điểm');
  await click('S');
  await click('D');
  assert.equal(await count(), 7);
  await click('Xong');
  await p.reload();
  await find('.orbit text').nth(6).waitFor();
  assert.equal(errors.length, 0, errors.join(','));
  note('Dựng hình trên màn hình nhỏ, tải lại và giữ hình');
} catch (e) {
  await capture(p, 'failed');
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
