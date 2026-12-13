import json
import os
import re
from typing import Dict, Optional, Tuple
import httpx

from app.schemas import VocabLookupResponse

# Từ điển từ vựng TOEIC thương mại cốt lõi (>150 từ thông dụng trong các Part 1–7)
TOEIC_VOCAB: Dict[str, Tuple[str, str, str, str]] = {
    "invoice": ("/ˈɪnvɔɪs/", "hóa đơn", "noun", "Thường gặp ở Part 6–7 chủ đề thanh toán, kế toán."),
    "shipment": ("/ˈʃɪpmənt/", "lô hàng, việc giao hàng", "noun", "Hay đi cùng schedule, delay, warehouse."),
    "reimburse": ("/ˌriːɪmˈbɜːrs/", "hoàn tiền, bồi hoàn chi phí", "verb", "Thường đi kèm travel expenses hoặc receipt."),
    "postpone": ("/pəʊstˈpəʊn/", "hoãn lại", "verb", "Đồng nghĩa hay gặp: put off, reschedule, delay."),
    "candidate": ("/ˈkændɪdət/", "ứng viên", "noun", "Chủ đề tuyển dụng (HR), đi cùng interview, qualified."),
    "agenda": ("/əˈdʒendə/", "chương trình nghị sự, lịch họp", "noun", "Thường dùng với on the agenda, distribute the agenda."),
    "quarterly": ("/ˈkwɔːrtərli/", "hằng quý", "adjective/adverb", "Hay gặp trong báo cáo tài chính quarterly report."),
    "merchandise": ("/ˈmɜːrtʃəndaɪz/", "hàng hóa", "noun", "Danh từ không đếm được trong bán lẻ và kho vận."),
    "renovate": ("/ˈrenəveɪt/", "cải tạo, tu sửa", "verb", "Danh từ hay ra bẫy word form: renovation."),
    "itinerary": ("/aɪˈtɪnəreri/", "lịch trình chuyến đi", "noun", "Xuất hiện nhiều trong Part 4 thông báo & Part 7 email công tác."),
    "accommodate": ("/əˈkɑːmədeɪt/", "đáp ứng, sắp xếp chỗ ở", "verb", "Hay đi với accommodate a request / guests."),
    "acquisition": ("/ˌækwɪˈzɪʃn/", "sự mua lại, thâu tóm", "noun", "Chủ đề sáp nhập doanh nghiệp (merger & acquisition)."),
    "adjacent": ("/əˈdʒeɪsnt/", "liền kề, kế bên", "adjective", "Thường đi với giới từ to: adjacent to the lobby."),
    "allocate": ("/ˈæləkeɪt/", "phân bổ (ngân sách, nguồn lực)", "verb", "Collocation: allocate funds / resources."),
    "amendment": ("/əˈmendmənt/", "sự sửa đổi (hợp đồng/quy định)", "noun", "Gặp nhiều trong văn bản pháp lý, hợp đồng."),
    "annual": ("/ˈænjuəl/", "hằng năm", "adjective", "Paraphrase phổ biến: once a year, yearly."),
    "anticipate": ("/ænˈtɪsɪpeɪt/", "dự đoán, mong đợi", "verb", "Thường đi với V-ing hoặc mệnh đề that."),
    "applicant": ("/ˈæplɪkənt/", "người nộp đơn", "noun", "Phân biệt với application (đơn xin việc)."),
    "appointment": ("/əˈpɔɪntmənt/", "cuộc hẹn", "noun", "Collocation: schedule / cancel / confirm an appointment."),
    "appreciate": ("/əˈpriːʃieɪt/", "đánh giá cao, cảm kích", "verb", "Rất hay dùng cuối email trang trọng."),
    "approve": ("/əˈpruːv/", "phê duyệt", "verb", "Hay ra bẫy word form: approval (n), approved (adj)."),
    "assemble": ("/əˈsembl/", "lắp ráp; tập hợp", "verb", "Part 1 tả công nhân lắp ráp hoặc Part 7 sản xuất."),
    "assess": ("/əˈses/", "đánh giá", "verb", "Đồng nghĩa thường gặp: evaluate."),
    "assign": ("/əˈsaɪn/", "phân công", "verb", "Cấu trúc: assign someone to a task/project."),
    "associate": ("/əˈsəʊʃieɪt/", "cộng sự, nhân viên; liên kết", "noun/verb", "Hay gặp trong chức danh sales associate."),
    "attend": ("/əˈtend/", "tham dự", "verb", "Lưu ý: attend + sự kiện (không dùng giới từ to)."),
    "authorize": ("/ˈɔːθəraɪz/", "ủy quyền, cho phép", "verb", "Danh từ liên quan: authorization."),
    "available": ("/əˈveɪləbl/", "có sẵn, rảnh", "adjective", "Hay đi kèm upon request hoặc until Friday."),
    "beverage": ("/ˈbevərɪdʒ/", "đồ uống", "noun", "Xuất hiện nhiều trong Part 1 nhà hàng/quán cà phê."),
    "brochure": ("/brəʊˈʃʊr/", "tờ rơi giới thiệu, tập san", "noun", "Thường đi với informational brochure."),
    "budget": ("/ˈbʌdʒɪt/", "ngân sách", "noun", "Collocation: within budget, exceed the budget."),
    "bulletin": ("/ˈbʊlətɪn/", "bảng tin, thông báo ngắn", "noun", "Gặp trong bulletin board / company bulletin."),
    "cancel": ("/ˈkænsl/", "hủy bỏ", "verb", "Paraphrase: call off."),
    "capacity": ("/kəˈpæsəti/", "sức chứa, công suất", "noun", "Cụm hay gặp: at full capacity, seating capacity."),
    "certificate": ("/sərˈtɪfɪkət/", "chứng chỉ, giấy chứng nhận", "noun", "Ví dụ: gift certificate, completion certificate."),
    "collaborate": ("/kəˈlæbəreɪt/", "hợp tác", "verb", "Thường đi với with + đối tác / on + dự án."),
    "commence": ("/kəˈmens/", "bắt đầu, khởi công", "verb", "Từ trang trọng thay cho begin / start."),
    "commission": ("/kəˈmɪʃn/", "tiền hoa hồng; ủy ban", "noun", "Trong bán hàng: earn a commission."),
    "compensate": ("/ˈkɑːmpenseɪt/", "đền bù, trả lương thưởng", "verb", "Thường đi với for: compensate for the delay."),
    "competitive": ("/kəmˈpetətɪv/", "cạnh tranh", "adjective", "Collocation: competitive pricing / salary."),
    "complimentary": ("/ˌkɑːmplɪˈmentri/", "miễn phí (tặng kèm)", "adjective", "Paraphrase cực hay gặp: free of charge."),
    "comply": ("/kəmˈplaɪ/", "tuân thủ", "verb", "Luôn đi với giới từ with: comply with regulations."),
    "comprehensive": ("/ˌkɑːmprɪˈhensɪv/", "toàn diện, bao quát", "adjective", "Thường mô tả guide, report, warranty."),
    "conduct": ("/kənˈdʌkt/", "tiến hành, thực hiện", "verb", "Collocation: conduct a survey / inspection / interview."),
    "confidential": ("/ˌkɑːnfɪˈdenʃl/", "bảo mật, tuyệt mật", "adjective", "Hay gặp ở tiêu đề email nội bộ."),
    "confirm": ("/kənˈfɜːrm/", "xác nhận", "verb", "Danh từ: confirmation."),
    "consecutive": ("/kənˈsekjətɪv/", "liên tiếp", "adjective", "Ví dụ: for three consecutive years."),
    "consolidate": ("/kənˈsɑːlɪdeɪt/", "hợp nhất, củng cố", "verb", "Dùng trong hợp nhất chi nhánh hoặc lô hàng."),
    "consultant": ("/kənˈsʌltənt/", "chuyên gia tư vấn", "noun", "Chức danh rất phổ biến trong Part 3–7."),
    "contingency": ("/kənˈtɪndʒənsi/", "phương án dự phòng", "noun", "Collocation: contingency plan."),
    "contract": ("/ˈkɑːntrækt/", "hợp đồng", "noun", "Collocation: sign / renew / terminate a contract."),
    "contribute": ("/kənˈtrɪbjuːt/", "đóng góp", "verb", "Đi với to: contribute to growth."),
    "convenient": ("/kənˈviːniənt/", "thuận tiện", "adjective", "Cụm hay gặp: at your earliest convenience."),
    "coordinate": ("/kəʊˈɔːrdɪneɪt/", "điều phối", "verb", "Danh từ chỉ người: coordinator."),
    "courier": ("/ˈkʊriər/", "nhân viên giao nhận", "noun", "Chủ đề bưu chính, giao hàng."),
    "credentials": ("/krəˈdenʃlz/", "bằng cấp, thông tin xác thực", "noun", "Dùng trong tuyển dụng hoặc đăng nhập hệ thống."),
    "deadline": ("/ˈdedlaɪn/", "hạn chót", "noun", "Collocation: meet a deadline, extend the deadline."),
    "decline": ("/dɪˈklaɪn/", "từ chối; sụt giảm", "verb/noun", "Paraphrase: turn down, decrease."),
    "deduct": ("/dɪˈdʌkt/", "khấu trừ", "verb", "Ví dụ: deduct tax from salary."),
    "defect": ("/ˈdiːfekt/", "lỗi sản phẩm, khiếm khuyết", "noun", "Tính từ: defective."),
    "delegate": ("/ˈdelɪɡeɪt/", "ủy thác; đại biểu", "verb/noun", "Hội thảo: conference delegates."),
    "demonstrate": ("/ˈdemənstreɪt/", "minh họa, trình diễn sản phẩm", "verb", "Danh từ: demonstration."),
    "department": ("/dɪˈpɑːrtmənt/", "phòng ban, khoa", "noun", "Ví dụ: Accounting / Human Resources Department."),
    "deposit": ("/dɪˈpɑːzɪt/", "tiền đặt cọc; gửi tiền", "noun/verb", "Hay gặp khi đặt phòng/thuê địa điểm."),
    "designate": ("/ˈdezɪɡneɪt/", "chỉ định", "verb", "Cụm hay gặp: designated parking area."),
    "dispatch": ("/dɪˈspætʃ/", "gửi đi, điều phối vận chuyển", "verb", "Dùng trong logistics."),
    "distribute": ("/dɪˈstrɪbjuːt/", "phân phối, phát (tài liệu)", "verb", "Đồng nghĩa: hand out."),
    "diverse": ("/daɪˈvɜːrs/", "đa dạng", "adjective", "Danh từ: diversity."),
    "domestic": ("/dəˈmestɪk/", "nội địa, trong nước", "adjective", "Đối lập với international / overseas."),
    "duplicate": ("/ˈduːplɪkeɪt/", "bản sao; sao chép", "noun/verb", "Ví dụ: duplicate receipt."),
    "durable": ("/ˈdʊrəbl/", "bền bỉ", "adjective", "Mô tả chất lượng sản phẩm/vật liệu."),
    "efficient": ("/ɪˈfɪʃnt/", "hiệu quả, năng suất", "adjective", "Trạng từ hay ra Part 5: efficiently."),
    "eligible": ("/ˈelɪdʒəbl/", "đủ điều kiện", "adjective", "Luôn đi với for: eligible for a discount / refund."),
    "emphasize": ("/ˈemfəsaɪz/", "nhấn mạnh", "verb", "Đồng nghĩa: highlight, stress."),
    "enclose": ("/ɪnˈkləʊz/", "đính kèm (trong phong bì/email)", "verb", "Hay gặp: please find enclosed..."),
    "endorse": ("/ɪnˈdɔːrs/", "ủng hộ, chứng thực", "verb", "Trong quảng cáo: product endorsement."),
    "enhance": ("/ɪnˈhæns/", "nâng cao, cải thiện", "verb", "Collocation: enhance productivity."),
    "enterprise": ("/ˈentərpraɪz/", "doanh nghiệp", "noun", "Dùng trong ngữ cảnh B2B."),
    "equip": ("/ɪˈkwɪp/", "trang bị", "verb", "Thường ở bị động: be equipped with."),
    "estimate": ("/ˈestɪmeɪt/", "ước tính; bảng báo giá ước lượng", "verb/noun", "Hay gặp trong sửa chữa/xây dựng."),
    "evaluate": ("/ɪˈvæljueɪt/", "đánh giá", "verb", "Danh từ: evaluation."),
    "exceed": ("/ɪkˈsiːd/", "vượt quá", "verb", "Collocation: exceed expectations / budget."),
    "executive": ("/ɪɡˈzekjətɪv/", "giám đốc điều hành, cấp quản lý", "noun/adjective", "Ví dụ: senior executive."),
    "exhibit": ("/ɪɡˈzɪbɪt/", "triển lãm, trưng bày", "verb/noun", "Danh từ sự kiện: exhibition."),
    "expand": ("/ɪkˈspænd/", "mở rộng", "verb", "Danh từ hay gặp: expansion."),
    "expedite": ("/ˈekspədaɪt/", "đẩy nhanh tiến độ", "verb", "Ví dụ: expedite shipping."),
    "expenditure": ("/ɪkˈspendɪtʃər/", "khoản chi tiêu", "noun", "Từ trang trọng thay cho expense."),
    "expertise": ("/ˌekspɜːrˈtiːz/", "chuyên môn sâu", "noun", "Danh từ không đếm được."),
    "expire": ("/ɪkˈspaɪər/", "hết hạn", "verb", "Ví dụ: membership / warranty expires."),
    "facility": ("/fəˈsɪləti/", "cơ sở vật chất, nhà máy", "noun", "Thường dùng số nhiều: facilities."),
    "feasible": ("/ˈfiːzəbl/", "khả thi", "adjective", "Paraphrase: practical, workable."),
    "fluctuate": ("/ˈflʌktʃueɪt/", "dao động, biến động", "verb", "Dùng cho giá cả, doanh số."),
    "forecast": ("/ˈfɔːrkæst/", "dự báo", "noun/verb", "Ví dụ: sales forecast, weather forecast."),
    "freight": ("/freɪt/", "hàng hóa vận chuyển (đường biển/tải)", "noun", "Chủ đề logistics."),
    "generate": ("/ˈdʒenəreɪt/", "tạo ra (doanh thu, ý tưởng)", "verb", "Collocation: generate revenue."),
    "guarantee": ("/ˌɡærənˈtiː/", "đảm bảo; bảo hành", "verb/noun", "Đồng nghĩa: warranty."),
    "guidelines": ("/ˈɡaɪdlaɪnz/", "hướng dẫn, quy chuẩn", "noun", "Hay đi với follow guidelines."),
    "hospitality": ("/ˌhɑːspɪˈtæləti/", "ngành dịch vụ khách sạn/lữ hành", "noun", "Gặp nhiều trong bài đọc du lịch."),
    "implement": ("/ˈɪmplɪment/", "triển khai, áp dụng", "verb", "Collocation: implement a policy / system."),
    "incentive": ("/ɪnˈsentɪv/", "ưu đãi, động lực khuyến khích", "noun", "Ví dụ: financial incentive."),
    "incorporate": ("/ɪnˈkɔːrpəreɪt/", "kết hợp, tích hợp", "verb", "Thường đi với into."),
    "indicate": ("/ˈɪndɪkeɪt/", "chỉ ra, cho thấy", "verb", "Cực hay xuất hiện trong câu hỏi Part 7."),
    "initiative": ("/ɪˈnɪʃətɪv/", "sáng kiến", "noun", "Ví dụ: green initiative."),
    "inspect": ("/ɪnˈspekt/", "kiểm tra, thanh tra", "verb", "Danh từ: inspection / inspector."),
    "install": ("/ɪnˈstɔːl/", "lắp đặt, cài đặt", "verb", "Danh từ: installation."),
    "inventory": ("/ˈɪnvəntɔːri/", "hàng tồn kho, kiểm kê", "noun", "Collocation: take inventory."),
    "launch": ("/lɔːntʃ/", "ra mắt (sản phẩm/chiến dịch)", "verb/noun", "Ví dụ: product launch."),
    "lease": ("/liːs/", "hợp đồng thuê; cho thuê", "noun/verb", "Hay gặp về thuê văn phòng."),
    "logistics": ("/ləˈdʒɪstɪks/", "hậu cần, vận chuyển", "noun", "Chủ đề cốt lõi của TOEIC."),
    "maintenance": ("/ˈmeɪntənəns/", "bảo trì, bảo dưỡng", "noun", "Collocation: routine maintenance."),
    "mandatory": ("/ˈmændətɔːri/", "bắt buộc", "adjective", "Paraphrase rất phổ biến: required, compulsory."),
    "manufacturer": ("/ˌmænjuˈfæktʃərər/", "nhà sản xuất", "noun", "Động từ: manufacture."),
    "merchandising": ("/ˈmɜːrtʃəndaɪzɪŋ/", "trưng bày & tiếp thị bán hàng", "noun", "Trong ngành bán lẻ."),
    "merger": ("/ˈmɜːrdʒər/", "sự sáp nhập", "noun", "Động từ: merge."),
    "minimize": ("/ˈmɪnɪmaɪz/", "giảm thiểu tối đa", "verb", "Collocation: minimize costs / risks."),
    "modify": ("/ˈmɑːdɪfaɪ/", "điều chỉnh, sửa đổi", "verb", "Danh từ: modification."),
    "negotiate": ("/nɪˈɡəʊʃieɪt/", "đàm phán, thương lượng", "verb", "Danh từ: negotiation."),
    "notify": ("/ˈnəʊtɪfaɪ/", "thông báo", "verb", "Cấu trúc: notify someone of something."),
    "obtain": ("/əbˈteɪn/", "đạt được, lấy được", "verb", "Ví dụ: obtain permission / a permit."),
    "occupancy": ("/ˈɑːkjəpənsi/", "tỷ lệ lấp đầy (khách sạn/văn phòng)", "noun", "Ví dụ: occupancy rate."),
    "operate": ("/ˈɑːpəreɪt/", "vận hành, hoạt động", "verb", "Danh từ: operation / operator."),
    "optimize": ("/ˈɑːptɪmaɪz/", "tối ưu hóa", "verb", "Collocation: optimize workflow."),
    "outstanding": ("/aʊtˈstændɪŋ/", "xuất sắc; còn tồn đọng (nợ/hóa đơn)", "adjective", "Hai nghĩa rất hay bẫy trong TOEIC!"),
    "oversee": ("/ˌəʊvərˈsiː/", "giám sát, quản lý", "verb", "Đồng nghĩa: supervise."),
    "participate": ("/pɑːrˈtɪsɪpeɪt/", "tham gia", "verb", "Đi với in: participate in a workshop."),
    "pending": ("/ˈpendɪŋ/", "đang chờ xử lý", "adjective/preposition", "Ví dụ: pending approval."),
    "personnel": ("/ˌpɜːrsəˈnel/", "nhân sự", "noun", "Đồng nghĩa: staff, employees."),
    "premises": ("/ˈpremɪsɪz/", "cơ ngơi, khuôn viên tòa nhà", "noun", "Luôn ở dạng số nhiều: on the premises."),
    "prior": ("/ˈpraɪər/", "trước", "adjective", "Cụm hay ra Part 5: prior to + N/V-ing."),
    "procedure": ("/prəˈsiːdʒər/", "quy trình, thủ tục", "noun", "Collocation: safety procedure."),
    "productivity": ("/ˌprəʊdʌkˈtɪvəti/", "năng suất", "noun", "Tính từ: productive."),
    "prohibit": ("/prəˈhɪbɪt/", "nghiêm cấm", "verb", "Cấu trúc: prohibit A from V-ing."),
    "promote": ("/prəˈməʊt/", "thăng chức; quảng bá", "verb", "Danh từ: promotion."),
    "promptly": ("/ˈprɑːmptli/", "ngay lập tức, đúng giờ", "adverb", "Đồng nghĩa: immediately, punctually."),
    "proposal": ("/prəˈpəʊzl/", "bản đề xuất", "noun", "Collocation: submit a proposal."),
    "prospective": ("/prəˈspektɪv/", "tiềm năng, tương lai", "adjective", "Ví dụ: prospective clients."),
    "provide": ("/prəˈvaɪd/", "cung cấp", "verb", "Cấu trúc: provide A with B / provide B for A."),
    "purchase": ("/ˈpɜːrtʃəs/", "mua sắm; món hàng đã mua", "verb/noun", "Từ trang trọng thay cho buy."),
    "qualify": ("/ˈkwɑːlɪfaɪ/", "đủ tiêu chuẩn", "verb", "Tính từ: qualified."),
    "receptionist": ("/rɪˈsepʃənɪst/", "nhân viên lễ tân", "noun", "Xuất hiện ở Part 1–3."),
    "recruit": ("/rɪˈkruːt/", "tuyển dụng", "verb", "Danh từ: recruitment."),
    "reduce": ("/rɪˈduːs/", "cắt giảm", "verb", "Danh từ: reduction."),
    "refreshments": ("/rɪˈfreʃmənts/", "đồ ăn nhẹ và nước uống", "noun", "Rất hay xuất hiện trong thông báo hội nghị."),
    "refund": ("/ˈriːfʌnd/", "hoàn tiền; khoản tiền hoàn", "verb/noun", "Cụm: full refund."),
    "regarding": ("/rɪˈɡɑːrdɪŋ/", "liên quan đến, về việc", "preposition", "Paraphrase: concerning, about."),
    "register": ("/ˈredʒɪstər/", "đăng ký", "verb", "Danh từ: registration."),
    "relocate": ("/ˌriːˈləʊkeɪt/", "chuyển địa điểm", "verb", "Danh từ: relocation."),
    "remit": ("/rɪˈmɪt/", "chuyển tiền thanh toán", "verb", "Danh từ: remittance."),
    "renew": ("/rɪˈnuː/", "gia hạn", "verb", "Ví dụ: renew a subscription / lease."),
    "representative": ("/ˌreprɪˈzentətɪv/", "người đại diện", "noun", "Ví dụ: customer service representative."),
    "require": ("/rɪˈkwaɪər/", "yêu cầu, đòi hỏi", "verb", "Danh từ: requirement."),
    "reserve": ("/rɪˈzɜːrv/", "đặt trước", "verb", "Danh từ: reservation."),
    "resolve": ("/rɪˈzɑːlv/", "giải quyết (vấn đề/khiếu nại)", "verb", "Danh từ: resolution."),
    "retail": ("/ˈriːteɪl/", "bán lẻ", "noun/adjective", "Đối lập với wholesale."),
    "retain": ("/rɪˈteɪn/", "giữ lại (nhân tài, biên lai)", "verb", "Ví dụ: retain your receipt."),
    "revenue": ("/ˈrevənuː/", "doanh thu", "noun", "Collocation: boost / increase revenue."),
    "review": ("/rɪˈvjuː/", "xem xét, đánh giá", "verb/noun", "Ví dụ: performance review."),
    "revise": ("/rɪˈvaɪz/", "chỉnh sửa, rà soát", "verb", "Danh từ: revision."),
    "schedule": ("/ˈskedʒuːl/", "lịch trình; lên lịch", "noun/verb", "Cụm hay gặp: ahead of / behind / on schedule."),
    "seminar": ("/ˈsemɪnɑːr/", "hội thảo chuyên đề", "noun", "Đồng nghĩa: workshop, symposium."),
    "signature": ("/ˈsɪɡnətʃər/", "chữ ký", "noun", "Động từ: sign."),
    "specify": ("/ˈspesɪfaɪ/", "nêu rõ, quy định cụ thể", "verb", "Tính từ: specific."),
    "strategy": ("/ˈstrætədʒi/", "chiến lược", "noun", "Tính từ: strategic."),
    "submit": ("/səbˈmɪt/", "nộp, đệ trình", "verb", "Đồng nghĩa: turn in, hand in."),
    "substantial": ("/səbˈstænʃl/", "đáng kể, lớn", "adjective", "Đồng nghĩa: significant, considerable."),
    "substitute": ("/ˈsʌbstɪtuːt/", "thay thế", "verb/noun", "Đi với for."),
    "sufficient": ("/səˈfɪʃnt/", "đầy đủ", "adjective", "Trạng từ: sufficiently."),
    "supervise": ("/ˈsuːpərvaɪz/", "giám sát", "verb", "Danh từ chỉ người: supervisor."),
    "supplier": ("/səˈplaɪər/", "nhà cung cấp", "noun", "Đồng nghĩa: vendor."),
    "survey": ("/ˈsɜːrveɪ/", "cuộc khảo sát", "noun/verb", "Collocation: conduct a survey."),
    "suspend": ("/səˈspend/", "tạm ngừng", "verb", "Ví dụ: temporarily suspended."),
    "tentative": ("/ˈtentətɪv/", "dự kiến, tạm thời (chưa chốt)", "adjective", "Ví dụ: tentative schedule."),
    "terminate": ("/ˈtɜːrmɪneɪt/", "chấm dứt (hợp đồng)", "verb", "Danh từ: termination."),
    "transaction": ("/trænˈzækʃn/", "giao dịch", "noun", "Ví dụ: online transaction."),
    "transfer": ("/trænsˈfɜːr/", "chuyển (khoản/công tác/cuộc gọi)", "verb/noun", "Ví dụ: transfer a call."),
    "transit": ("/ˈtrænzɪt/", "quá trình vận chuyển", "noun", "Cụm: in transit."),
    "update": ("/ˌʌpˈdeɪt/", "cập nhật", "verb/noun", "Ví dụ: provide a status update."),
    "upgrade": ("/ˌʌpˈɡreɪd/", "nâng cấp", "verb/noun", "Ví dụ: software upgrade."),
    "urgent": ("/ˈɜːrdʒənt/", "khẩn cấp", "adjective", "Trạng từ: urgently."),
    "vacancy": ("/ˈveɪkənsi/", "vị trí trống / phòng trống", "noun", "Ví dụ: job vacancy."),
    "valid": ("/ˈvælɪd/", "có hiệu lực, hợp lệ", "adjective", "Cụm: valid until + ngày."),
    "verify": ("/ˈverɪfaɪ/", "xác minh", "verb", "Danh từ: verification."),
    "warehouse": ("/ˈwerhaʊs/", "nhà kho", "noun", "Chủ đề logistics và Part 1."),
    "warranty": ("/ˈwɔːrənti/", "bảo hành", "noun", "Cụm: under warranty, extended warranty."),
    "workshop": ("/ˈwɜːrkʃɑːp/", "buổi tập huấn, hội thảo thực hành", "noun", "Chủ đề đào tạo nhân sự."),
}


def _normalize_word(raw: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z-]", "", raw).strip().lower()
    if cleaned in TOEIC_VOCAB:
        return cleaned
    for suffix in ("s", "es", "ed", "ing", "d"):
        if cleaned.endswith(suffix) and len(cleaned) > len(suffix) + 2:
            stem = cleaned[: -len(suffix)]
            if stem in TOEIC_VOCAB:
                return stem
    return cleaned


async def lookup_vocab(word: str, context: Optional[str] = None) -> VocabLookupResponse:
    norm = _normalize_word(word)
    if norm in TOEIC_VOCAB:
        ph, vi, pos, note = TOEIC_VOCAB[norm]
        return VocabLookupResponse(
            word=word.strip(),
            phonetic=ph,
            meaning_vi=vi,
            part_of_speech=pos,
            example_note_vi=note,
        )

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if gemini_key:
        try:
            prompt = (
                f"Tra từ tiếng Anh TOEIC: '{word}'. Ngữ cảnh: '{context or ''}'. "
                "Trả về JSON gồm phonetic, meaning_vi, part_of_speech, example_note_vi (ngắn gọn tiếng Việt)."
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
                    },
                )
                r.raise_for_status()
                parsed = json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])
                return VocabLookupResponse(
                    word=word.strip(),
                    phonetic=parsed.get("phonetic", ""),
                    meaning_vi=parsed.get("meaning_vi", ""),
                    part_of_speech=parsed.get("part_of_speech", ""),
                    example_note_vi=parsed.get("example_note_vi", ""),
                )
        except Exception:
            pass

    return VocabLookupResponse(
        word=word.strip(),
        phonetic="",
        meaning_vi=f"Từ vựng ngữ cảnh ({word.strip()}) — hãy bổ sung nghĩa tiếng Việt phù hợp ngữ cảnh câu.",
        part_of_speech="vocab",
        example_note_vi="Chưa có trong từ điển offline; bạn có thể chỉnh sửa nghĩa trước khi lưu.",
    )
