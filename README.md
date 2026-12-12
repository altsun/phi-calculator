# Phi · Máy tính khoa học / Scientific calculator

Phi là máy tính web lấy cảm hứng từ thao tác nhập biểu thức của Calculator #,
không liên kết với nhà phát triển app gốc. Dùng trên iPhone hoặc desktop,
với hai theme Sáng và Carbon. Không cần tài khoản, không backend, không
gửi biểu thức. Lịch sử 50 dòng và theme nằm trong bộ nhớ trình duyệt.

- **Máy tính:** biểu thức chỉnh sửa được, phân số chính xác, góc DEG/RAD,
  lượng giác, log, căn, lũy thừa, giai thừa và Ans.
- **Đại số:** đa thức hữu tỉ một biến x (đến bậc 12), khai triển, rút gọn,
  tách nhân tử tuyến tính hữu tỉ khi tìm được, giải bậc 1–2 trong tập số thực.
- **Đồ thị:** tối đa bốn hàm 2D trên cùng hệ trục, góc radian, kéo/zoom,
  tìm nghiệm và giao điểm gần đúng trong vùng nhìn.
- Đồ thị dùng lấy mẫu, có thể bỏ sót nghiệm rất gần nhau hoặc ngoài vùng
  nhìn. Không dùng đồ thị để chứng minh số nghiệm, không phải CAS tổng quát.

**English.** Independent browser-only calculator inspired by the workflow
of Calculator #, not affiliated with its developer. Includes scientific
expressions, exact fractions, real linear/quadratic solutions, rational
polynomial operations and up to four 2D plots. Numeric graph roots and
intersections are approximate and limited to the current viewport;
the sampler is not a completeness proof. History and theme stay in local
browser storage.

## Run / Chạy

- Website: https://altsun.github.io/phi-calculator/
- Local: `python3 -m http.server 8042 --directory docs`, then open
  `http://127.0.0.1:8042/`.
- Verification: `node verification/check.mjs`.

### Bounded verification / Kiểm chứng hữu hạn

The verifier checks 1,600 combinations of exact rational operations against
cross-multiplied integer invariants (including zero denominator rejection),
plus parser precedence, exact algebra and numeric graph examples, and three
intentionally wrong expectations. Numerical checks include an isolated
tangent root and rejection of a pole in the selected examples. This is not
a proof for all real functions, browser engines or all input lengths.

Bộ kiểm chứng dùng 1.600 trường hợp số hữu tỉ với đối chứng nhân chéo,
có kiểm tra ưu tiên toán tử, đại số, ví dụ đồ thị và ba đối chứng sai.
Đây không phải chứng minh tổng quát cho mọi hàm thực hoặc trình duyệt.
