# Thư mục chứa Hình ảnh thật cho phần Reading (Part 6–7)

Hệ thống **không tự sinh hình minh họa giả lập** cho các bài đọc TOEIC có hình ảnh.  
Bạn đặt trực tiếp ảnh chụp / scan đề thật vào thư mục này:

```
frontend/public/media/images/reading/
```

## Định dạng khuyên dùng
- Ảnh raster thật: `.jpg`, `.jpeg`, `.png`, `.webp`
- Độ phân giải rõ chữ (tối thiểu chiều ngang ~1000–1600px để thí sinh đọc dễ dàng trên giao diện Split-Screen và chế độ Phóng to).

## Cách gắn vào file JSON đề thi (`/admin/exams` hoặc `frontend/src/server/data/*.json`)

1. **Một hình ảnh (Single-passage / Biểu mẫu / Hóa đơn):**
   ```json
   {
     "key": "p7-g1",
     "partNumber": 7,
     "passageHtml": null,
     "imageFile": "images/reading/part7-test01-notice.jpg",
     "questions": [ ... ]
   }
   ```

2. **Nhiều hình ảnh (Double / Triple Passage Part 7 — ví dụ 1 Email + 1 Lịch trình/Hóa đơn):**
   ```json
   {
     "key": "p7-g2",
     "partNumber": 7,
     "passageHtml": null,
     "imageFiles": [
       "images/reading/part7-test01-email.jpg",
       "images/reading/part7-test01-schedule.png"
     ],
     "questions": [ ... ]
   }
   ```

> **Lưu ý:** Ở các câu Reading (Part 5–7), `ExamMediaImage` chỉ hiển thị ảnh thật (`.jpg`, `.png`, `.webp`) và tự động chặn ảnh `.svg` tự sinh. Khi hiển thị, học viên có thể bấm vào ảnh để phóng to xem chi tiết.
