# ToeicPulse — Nền tảng Luyện thi TOEIC Cá nhân hóa theo Điểm mù (Weakness-First)

Triển khai theo tài liệu kế hoạch `Ke_Hoach_Phat_Trien_ToeicPulse.docx` (Giai đoạn 1 MVP + Giai đoạn 2 Lõi AI & Cá nhân hóa).

## Kiến trúc hệ thống

- **`frontend/`**: Next.js 15 (App Router, TypeScript, Tailwind CSS, Zustand, TanStack Query, Recharts, PWA) — cổng `3000`.
- **`backend/`**: ASP.NET Core 8 (`net8.0`, EF Core SQLite/PostgreSQL, Memory/Redis Cache, JWT + Refresh Token, Signed Media URLs) — cổng `5000`.
- **`ai-service/`**: Python FastAPI + Pydantic v2 AI Sidecar (AI Mistake Analyzer + IRT Placement + Vocab Lookup, hỗ trợ Gemini Flash / OpenAI hoặc chế độ rule-based offline) — cổng `8001`.
- **`content/`**: Bộ sinh đề mẫu gốc an toàn bản quyền (`TP-MINI-01`, `TP-MINI-02`, mỗi đề 36 câu đủ 7 Part) kèm script tạo ảnh SVG và audio WAV qua Windows SAPI TTS (`build_exams.py`, `generate_assets.py`).

## Chạy nhanh tại máy (Windows PowerShell)

Yêu cầu: Node.js 20+, .NET 8 SDK, Python 3.11+.

```powershell
.\scripts\dev.ps1
```

Mở trình duyệt tại: **http://localhost:3000**

### Tài khoản mẫu (tự động seed khi khởi động Backend)
- **Học viên Demo (PRO):** `demo@toeicpulse.vn` / `ToeicPulse123!` (hoặc bấm nút **Dùng thử tài khoản Demo** trên trang chủ / trang đăng nhập)
- **Quản trị viên (Admin CMS):** `admin@toeicpulse.vn` / `AdminPulse123!`

## Chạy bằng Docker Compose (Production stack: PostgreSQL 16 + Redis 7)

```bash
cp .env.example .env
docker compose up --build
```

## Kiểm thử (Tests & Build)

- **AI Sidecar:** `cd ai-service && .\.venv\Scripts\pytest.exe -v tests`
- **Backend (.NET):** `cd backend && dotnet test`
- **Frontend (Next.js):** `cd frontend && npm run build`
