# Tài Liệu Yêu Cầu

## Giới Thiệu

Ứng dụng **Student Rental Finder** là nền tảng tìm phòng trọ dành riêng cho sinh viên, giải quyết bài toán tìm kiếm thông tin phòng trọ kém hiệu quả hiện nay (chủ yếu qua Facebook với thông tin thiếu đầy đủ và không được xác thực). Ứng dụng cho phép chủ trọ đăng tin theo biểu mẫu chuẩn hóa, sinh viên tìm kiếm và lọc phòng theo nhu cầu, xem thông tin chi tiết đã được xác thực (hình ảnh, video thực tế, chi phí, tình trạng phòng), đọc đánh giá từ người từng lưu trú, và liên hệ trực tiếp với chủ trọ — tất cả trong một quy trình liền mạch, giúp tiết kiệm thời gian và giảm áp lực tâm lý cho sinh viên.

---

## Bảng Thuật Ngữ

- **Hệ_Thống**: Ứng dụng Student Rental Finder (bao gồm cả giao diện người dùng và backend).
- **Sinh_Viên**: Người dùng đã đăng ký tài khoản với vai trò tìm kiếm phòng trọ.
- **Chủ_Trọ**: Người dùng đã đăng ký tài khoản với vai trò đăng tin cho thuê phòng trọ.
- **Tin_Trọ**: Bài đăng thông tin về một phòng hoặc nhà trọ do Chủ_Trọ tạo ra theo biểu mẫu chuẩn.
- **Biểu_Mẫu_Đăng_Tin**: Mẫu nhập liệu chuẩn hóa bao gồm các trường bắt buộc và tùy chọn để tạo Tin_Trọ.
- **Bộ_Lọc**: Tập hợp các tiêu chí tìm kiếm mà Sinh_Viên áp dụng để thu hẹp danh sách Tin_Trọ.
- **Đánh_Giá**: Nhận xét và điểm số do người dùng từng lưu trú tại phòng trọ đó gửi lên.
- **Xác_Thực_Tài_Khoản**: Quy trình kiểm tra danh tính người dùng (Sinh_Viên hoặc Chủ_Trọ) trước khi cấp quyền sử dụng đầy đủ tính năng.
- **Trạng_Thái_Phòng**: Thông tin cho biết phòng trọ hiện còn trống hay đã được thuê.
- **Kênh_Liên_Lạc**: Phương thức liên hệ giữa Sinh_Viên và Chủ_Trọ được cung cấp trong Tin_Trọ (số điện thoại, Zalo, v.v.).
- **Lịch_Hẹn_Xem_Trọ**: Yêu cầu đặt lịch do Sinh_Viên tạo ra để đến xem trực tiếp một Tin_Trọ, được Chủ_Trọ xác nhận hoặc từ chối.
- **Trạng_Thái_Lịch_Hẹn**: Trạng thái hiện tại của Lịch_Hẹn_Xem_Trọ (Chờ xác nhận / Đã xác nhận / Đã từ chối / Đã hoàn thành).

---

## Yêu Cầu

### Yêu Cầu 1: Quản Lý Tài Khoản Người Dùng

**User Story:** Là một người dùng mới, tôi muốn đăng ký và đăng nhập vào ứng dụng, để có thể sử dụng đầy đủ các tính năng phù hợp với vai trò của mình (Sinh_Viên hoặc Chủ_Trọ).

#### Tiêu Chí Chấp Nhận

1. THE Hệ_Thống SHALL cung cấp chức năng đăng ký tài khoản với hai vai trò: Sinh_Viên và Chủ_Trọ.
2. WHEN người dùng gửi biểu mẫu đăng ký với đầy đủ thông tin hợp lệ (email, mật khẩu, họ tên, số điện thoại, vai trò), THE Hệ_Thống SHALL tạo tài khoản và gửi email xác nhận trong vòng 60 giây.
3. IF người dùng gửi biểu mẫu đăng ký với email đã tồn tại trong hệ thống, THEN THE Hệ_Thống SHALL hiển thị thông báo lỗi "Email đã được sử dụng" và giữ nguyên các trường dữ liệu đã nhập.
4. IF người dùng gửi biểu mẫu đăng ký với mật khẩu ít hơn 8 ký tự, THEN THE Hệ_Thống SHALL hiển thị thông báo lỗi "Mật khẩu phải có ít nhất 8 ký tự" trước khi gửi yêu cầu lên máy chủ.
5. WHEN người dùng đăng nhập với email và mật khẩu hợp lệ, THE Hệ_Thống SHALL xác thực thông tin đăng nhập và chuyển hướng người dùng đến trang chủ trong vòng 3 giây.
6. IF người dùng đăng nhập với mật khẩu sai từ 5 lần trở lên liên tiếp, THEN THE Hệ_Thống SHALL khóa tài khoản tạm thời trong 15 phút và hiển thị thông báo thời gian chờ.
7. WHEN người dùng yêu cầu đặt lại mật khẩu bằng email đã đăng ký, THE Hệ_Thống SHALL gửi liên kết đặt lại mật khẩu có hiệu lực trong 30 phút đến email đó.

---

### Yêu Cầu 2: Đăng Tin Trọ Theo Biểu Mẫu Chuẩn

**User Story:** Là một Chủ_Trọ, tôi muốn đăng tin phòng trọ theo biểu mẫu có sẵn, để thông tin được trình bày đầy đủ, chuẩn hóa và dễ dàng tiếp cận bởi Sinh_Viên đang tìm kiếm.

#### Tiêu Chí Chấp Nhận

1. THE Hệ_Thống SHALL cung cấp Biểu_Mẫu_Đăng_Tin với các trường bắt buộc: tiêu đề, địa chỉ đầy đủ, giá thuê hàng tháng (VNĐ), diện tích (m²), số lượng phòng còn trống, danh sách tiện ích, và ít nhất 3 ảnh thực tế.
2. THE Hệ_Thống SHALL cung cấp Biểu_Mẫu_Đăng_Tin với các trường tùy chọn: video thực tế (tối đa 2 phút), chi phí điện nước, nội quy nhà trọ, và thông tin giao thông gần nhất.
3. WHEN Chủ_Trọ tải lên ảnh, THE Hệ_Thống SHALL chấp nhận các định dạng JPG, PNG, WEBP với kích thước tối đa 10MB mỗi ảnh và tối đa 20 ảnh mỗi Tin_Trọ.
4. WHEN Chủ_Trọ tải lên video, THE Hệ_Thống SHALL chấp nhận định dạng MP4, MOV với kích thước tối đa 200MB và thời lượng tối đa 120 giây.
5. IF Chủ_Trọ gửi Biểu_Mẫu_Đăng_Tin thiếu một hoặc nhiều trường bắt buộc, THEN THE Hệ_Thống SHALL làm nổi bật các trường còn thiếu và hiển thị thông báo lỗi tương ứng mà không xóa dữ liệu đã nhập.
6. WHEN Chủ_Trọ gửi Biểu_Mẫu_Đăng_Tin hợp lệ, THE Hệ_Thống SHALL lưu Tin_Trọ với trạng thái "Chờ duyệt" và hiển thị thông báo xác nhận cho Chủ_Trọ trong vòng 5 giây.
7. WHEN Tin_Trọ được quản trị viên phê duyệt, THE Hệ_Thống SHALL chuyển Tin_Trọ sang trạng thái "Đang hiển thị" và gửi thông báo đến Chủ_Trọ.
8. WHILE Tin_Trọ đang ở trạng thái "Đang hiển thị", THE Hệ_Thống SHALL cho phép Chủ_Trọ cập nhật Trạng_Thái_Phòng (còn trống / đã thuê) mà không cần phê duyệt lại.
9. WHEN Chủ_Trọ cập nhật thông tin khác của Tin_Trọ (ngoài Trạng_Thái_Phòng), THE Hệ_Thống SHALL chuyển Tin_Trọ về trạng thái "Chờ duyệt" và ẩn Tin_Trọ khỏi kết quả tìm kiếm cho đến khi được phê duyệt lại.

---

### Yêu Cầu 3: Xem Thông Tin Chi Tiết Nhà Trọ

**User Story:** Là một Sinh_Viên, tôi muốn xem đầy đủ thông tin chi tiết về một phòng trọ, để đánh giá sự phù hợp trước khi quyết định liên hệ hoặc đến xem trực tiếp.

#### Tiêu Chí Chấp Nhận

1. WHEN Sinh_Viên truy cập trang chi tiết của một Tin_Trọ, THE Hệ_Thống SHALL hiển thị đầy đủ: tiêu đề, địa chỉ, giá thuê, diện tích, Trạng_Thái_Phòng, danh sách tiện ích, toàn bộ ảnh và video (nếu có), Kênh_Liên_Lạc của Chủ_Trọ, và danh sách Đánh_Giá.
2. THE Hệ_Thống SHALL hiển thị bản đồ tương tác với vị trí của nhà trọ trên trang chi tiết Tin_Trọ.
3. WHEN Sinh_Viên nhấn vào ảnh trong trang chi tiết, THE Hệ_Thống SHALL mở chế độ xem toàn màn hình với khả năng chuyển qua lại giữa các ảnh.
4. THE Hệ_Thống SHALL hiển thị Trạng_Thái_Phòng (còn trống / đã thuê) một cách nổi bật trên trang chi tiết Tin_Trọ.
5. WHEN Sinh_Viên nhấn vào Kênh_Liên_Lạc, THE Hệ_Thống SHALL mở ứng dụng tương ứng (điện thoại, Zalo, v.v.) hoặc sao chép thông tin liên lạc vào clipboard.
6. THE Hệ_Thống SHALL hiển thị thời gian đăng tin và thời gian cập nhật gần nhất trên trang chi tiết Tin_Trọ.
7. WHEN Sinh_Viên đã đăng nhập và xem trang chi tiết Tin_Trọ, THE Hệ_Thống SHALL cho phép Sinh_Viên lưu Tin_Trọ vào danh sách yêu thích.

---

### Yêu Cầu 4: Lọc và Tìm Kiếm Tin Trọ

**User Story:** Là một Sinh_Viên, tôi muốn lọc danh sách phòng trọ theo các tiêu chí phù hợp với nhu cầu của mình, để nhanh chóng tìm được các lựa chọn phù hợp mà không phải xem qua toàn bộ danh sách.

#### Tiêu Chí Chấp Nhận

1. THE Hệ_Thống SHALL cung cấp Bộ_Lọc với các tiêu chí: khoảng giá thuê (VNĐ/tháng), khu vực / quận / thành phố, diện tích tối thiểu (m²), danh sách tiện ích mong muốn, và Trạng_Thái_Phòng.
2. WHEN Sinh_Viên áp dụng Bộ_Lọc, THE Hệ_Thống SHALL cập nhật danh sách kết quả trong vòng 2 giây và hiển thị số lượng kết quả tìm thấy.
3. THE Hệ_Thống SHALL cho phép Sinh_Viên sắp xếp kết quả theo: giá tăng dần, giá giảm dần, mới nhất, và diện tích lớn nhất.
4. WHEN Sinh_Viên nhập từ khóa vào ô tìm kiếm, THE Hệ_Thống SHALL tìm kiếm trong tiêu đề và địa chỉ của Tin_Trọ và hiển thị kết quả phù hợp trong vòng 2 giây.
5. IF Bộ_Lọc không tìm thấy Tin_Trọ nào phù hợp, THEN THE Hệ_Thống SHALL hiển thị thông báo "Không tìm thấy kết quả phù hợp" và gợi ý Sinh_Viên điều chỉnh tiêu chí lọc.
6. THE Hệ_Thống SHALL cho phép Sinh_Viên đặt lại toàn bộ Bộ_Lọc về trạng thái mặc định bằng một thao tác duy nhất.
7. WHILE Sinh_Viên đang xem danh sách kết quả, THE Hệ_Thống SHALL chỉ hiển thị các Tin_Trọ có trạng thái "Đang hiển thị".

---

### Yêu Cầu 5: Đánh Giá Phòng Trọ

**User Story:** Là một Sinh_Viên từng lưu trú tại một phòng trọ, tôi muốn gửi đánh giá về phòng trọ đó, để giúp các Sinh_Viên khác có thêm thông tin thực tế khi đưa ra quyết định.

#### Tiêu Chí Chấp Nhận

1. WHEN Sinh_Viên đã đăng nhập và truy cập trang chi tiết Tin_Trọ, THE Hệ_Thống SHALL hiển thị tùy chọn gửi Đánh_Giá.
2. IF Sinh_Viên chưa có Lịch_Hẹn_Xem_Trọ với Trạng_Thái_Lịch_Hẹn "Đã hoàn thành" cho Tin_Trọ đó, THEN THE Hệ_Thống SHALL từ chối cho phép gửi Đánh_Giá và hiển thị thông báo "Bạn cần đến xem trọ trực tiếp qua tính năng Đặt Lịch Xem Trọ trước khi có thể gửi đánh giá".
3. THE Hệ_Thống SHALL yêu cầu Đánh_Giá bao gồm: điểm số tổng thể (thang 1–5 sao), và nội dung nhận xét tối thiểu 20 ký tự.
4. THE Hệ_Thống SHALL cho phép Đánh_Giá bao gồm tùy chọn: điểm số theo từng tiêu chí (vệ sinh, an ninh, chủ trọ, vị trí), tối đa 5 ảnh thực tế, và tối đa 1 video (định dạng MP4/MOV, kích thước tối đa 200MB, thời lượng tối đa 120 giây).
5. IF Sinh_Viên gửi Đánh_Giá với nội dung nhận xét ít hơn 20 ký tự, THEN THE Hệ_Thống SHALL hiển thị thông báo lỗi "Nhận xét phải có ít nhất 20 ký tự" và giữ nguyên nội dung đã nhập.
6. WHEN Sinh_Viên gửi Đánh_Giá hợp lệ, THE Hệ_Thống SHALL lưu Đánh_Giá và hiển thị ngay trên trang chi tiết Tin_Trọ trong vòng 5 giây.
7. THE Hệ_Thống SHALL tính toán và hiển thị điểm trung bình tổng thể của Tin_Trọ dựa trên tất cả các Đánh_Giá hiện có.
8. WHEN Chủ_Trọ xem trang chi tiết Tin_Trọ của mình, THE Hệ_Thống SHALL cho phép Chủ_Trọ phản hồi từng Đánh_Giá một lần duy nhất.
9. IF Đánh_Giá bị báo cáo vi phạm bởi ít nhất 3 người dùng khác nhau, THEN THE Hệ_Thống SHALL ẩn Đánh_Giá đó và chuyển đến hàng đợi kiểm duyệt của quản trị viên.

---

### Yêu Cầu 6: Đặt Lịch Xem Trọ

**User Story:** Là một Sinh_Viên quan tâm đến một phòng trọ, tôi muốn đặt lịch hẹn xem trọ trực tiếp qua ứng dụng, để Chủ_Trọ biết tôi sẽ đến và tôi có bằng chứng đã đến xem để có thể viết đánh giá sau này.

#### Tiêu Chí Chấp Nhận

1. WHEN Sinh_Viên đã đăng nhập và truy cập trang chi tiết Tin_Trọ, THE Hệ_Thống SHALL cho phép Sinh_Viên tạo Lịch_Hẹn_Xem_Trọ bằng cách chọn ngày và giờ mong muốn.
2. WHEN Sinh_Viên gửi yêu cầu đặt lịch, THE Hệ_Thống SHALL tạo Lịch_Hẹn_Xem_Trọ với Trạng_Thái_Lịch_Hẹn "Chờ xác nhận" và gửi thông báo đến Chủ_Trọ trong vòng 5 phút.
3. WHEN Chủ_Trọ nhận được thông báo, THE Hệ_Thống SHALL cho phép Chủ_Trọ xác nhận hoặc từ chối Lịch_Hẹn_Xem_Trọ.
4. WHEN Chủ_Trọ xác nhận Lịch_Hẹn_Xem_Trọ, THE Hệ_Thống SHALL cập nhật Trạng_Thái_Lịch_Hẹn thành "Đã xác nhận" và gửi thông báo xác nhận kèm Kênh_Liên_Lạc của Chủ_Trọ đến Sinh_Viên trong vòng 5 phút.
5. WHEN Chủ_Trọ từ chối Lịch_Hẹn_Xem_Trọ, THE Hệ_Thống SHALL cập nhật Trạng_Thái_Lịch_Hẹn thành "Đã từ chối" và gửi thông báo đến Sinh_Viên trong vòng 5 phút.
6. WHEN ngày và giờ của Lịch_Hẹn_Xem_Trọ đã qua, THE Hệ_Thống SHALL tự động cập nhật Trạng_Thái_Lịch_Hẹn thành "Đã hoàn thành" trong vòng 10 phút sau giờ hẹn.
7. IF Sinh_Viên hoặc Chủ_Trọ yêu cầu hủy Lịch_Hẹn_Xem_Trọ ít hơn 2 tiếng trước giờ hẹn, THEN THE Hệ_Thống SHALL từ chối yêu cầu hủy và hiển thị thông báo "Chỉ có thể hủy lịch hẹn trước ít nhất 2 tiếng".
8. WHEN Sinh_Viên hoặc Chủ_Trọ hủy Lịch_Hẹn_Xem_Trọ trước ít nhất 2 tiếng so với giờ hẹn, THE Hệ_Thống SHALL cập nhật Trạng_Thái_Lịch_Hẹn thành "Đã từ chối" và gửi thông báo đến bên còn lại trong vòng 5 phút.
9. WHEN còn 24 tiếng và còn 1 tiếng trước giờ hẹn của Lịch_Hẹn_Xem_Trọ có Trạng_Thái_Lịch_Hẹn "Đã xác nhận", THE Hệ_Thống SHALL gửi thông báo nhắc nhở đến cả Sinh_Viên và Chủ_Trọ.
10. WHEN Sinh_Viên đã đăng nhập truy cập trang lịch sử lịch hẹn, THE Hệ_Thống SHALL hiển thị danh sách tất cả Lịch_Hẹn_Xem_Trọ của Sinh_Viên đó kèm Trạng_Thái_Lịch_Hẹn hiện tại.

---

### Yêu Cầu 7: Quản Lý Tin Đăng Của Chủ Trọ

**User Story:** Là một Chủ_Trọ, tôi muốn quản lý tất cả các Tin_Trọ của mình trong một nơi, để dễ dàng theo dõi, cập nhật và kiểm soát thông tin đang hiển thị với Sinh_Viên.

#### Tiêu Chí Chấp Nhận

1. THE Hệ_Thống SHALL cung cấp trang quản lý tin đăng cho Chủ_Trọ, hiển thị danh sách tất cả Tin_Trọ của Chủ_Trọ đó kèm trạng thái hiện tại.
2. WHEN Chủ_Trọ yêu cầu xóa một Tin_Trọ, THE Hệ_Thống SHALL hiển thị hộp thoại xác nhận trước khi thực hiện xóa.
3. WHEN Chủ_Trọ xác nhận xóa Tin_Trọ, THE Hệ_Thống SHALL xóa Tin_Trọ khỏi kết quả tìm kiếm trong vòng 10 giây và lưu trữ dữ liệu trong 30 ngày trước khi xóa vĩnh viễn.
4. THE Hệ_Thống SHALL hiển thị thống kê cho mỗi Tin_Trọ: số lượt xem, số lượt xem Kênh_Liên_Lạc, và số Đánh_Giá nhận được.
5. WHEN Chủ_Trọ gia hạn Tin_Trọ sắp hết hạn (còn dưới 7 ngày), THE Hệ_Thống SHALL gia hạn thêm 30 ngày mà không cần phê duyệt lại.

---

### Yêu Cầu 8: Thông Báo và Nhắc Nhở

**User Story:** Là một người dùng, tôi muốn nhận thông báo kịp thời về các sự kiện liên quan đến tôi, để không bỏ lỡ thông tin quan trọng.

#### Tiêu Chí Chấp Nhận

1. WHEN Tin_Trọ của Chủ_Trọ được phê duyệt hoặc bị từ chối, THE Hệ_Thống SHALL gửi thông báo đẩy (push notification) và email đến Chủ_Trọ trong vòng 5 phút.
2. WHEN Tin_Trọ của Chủ_Trọ còn 7 ngày trước khi hết hạn, THE Hệ_Thống SHALL gửi thông báo nhắc nhở đến Chủ_Trọ.
3. WHEN Tin_Trọ trong danh sách yêu thích của Sinh_Viên thay đổi Trạng_Thái_Phòng, THE Hệ_Thống SHALL gửi thông báo đẩy đến Sinh_Viên đó trong vòng 10 phút.
4. WHERE người dùng đã bật thông báo đẩy trên thiết bị, THE Hệ_Thống SHALL gửi thông báo đẩy cho tất cả các sự kiện liên quan.
5. THE Hệ_Thống SHALL cho phép người dùng tùy chỉnh loại thông báo muốn nhận trong phần cài đặt tài khoản.
