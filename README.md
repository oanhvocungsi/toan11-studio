# Toán 11 Studio

Ứng dụng Vite + React cho giáo viên và học sinh. Mở `Toan11-Studio.html` bằng Chrome hoặc Edge để dùng trực tiếp nếu đã có bản ngoại tuyến. Bản HTML tự chứa cả mã, công thức và phông chữ.

## Dùng trên lớp

1. Chọn **Hình học 3D → Thư viện bài mẫu**. Mở từng bước giải để xem phần hình liên quan. Chọn công cụ phía dưới rồi chạm lần lượt các điểm. Kéo để xoay và dùng hai ngón để thu phóng.
2. Khi nhập đề, ghi rõ tên khối và các điểm theo đúng mẫu. Thử “Cho hình chóp S.ABCD có SA vuông góc đáy. M là trung điểm SC, nối AM.” Bấm **Dựng hình từ đề** rồi đối chiếu phần nhận diện. Ứng dụng không tự giải đề tự do.
3. Dùng **Ghi chú** để soạn công thức giữa hai dấu $. Ví dụ `$SA vuong (ABCD)$` và `$can(3)/2$`. Có thể tải hình SVG, bản vẽ PNG hoặc ghi chú TXT từ bảng tương ứng.
4. **Đồ thị** chấp nhận biến x và tham số m. Ví dụ `(x^2-4)/(x-2)`, `sin(x)/x`, `x^3-3x+m`. Dùng số gần đúng để quan sát trước khi chứng minh.
5. Trong **Luyện tập**, chọn chủ đề, chọn đáp án và bấm **Kiểm tra**. Tiến độ lưu riêng cho từng chủ đề trên trình duyệt hiện tại.

## Xoay 3D ngay trên Bảng vẽ

1. Mở **Bảng vẽ → Xoay 3D**, kéo bằng chuột hoặc bằng một ngón tay. Chọn **Chính diện**, **Góc xiên** hoặc **Nhìn cạnh** để so sánh. Trên bảng trống, bấm **Thử hai đoạn chéo nhau**.
2. Các nét vẽ cũ nằm ở z = 0. Khi chưa chọn nét, dùng **− / +** bên cạnh **Mặt vẽ** để đổi độ sâu cho nét sắp vẽ. Mỗi bước tương ứng với một ô. Khi chọn nét, hai nút này hạ hoặc nâng hình chứa nét. Dùng **Nối đoạn** để nối hai điểm ở hai mức z khác nhau.
3. Ở ví dụ trên, chọn CD và hạ hai ô. I xuất hiện khi CD về cùng mặt phẳng với AB. Hoàn tác một lần để xem hai đoạn chéo nhau. Khoảng ngắt trên nét xa cho biết hai đoạn chỉ chồng hình khi nhìn từ góc hiện tại.
4. **Về 2D** giữ nguyên độ sâu đã đặt. Nét mới trên bảng phẳng ở z = 0. Nét có sẵn không thể hiện ý định về chiều sâu nếu chưa được đặt ở các mức z khác nhau. Khi nhiều đỉnh trùng hình chiếu, hãy xoay sang góc xiên để chọn rõ từng đỉnh.

## Dựng và sửa hình

- Trong **Hình học 3D**, chọn khối chóp đáy bình hành, xóa nét dựng mẫu rồi nối AC và BD. Điểm I xuất hiện ngay và dùng được để nối SI. Khi tô hai mặt (SAC) và (SBD), bảng hiện phần giao tuyến nằm trong khối. Hai đoạn chéo nhau trong không gian không tạo điểm dù hình chiếu cắt nhau.
- Chạm trực tiếp vào đoạn hoặc tìm theo tên ở **Chọn đoạn**. Có thể đổi màu, đổi nét đứt, lấy trung điểm, chia theo tỉ lệ hoặc xóa. Cạnh của khối và đường phụ có sẵn dùng nút ẩn. Mở **Tùy chỉnh hiển thị** để hiện lại. Chọn đoạn AB rồi chọn 1/3 sẽ đặt điểm M với AM/AB = 1/3. Để đổi chiều, dùng **Chia tỉ lệ** rồi chọn B trước A.
- **Bảng vẽ** mặc định căn nét thẳng và các hình nhận dạng được vào lưới. Nét tự do giữ đường đi của bút. Dùng **Nối đoạn** để chạm hai đầu hoặc kéo từ điểm đầu đến điểm cuối. Các giao điểm và điểm có sẵn được ưu tiên khi bắt điểm gần lưới.
- Dùng **Chọn đoạn** để sửa riêng một cạnh và kéo để di chuyển hình chứa cạnh. **Xoay hình** cho phép xoay bằng tay hoặc theo bước 90°. Chọn **Cả bảng** nếu muốn tất cả hình và đoạn rời xoay cùng nhau. **Hạ ⊥ đường** nhận một điểm, sau đó một đoạn hoặc hai điểm trên đường thẳng.
- Chọn **Bảng vẽ → Đề 3D → Công thức** để chèn ký hiệu tại con trỏ. Thử “Hình chóp S.ABCD. I = AC ∩ BD. Nối SI.” rồi bấm **Dựng hình từ đề**. Bảng vẽ phẳng vẫn được giữ khi chuyển sang hình 3D. Trong **Ghi chú**, các mẫu hình học được chèn dưới dạng LaTeX.

P bật bút, L bật laser, C xóa mực tạm, F trình chiếu, Esc thoát, Ctrl+Z/Y hoàn tác và làm lại trên cả hai bảng. Delete xóa hoặc ẩn đoạn đang chọn. Mở nút dấu hỏi để xem lại.

## Công cụ dạy học

- **Dãy số**: cấp số cộng, cấp số nhân, dãy theo công thức và dãy truy hồi. Có biểu đồ, bảng uₙ và Sₙ, lời giải thay số mở từng bước, tìm vị trí của một số hạng. Nhập được `1/2` và `0,5`.
- **Thống kê**: sửa bảng tần số hoặc dán số liệu thô để ghép nhóm. Tính số trung bình, trung vị, tứ phân vị, mốt theo công thức SGK và hiện từng bước thay số.
- **Phiếu bài**: sinh câu trắc nghiệm theo tám chủ đề, trộn tối đa bốn mã đề, in hoặc lưu PDF kèm đáp án. Nên đọc lại phiếu trước khi phát.
- **Bài của tôi**: lưu đề, hình và lời giải tự soạn. Tải bản sao lưu để chuyển máy. Danh sách lớp nằm trong bản sao lưu, không gửi lên máy chủ.
- **Công cụ lớp** (phím T): đồng hồ đếm ngược, gọi tên ngẫu nhiên không lặp, chia nhóm.
- Khi trình chiếu hình 3D, dùng phím ← → để lùi hoặc mở bước giải.

## Phát triển và kiểm tra

Dùng Node.js 24 và npm. Cài thư viện bằng `npm ci`. Chạy `npm run dev` rồi mở [bảng dạy](http://127.0.0.1:5174/). Dữ liệu người dùng chỉ nằm trong trình duyệt.

- `npm test` chạy kiểm thử Vitest.
- `npm run build` kiểm tra TypeScript và tạo thư mục tĩnh `dist`.
- `npm run offline` tạo lại `Toan11-Studio.html` ở thư mục gốc.
- Khi máy chủ phát triển đang chạy, `npm run qa` chạy Playwright và axe. Có thể đặt biến môi trường URL để chọn máy chủ thử nghiệm khác. Cần Chrome hoặc Chromium của Playwright.
- `node qa/final.mjs` kiểm tra thêm chế độ tối, cảm ứng và lúc tải. `node qa/baseline.mjs` chỉ đọc trang gốc để chụp ảnh đối chiếu. Không chạy kịch bản ghi dữ liệu với máy chủ thật.
- [Bảng điểm và giới hạn](DANH-GIA.md) liên kết tới ảnh và kết quả trong `qa`. Ảnh và kết quả cục bộ được bỏ qua khi commit.

Vercel dùng lệnh dựng `npm run build`, thư mục xuất `dist`. Không cần biến môi trường hay dịch vụ lưu trữ ngoài.
