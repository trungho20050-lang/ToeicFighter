# -*- coding: utf-8 -*-
"""TP-MINI-02 – ToeicPulse Business Test 02 (original content, type FULL, feeds adaptive placement)."""
from exam_lib import q, group, part, INSTR, finalize


def build():
    # ------------------------------------------------------------------ PART 1
    p1 = [
        group("p1-g1", [q(
            "", ["A visitor is carrying a suitcase up some stairs.",
                 "Some chairs are stacked by the entrance.",
                 "A receptionist is handing a badge to a visitor.",
                 "A receptionist is answering a telephone."],
            "C", "PHOTO_ACTION", ["DISTRACTOR_KEYWORD"], 1,
            "(A) Một vị khách đang xách vali lên cầu thang. (B) Mấy cái ghế được xếp chồng gần lối vào. (C) Một lễ tân đang đưa thẻ cho khách. (D) Một lễ tân đang trả lời điện thoại.",
            "Tranh cho thấy lễ tân đưa thẻ khách (badge) cho một vị khách đứng trước quầy → (C). (D) có điện thoại trên bàn nhưng cô ấy không nghe máy: bẫy từ khóa. (A), (B) không có cầu thang hay ghế xếp chồng.")],
            image="images/p1-reception-desk.svg", audio="audio/tp2-p1-g1.wav", accent="US",
            transcript=[("Narrator", "Number one. Look at the picture marked number one."),
                        ("Narrator", "A. A visitor is carrying a suitcase up some stairs."),
                        ("Narrator", "B. Some chairs are stacked by the entrance."),
                        ("Narrator", "C. A receptionist is handing a badge to a visitor."),
                        ("Narrator", "D. A receptionist is answering a telephone.")]),
        group("p1-g2", [q(
            "", ["A man is turning off a projector.",
                 "Some people are leaving a conference room.",
                 "A speaker is distributing handouts.",
                 "Some people are seated facing a screen."],
            "D", "PHOTO_OBJECTS", ["TENSE_VOICE", "DISTRACTOR_KEYWORD"], 2,
            "(A) Một người đàn ông đang tắt máy chiếu. (B) Vài người đang rời phòng họp. (C) Một diễn giả đang phát tài liệu. (D) Vài người đang ngồi quay mặt về phía màn hình.",
            "Khán giả ngồi trên ghế nhìn về màn hình có biểu đồ nên (D) đúng (mô tả trạng thái 'are seated'). (A) không ai tắt máy chiếu. (B) mọi người đang ngồi, không rời đi. (C) diễn giả đứng cạnh màn hình, không phát tài liệu.")],
            image="images/p1-presentation-screen.svg", audio="audio/tp2-p1-g2.wav", accent="UK",
            transcript=[("Narrator", "Number two. Look at the picture marked number two."),
                        ("Narrator", "A. A man is turning off a projector."),
                        ("Narrator", "B. Some people are leaving a conference room."),
                        ("Narrator", "C. A speaker is distributing handouts."),
                        ("Narrator", "D. Some people are seated facing a screen.")]),
        group("p1-g3", [q(
            "", ["A courier is loading a bicycle onto a van.",
                 "A package is being carried to a door.",
                 "A driver is filling a tank with fuel.",
                 "The van's windows are being cleaned."],
            "B", "PHOTO_ACTION", ["TENSE_VOICE", "PARAPHRASE"], 3,
            "(A) Một người giao hàng đang chất xe đạp lên xe tải nhỏ. (B) Một kiện hàng đang được mang tới cửa. (C) Một tài xế đang đổ xăng. (D) Cửa kính xe tải đang được lau.",
            "Người giao hàng mang một thùng tới cửa tòa nhà; câu bị động tiếp diễn 'is being carried' (B) mô tả đúng hành động đó. (A) và (C) không có xe đạp hoặc bơm xăng. (D) cũng dùng bị động tiếp diễn nhưng không ai lau kính. Bẫy: bị động đúng ngữ pháp nhưng sai hình ảnh.")],
            image="images/p1-delivery-truck.svg", audio="audio/tp2-p1-g3.wav", accent="AU",
            transcript=[("Narrator", "Number three. Look at the picture marked number three."),
                        ("Narrator", "A. A courier is loading a bicycle onto a van."),
                        ("Narrator", "B. A package is being carried to a door."),
                        ("Narrator", "C. A driver is filling a tank with fuel."),
                        ("Narrator", "D. The van's windows are being cleaned.")]),
    ]

    # ------------------------------------------------------------------ PART 2
    def p2(key, accent, question, answers, ans, skill, traps, diff, vi, ex):
        tr = [("Man", question)] + [("Woman", a) for a in answers]
        return group(key, [q("", answers, ans, skill, traps, diff, vi, ex)],
                     audio=f"audio/tp2-{key}.wav", accent=accent, transcript=tr)

    p2g = [
        p2("p2-g1", "CA", "Where should I put these client files?",
           ["In the cabinet next to the copier.", "Five years of experience.", "Yes, the client called."],
           "A", "WH_QUESTION", ["DISTRACTOR_KEYWORD"], 1,
           "Tôi nên để các hồ sơ khách hàng này ở đâu? (A) Trong tủ cạnh máy photocopy. (B) Năm năm kinh nghiệm. (C) Vâng, khách hàng đã gọi.",
           "'Where' cần địa điểm: 'In the cabinet next to the copier'. (B) không liên quan. (C) lặp từ 'client' và dùng 'Yes' sai dạng câu hỏi Wh-."),
        p2("p2-g2", "US", "How long will the software training take?",
           ["At the Hudson Street office.", "It's a very useful program.", "Only about two hours."],
           "C", "WH_QUESTION", ["DISTRACTOR_KEYWORD"], 2,
           "Buổi đào tạo phần mềm sẽ kéo dài bao lâu? (A) Tại văn phòng đường Hudson. (B) Đó là một chương trình rất hữu ích. (C) Chỉ khoảng hai giờ.",
           "'How long' hỏi khoảng thời gian: 'about two hours'. (A) trả lời 'Where'. (B) nói về chương trình nhưng không nêu thời lượng."),
        p2("p2-g3", "UK", "Who approved the overtime request?",
           ["Over the weekend, probably.", "The department head signed it this morning.", "I requested two days off."],
           "B", "WH_QUESTION", ["SIMILAR_SOUND", "DISTRACTOR_KEYWORD"], 3,
           "Ai đã phê duyệt đề nghị làm thêm giờ? (A) Có lẽ là vào cuối tuần. (B) Trưởng phòng đã ký sáng nay. (C) Tôi đã xin nghỉ hai ngày.",
           "'Who' cần người: 'the department head' (chức danh thay cho tên). (A) 'Over the weekend' lặp âm 'overtime' (SIMILAR_SOUND) nhưng trả lời cho 'When'. (C) lặp 'request(ed)'."),
        p2("p2-g4", "AU", "Would you like to pay by cash or by credit card?",
           ["Yes, I'd like a receipt.", "The cashier is on a break.", "Credit card, please."],
           "C", "CHOICE_QUESTION", ["DISTRACTOR_KEYWORD"], 2,
           "Bạn muốn trả bằng tiền mặt hay thẻ tín dụng? (A) Vâng, tôi muốn có biên lai. (B) Thu ngân đang nghỉ giải lao. (C) Thẻ tín dụng, làm ơn.",
           "Câu hỏi lựa chọn 'A or B' → chọn một phương án: 'Credit card, please'. (A) 'Yes' không phù hợp với câu hỏi 'or'. (B) 'cashier' liên quan tiền mặt nhưng không trả lời."),
        p2("p2-g5", "US", "I thought the budget meeting was scheduled for this morning.",
           ["It was moved to tomorrow afternoon.", "A budget airline, I think.", "I always take the morning train."],
           "A", "STATEMENT_RESPONSE", ["DISTRACTOR_KEYWORD", "PARAPHRASE"], 4,
           "Tôi tưởng cuộc họp ngân sách được lên lịch sáng nay. (A) Nó đã được dời sang chiều mai. (B) Một hãng hàng không giá rẻ, tôi nghĩ vậy. (C) Tôi luôn đi tàu buổi sáng.",
           "Với câu phát biểu, đáp án cung cấp thông tin sửa lại: lịch họp bị đổi sang chiều mai (A). (B) lặp 'budget' với nghĩa khác (giá rẻ). (C) lặp 'morning'. Cả hai chỉ là bẫy từ khóa."),
        p2("p2-g6", "CA", "Aren't you supposed to be at the airport by now?",
           ["Yes, it's an airport shuttle.", "My flight was rescheduled until tomorrow.", "A window seat, please."],
           "B", "NEGATIVE_QUESTION", ["DISTRACTOR_KEYWORD", "TENSE_VOICE"], 5,
           "Bây giờ bạn lẽ ra phải ở sân bay rồi chứ? (A) Vâng, đó là xe đưa đón sân bay. (B) Chuyến bay của tôi bị dời sang ngày mai. (C) Cho tôi chỗ ngồi cạnh cửa sổ.",
           "Câu hỏi phủ định hàm ý ngạc nhiên; (B) giải thích lý do chưa ở sân bay. (A) lặp 'airport' dù 'Yes' nghe có vẻ hợp. (C) liên quan chủ đề bay nhưng không trả lời. Đây là dạng gián tiếp khó (800+)."),
    ]

    # ------------------------------------------------------------------ PART 3
    p3 = [
        group("p3-g1", [
            q("Why is the woman calling?",
              ["To ask about an undelivered item.", "To cancel a purchase.", "To update her address.", "To request a refund."],
              "A", "MAIN_IDEA", ["PARAPHRASE"], 1,
              "Tại sao người phụ nữ gọi điện? (A) Hỏi về món hàng chưa được giao. (B) Hủy một giao dịch mua. (C) Cập nhật địa chỉ. (D) Yêu cầu hoàn tiền.",
              "Cô nói 'it still hasn't been delivered' → hỏi về hàng chưa giao (A). Cô không muốn hủy hay hoàn tiền; địa chỉ không phải vấn đề, vấn đề là số điện thoại."),
            q("What caused the problem?",
              ["An item was out of stock.", "A payment was declined.", "The wrong phone number was recorded.", "The woman was not at home."],
              "C", "DETAIL", ["DISTRACTOR_KEYWORD", "PARAPHRASE"], 3,
              "Nguyên nhân của vấn đề là gì? (A) Hàng hết kho. (B) Thanh toán bị từ chối. (C) Số điện thoại bị ghi sai. (D) Người phụ nữ không có nhà.",
              "Nhân viên nói 'the phone number on file has a typo' → số điện thoại ghi sai (C). (D) là bẫy: cô nói mình ở nhà cả ngày. (A), (B) không được nhắc."),
            q("What does the man offer to do?",
              ["Send a replacement dishwasher.", "Refund the purchase price.", "Provide an extended warranty.", "Remove a shipping fee."],
              "D", "SUGGESTION", ["PARAPHRASE"], 3,
              "Người đàn ông đề nghị làm gì? (A) Gửi máy rửa chén thay thế. (B) Hoàn lại giá mua. (C) Cung cấp bảo hành mở rộng. (D) Miễn phí vận chuyển.",
              "'I'll waive the delivery fee' = bỏ/miễn phí giao hàng → 'Remove a shipping fee' (D). (A) hàng chỉ được giao lại, không cần thay thế. (B), (C) không được đề cập."),
        ], audio="audio/tp2-p3-g1.wav", accent="AU", transcript=[
            ("Man", "Thank you for calling Skyline Appliances. This is Jordan. How can I help you?"),
            ("Woman", "Hi, I bought a dishwasher from your online store two weeks ago, but it still hasn't been delivered. The order number is four four seven one nine."),
            ("Man", "I'm sorry about that. Let me look up your order. I see. The delivery was supposed to arrive on the fourth, but the carrier couldn't reach you, so the package was returned to our warehouse."),
            ("Woman", "That's strange. I was home all day, and I never got a call."),
            ("Man", "It seems the phone number on file has a typo. I can update it and schedule a new delivery for tomorrow morning. And since you've waited so long, I'll waive the delivery fee."),
            ("Woman", "That would be great, thank you."),
        ]),
        group("p3-g2", [
            q("What are the speakers mainly discussing?",
              ["A trade show schedule.", "Rising travel expenses.", "A hotel reservation.", "Employee salaries."],
              "B", "MAIN_IDEA", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 2,
              "Những người nói chủ yếu thảo luận về điều gì? (A) Lịch hội chợ thương mại. (B) Chi phí đi lại tăng. (C) Việc đặt phòng khách sạn. (D) Lương nhân viên.",
              "Hai người bàn 'travel costs are about fifteen percent over budget' → chi phí đi lại tăng (B). (A) 'trade show' chỉ là nguyên nhân gây tốn kém; (C) khách sạn chỉ là ví dụ khoản tiết kiệm."),
            q("What does the man suggest?",
              ["Canceling a trade show.", "Hiring a travel agent.", "Holding some meetings online.", "Raising the budget."],
              "C", "SUGGESTION", ["PARAPHRASE"], 3,
              "Người đàn ông đề xuất điều gì? (A) Hủy hội chợ. (B) Thuê đại lý du lịch. (C) Tổ chức một số cuộc họp trực tuyến. (D) Tăng ngân sách.",
              "'switch to video conferences for the smaller client meetings' = họp trực tuyến (C). (A) không ai đề xuất hủy hội chợ. (D) ngược với mục tiêu giảm chi."),
            q("What will the man do by Friday?",
              ["Travel to Singapore.", "Deliver a presentation.", "Contact some clients.", "Complete a draft proposal."],
              "D", "FUTURE_ACTION", ["WRONG_SPEAKER", "PARAPHRASE"], 4,
              "Người đàn ông sẽ làm gì trước thứ Sáu? (A) Đi Singapore. (B) Thuyết trình. (C) Liên hệ khách hàng. (D) Hoàn thành bản đề xuất nháp.",
              "'I'll have a draft by Friday' = hoàn thành bản nháp đề xuất (D). (B) là việc của người phụ nữ ('I'd like to present it at the Monday meeting') – bẫy nhầm người nói. (A) Singapore là nơi diễn ra hội chợ trong quá khứ."),
        ], audio="audio/tp2-p3-g2.wav", accent="UK", transcript=[
            ("Woman", "Tom, have you had a chance to look at the third quarter expense report?"),
            ("Man", "I have. Travel costs are about fifteen percent over budget, mostly because of the trade show in Singapore."),
            ("Woman", "Hmm. That's higher than I expected. Can we reduce spending next quarter?"),
            ("Man", "We could switch to video conferences for the smaller client meetings. That would save a lot on airfare and hotels."),
            ("Woman", "Good thinking. Could you put together a proposal for the leadership team? I'd like to present it at the Monday meeting."),
            ("Man", "Sure. I'll need a few days to gather the numbers, but I'll have a draft by Friday."),
        ]),
    ]

    # ------------------------------------------------------------------ PART 4
    p4 = [
        group("p4-g1", [
            q("Who is the speaker most likely addressing?",
              ["Retail customers.", "Warehouse staff.", "IT technicians.", "Truck manufacturers."],
              "B", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 2,
              "Người nói đang nói chuyện với ai? (A) Khách bán lẻ. (B) Nhân viên kho. (C) Kỹ thuật viên IT. (D) Nhà sản xuất xe tải.",
              "Nội dung về quy trình quét kiện hàng, máy quét cầm tay, lối đi kho → người nghe là nhân viên kho (B). 'Kevin from IT' là người sẽ đến hướng dẫn, không phải người nghe."),
            q("What will happen at ten o'clock?",
              ["A safety inspection.", "A shipment will arrive.", "A training session will be held.", "A new shift will begin."],
              "C", "DETAIL", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 3,
              "Điều gì sẽ xảy ra lúc mười giờ? (A) Kiểm tra an toàn. (B) Một lô hàng đến. (C) Một buổi đào tạo diễn ra. (D) Ca làm mới bắt đầu. ",
              "'Kevin from IT will be here at ten o'clock to show you how to use them' = buổi hướng dẫn/đào tạo (C). (A) kiểm tra an toàn là thứ Tư tuần sau."),
            q("What are listeners reminded to do?",
              ["Scan each package twice.", "Wear safety vests.", "Park trucks outside.", "Keep walkways unobstructed."],
              "D", "DETAIL", ["DISTRACTOR_KEYWORD", "PARAPHRASE"], 4,
              "Người nghe được nhắc làm gì? (A) Quét mỗi kiện hàng hai lần. (B) Mặc áo phản quang. (C) Đỗ xe tải bên ngoài. (D) Giữ lối đi thông thoáng.",
              "'a reminder that ... keep all aisles clear' = 'keep walkways unobstructed' (D). (A) là quy định mới được thông báo ở đầu bài, không phải lời nhắc cuối bài."),
        ], audio="audio/tp2-p4-g1.wav", accent="US", transcript=[
            ("Supervisor", "Good morning, everyone. Before we start the shift, I want to go over a few changes to our shipping process. Starting Monday, every outgoing package must be scanned twice: once when it's packed and again when it's loaded onto the truck. This will help us track missing items more quickly. The new handheld scanners are in the supply room, and Kevin from IT will be here at ten o'clock to show you how to use them. Please don't start using them before the training. Finally, a reminder that the safety inspection is scheduled for next Wednesday, so keep all aisles clear."),
        ]),
        group("p4-g2", [
            q("What is the report mainly about?",
              ["A new business development.", "A city election.", "A transit strike.", "A library renovation."],
              "A", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 1,
              "Bản tin chủ yếu nói về điều gì? (A) Một khu phát triển kinh doanh mới. (B) Cuộc bầu cử thành phố. (C) Cuộc đình công giao thông. (D) Việc cải tạo thư viện.",
              "Bản tin về việc xây Riverside Business Park (A). (B), (C), (D) chỉ là các từ gần nghĩa: thị trưởng, trạm giao thông, thư viện xuất hiện như chi tiết phụ."),
            q("What is mentioned about Riverside Business Park?",
              ["It will open to the public next month.", "Several tenants have already committed.", "It is being funded by the mayor.", "It will replace a public library."],
              "B", "DETAIL", ["PARAPHRASE", "NOT_MENTIONED"], 3,
              "Điều gì được nói về Riverside Business Park? (A) Sẽ mở cửa vào tháng sau. (B) Một số bên thuê đã cam kết. (C) Được thị trưởng tài trợ. (D) Sẽ thay thế một thư viện công cộng.",
              "'have already signed lease agreements' = đã cam kết thuê (B). (A) chỉ khởi công vào tháng sau, chưa mở cửa. (C), (D) không được nói."),
            q("What can listeners do at the public library?",
              ["Attend a community meeting.", "Apply for jobs.", "Look at construction plans.", "Borrow transit passes."],
              "C", "DETAIL", ["DISTRACTOR_KEYWORD"], 2,
              "Người nghe có thể làm gì ở thư viện công cộng? (A) Dự cuộc họp cộng đồng. (B) Nộp đơn xin việc. (C) Xem bản vẽ xây dựng. (D) Mượn thẻ phương tiện công cộng.",
              "'view the construction plans at the public library' (C). (A) cuộc họp cộng đồng diễn ra vào ngày 12 tháng 4 nhưng không nói địa điểm là thư viện."),
        ], audio="audio/tp2-p4-g2.wav", accent="CA", transcript=[
            ("Reporter", "And now for local business news. Fairview City announced today that construction of the new Riverside Business Park will begin next month. The project is expected to create more than eight hundred jobs over the next three years. City officials said the park will include office buildings, a conference center, and a public transit station. Mayor Linda Torres noted that several companies, including a software developer and a medical supply firm, have already signed lease agreements. Residents can view the construction plans at the public library until the end of the month, and a community meeting will take place on April twelfth. Now, let's turn to the weather."),
        ]),
    ]

    # ------------------------------------------------------------------ PART 5
    p5 = group("p5-g1", [
        q("Ms. Alvarez will ______ the quarterly sales figures at tomorrow's board meeting.",
          ["presents", "presented", "present", "presenting"],
          "C", "VERB_FORM", ["TENSE_VOICE"], 1,
          "Cô Alvarez sẽ ______ số liệu doanh thu quý tại cuộc họp hội đồng ngày mai.",
          "Sau 'will' dùng động từ nguyên mẫu không 'to': 'present'. 'presents', 'presented', 'presenting' đều sai dạng."),
        q("The new payroll system is ______ more efficient than the old one.",
          ["very", "much", "so", "quite"],
          "B", "ADVERB_COMPARISON", ["VOCAB_COLLOCATION"], 3,
          "Hệ thống tính lương mới hiệu quả ______ hơn hệ thống cũ.",
          "Để nhấn mạnh so sánh hơn ('more efficient') dùng 'much/far/a lot': 'much more efficient'. 'very', 'so', 'quite' không đứng trước dạng so sánh hơn."),
        q("Employees must wear identification badges ______ they are inside the building.",
          ["while", "during", "despite", "throughout"],
          "A", "CONJUNCTION", ["CONJUNCTION"], 2,
          "Nhân viên phải đeo thẻ nhận dạng ______ họ ở trong tòa nhà.",
          "Sau chỗ trống là mệnh đề 'they are inside...' nên cần liên từ: 'while'. 'during', 'despite', 'throughout' đều là giới từ, phải đi với danh từ."),
        q("The merger is expected to be ______ by regulators before the end of the year.",
          ["approve", "approved", "approving", "approval"],
          "B", "TENSE_VOICE", ["TENSE_VOICE", "WORD_FORM"], 3,
          "Vụ sáp nhập dự kiến sẽ được các cơ quan quản lý ______ trước cuối năm.",
          "Có 'by regulators' (tác nhân) nên dùng thể bị động 'to be approved'. 'approve' sai dạng sau 'to be', 'approving' là chủ động, 'approval' là danh từ."),
        q("Had the shipment arrived on time, the client ______ the order.",
          ["would not cancel", "did not cancel", "would not have canceled", "has not canceled"],
          "C", "CONDITIONAL", ["TENSE_VOICE"], 5,
          "Nếu lô hàng đến đúng hạn thì khách hàng đã không hủy đơn.",
          "'Had + S + V3' là câu điều kiện loại 3 đảo ngữ, mệnh đề chính dùng 'would (not) have + V3': 'would not have canceled'. Các thì còn lại không diễn tả giả định trái với quá khứ."),
        q("The warehouse manager is ______ for coordinating all outgoing shipments.",
          ["responsible", "responsive", "respectable", "respectful"],
          "A", "VOCAB_COLLOCATION", ["VOCAB_COLLOCATION", "SIMILAR_SOUND"], 2,
          "Quản lý kho ______ việc điều phối mọi lô hàng xuất đi.",
          "'be responsible for' = chịu trách nhiệm về. 'responsive' (phản hồi nhanh) thường đi với 'to'; 'respectable', 'respectful' có nghĩa khác (đáng kính, lễ phép) dù cùng dạng 'resp-'."),
    ])

    # ------------------------------------------------------------------ PART 6
    p6_passage = (
        "<p><strong>Subject:</strong> Your Recent Order #88231</p>"
        "<p>Dear Mr. Okafor,</p>"
        "<p>Thank you for your order of ergonomic office chairs. We are writing to let you know that one of the chairs <strong>(1)</strong> ______ during shipping. "
        "We have already arranged a replacement, which will be delivered to your office on Thursday. "
        "<strong>(2)</strong> ______ the replacement is delivered, please keep the damaged chair so that our courier can collect it. "
        "Collection is provided at no additional <strong>(3)</strong> ______.</p>"
        "<p><strong>(4)</strong> ______ Simply enter code SORRY10 when you place your next order.</p>"
        "<p>Sincerely,<br/>Customer Care Team, Ridgeway Office Supplies</p>"
    )
    p6 = group("p6-g1", [
        q("We are writing to let you know that one of the chairs ______ during shipping.",
          ["damages", "was damaged", "damaging", "damage"],
          "B", "TENSE_VOICE", ["TENSE_VOICE"], 1,
          "Chúng tôi viết thư để báo rằng một trong các chiếc ghế ______ trong quá trình vận chuyển.",
          "Chiếc ghế là đối tượng bị tác động, hành động xảy ra trong quá khứ → bị động quá khứ 'was damaged'. 'damages' (hiện tại chủ động), 'damaging', 'damage' đều sai cấu trúc."),
        q("______ the replacement is delivered, please keep the damaged chair so that our courier can collect it.",
          ["Once", "Despite", "Unless", "Whether"],
          "A", "CONJUNCTION", ["CONJUNCTION"], 3,
          "______ ghế thay thế được giao tới, vui lòng giữ lại chiếc bị hỏng để người giao hàng thu hồi.",
          "'Once' = ngay khi, đi với mệnh đề và hợp logic thời gian. 'Despite' là giới từ; 'Unless' (nếu không) làm sai nghĩa; 'Whether' cần 'or not' / mệnh đề danh từ."),
        q("Collection is provided at no additional ______.",
          ["costly", "costing", "cost", "costed"],
          "C", "WORD_FORM", ["WORD_FORM", "VOCAB_COLLOCATION"], 2,
          "Việc thu hồi được cung cấp mà không tốn thêm ______.",
          "'no additional + danh từ': 'cost' (cụm 'at no additional cost' = không phát sinh chi phí). 'costly' là tính từ, 'costing' và 'costed' là dạng động từ."),
        q("Choose the sentence that best fits position (4).",
          ["Our showroom is open daily from nine to six.", "Please accept this discount code as an apology for the inconvenience.",
           "The chairs are available in three colors.", "Our factory is located in Ohio."],
          "B", "SENTENCE_INSERTION", ["DISTRACTOR_KEYWORD", "NOT_MENTIONED"], 4,
          "Chọn câu phù hợp nhất cho vị trí (4). (A) Phòng trưng bày mở cửa hằng ngày từ 9 đến 6 giờ. (B) Vui lòng nhận mã giảm giá này như lời xin lỗi vì sự bất tiện. (C) Ghế có ba màu. (D) Nhà máy của chúng tôi nằm ở Ohio.",
          "Câu sau nói 'Simply enter code SORRY10' nên câu cần điền phải giới thiệu mã giảm giá: (B). Các câu khác không liên quan tới mã giảm giá hay việc đền bù."),
    ], passage=p6_passage)

    # ------------------------------------------------------------------ PART 7
    memo = (
        "<p><strong>MEMO</strong><br/>To: All Staff<br/>From: Karen Lowe, Finance Director<br/>Date: May 6<br/>Subject: Updated Travel Expense Policy</p>"
        "<p>Effective June 1, the following changes will apply to all business travel reimbursements.</p>"
        "<p>First, all expense reports must be submitted through the new online portal within ten days of the trip. Reports submitted by email or on paper will no longer be accepted.</p>"
        "<p>Second, employees must book flights through the company's travel agency, Globe Travel, to receive the corporate discount. Flights booked elsewhere will be reimbursed only up to \\$300.</p>"
        "<p>Third, meal expenses will be reimbursed at a flat rate of \\$55 per day, and itemized receipts for meals are no longer required. Hotel and taxi receipts must still be attached.</p>"
        "<p>Employees with questions should contact Mr. Daniel Cho in Accounting at extension 214. Training sessions on the portal will be offered on May 20 and May 27.</p>"
    ).replace("\\$", "$")
    job = (
        "<div class=\"doc\"><p><strong>WANTED: Warehouse Supervisor – Northgate Distribution</strong></p>"
        "<p>Northgate Distribution is seeking an experienced warehouse supervisor to manage a team of 25 employees at its Denver site.</p>"
        "<ul><li>At least three years of experience supervising a team in logistics</li><li>Knowledge of inventory software</li><li>Ability to work some weekends</li></ul>"
        "<p>Benefits: health insurance, 15 vacation days, tuition support.</p>"
        "<p>To apply, send a résumé and cover letter to hiring@northgatedist.com by June 15.</p></div>"
        "<hr/>"
        "<div class=\"doc\"><p><strong>Email</strong><br/>From: Samuel Reyes<br/>To: hiring@northgatedist.com<br/>Date: June 10<br/>Subject: Warehouse Supervisor Position</p>"
        "<p>Dear Hiring Manager,</p><p>I am writing to apply for the warehouse supervisor position. For the past four years, I have managed a team of 18 workers at Pacific Freight in Portland, "
        "where I introduced an inventory tracking system that reduced shipping errors by 30 percent. I am willing to relocate to Denver and can work weekends. "
        "However, my cover letter is not ready yet; I will send it by June 13 along with two references. My résumé is attached.</p><p>Sincerely,<br/>Samuel Reyes</p></div>"
    )
    p7 = [
        group("p7-g1", [
            q("What is the purpose of the memo?",
              ["To introduce a new travel agency.", "To explain revised reimbursement rules.", "To request payment for a trip.", "To schedule portal training."],
              "B", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 1,
              "Mục đích của bản ghi nhớ là gì? (A) Giới thiệu đại lý du lịch mới. (B) Giải thích quy định hoàn chi phí đã sửa đổi. (C) Đề nghị thanh toán chuyến đi. (D) Lên lịch đào tạo cổng thông tin.",
              "Tiêu đề 'Updated Travel Expense Policy' và nội dung liệt kê các thay đổi về hoàn chi phí → (B). (A) và (D) chỉ là chi tiết phụ (Globe Travel đã là đại lý hiện có; đào tạo chỉ là một dòng cuối)."),
            q("What is indicated about meal expenses?",
              ["They require itemized receipts.", "They are capped at \\$300.", "They are reimbursed at a fixed daily amount.", "They must be submitted on paper."],
              "C", "DETAIL", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 3,
              "Điều gì được nêu về chi phí ăn uống? (A) Cần hóa đơn chi tiết. (B) Giới hạn ở 300 đô. (C) Được hoàn với mức cố định mỗi ngày. (D) Phải nộp bằng giấy.",
              "'flat rate of $55 per day' = mức cố định mỗi ngày (C). (A) ngược lại: 'no longer required'. (B) $300 là giới hạn cho vé máy bay đặt ngoài. (D) báo cáo giấy không còn được chấp nhận."),
            q("What will happen if an employee books a flight with another company?",
              ["The employee will be reimbursed up to a limit.", "The report will be rejected.", "The employee must attend training.", "The corporate discount will double."],
              "A", "INFERENCE", ["PARAPHRASE", "NOT_MENTIONED"], 4,
              "Điều gì xảy ra nếu nhân viên đặt vé với công ty khác? (A) Được hoàn tiền tối đa đến một mức giới hạn. (B) Báo cáo sẽ bị từ chối. (C) Phải tham dự đào tạo. (D) Ưu đãi doanh nghiệp tăng gấp đôi.",
              "'Flights booked elsewhere will be reimbursed only up to $300' = vẫn được hoàn nhưng có giới hạn (A). (B) quá mạnh: văn bản không nói bị từ chối. (C), (D) không liên quan."),
        ], passage=memo.replace("\\$", "$")),
        group("p7-g2", [
            q("What is indicated about Mr. Reyes?",
              ["He has worked at Northgate before.", "He is unable to work weekends.", "He is willing to relocate.", "He recently completed a degree."],
              "C", "DETAIL", ["PARAPHRASE", "NOT_MENTIONED"], 3,
              "Điều gì được nêu về ông Reyes? (A) Từng làm ở Northgate. (B) Không thể làm cuối tuần. (C) Sẵn sàng chuyển chỗ ở. (D) Vừa hoàn thành bằng cấp.",
              "Email: 'I am willing to relocate to Denver' (C). (B) ngược lại: ông 'can work weekends'. (A) ông làm ở Pacific Freight. (D) không đề cập."),
            q("Which requirement in the advertisement does Mr. Reyes meet?",
              ["Familiarity with Spanish.", "A degree in logistics.", "Willingness to work holidays.", "Experience supervising a team for at least three years."],
              "D", "CROSS_REFERENCE", ["NOT_MENTIONED", "PARAPHRASE"], 5,
              "Yêu cầu nào trong quảng cáo mà ông Reyes đáp ứng? (A) Biết tiếng Tây Ban Nha. (B) Bằng cấp về logistics. (C) Sẵn sàng làm ngày lễ. (D) Có kinh nghiệm giám sát đội nhóm ít nhất ba năm.",
              "Quảng cáo yêu cầu ít nhất ba năm giám sát; email nói 'for the past four years, I have managed a team of 18 workers' → đáp ứng (D). (A), (B), (C) không có trong quảng cáo; 'some weekends' khác với 'holidays'."),
        ], passage=job),
    ]

    exam = {
        "code": "TP-MINI-02", "title": "ToeicPulse Business Test 02", "type": "FULL", "durationSec": 2700,
        "parts": [
            part(1, INSTR[1], p1), part(2, INSTR[2], p2g), part(3, INSTR[3], p3), part(4, INSTR[4], p4),
            part(5, INSTR[5], [p5]), part(6, INSTR[6], [p6]), part(7, INSTR[7], p7),
        ],
    }
    return finalize(exam)
