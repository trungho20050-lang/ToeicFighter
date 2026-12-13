# -*- coding: utf-8 -*-
"""TP-MINI-01 – ToeicPulse Mini Test 01 (original content)."""
from exam_lib import q, group, part, INSTR, finalize


def build():
    # ------------------------------------------------------------------ PART 1
    p1 = [
        group("p1-g1", [q(
            "", ["A man is pouring coffee for the group.",
                 "A woman is pointing at a presentation screen.",
                 "The employees are packing their briefcases.",
                 "Someone is hanging a picture on the wall."],
            "B", "PHOTO_ACTION", ["DISTRACTOR_KEYWORD"], 1,
            "(A) Một người đàn ông đang rót cà phê cho cả nhóm. (B) Một người phụ nữ đang chỉ vào màn hình thuyết trình. (C) Các nhân viên đang xếp cặp tài liệu. (D) Ai đó đang treo một bức tranh lên tường.",
            "Trong tranh, người phụ nữ đứng và chỉ tay vào màn hình biểu đồ nên (B) đúng. (A) 'coffee' gây nhiễu vì trên bàn chỉ có laptop và tài liệu, không ai rót cà phê. (C) 'packing briefcases' không đúng vì mọi người đang ngồi họp. (D) không có ai treo tranh. Mẹo Part 1: nghe động từ chỉ hành động và đối chiếu với người trong tranh.")],
            image="images/p1-office-meeting.svg", audio="audio/tp1-p1-g1.wav", accent="US",
            transcript=[("Narrator", "Number one. Look at the picture marked number one."),
                        ("Narrator", "A. A man is pouring coffee for the group."),
                        ("Narrator", "B. A woman is pointing at a presentation screen."),
                        ("Narrator", "C. The employees are packing their briefcases."),
                        ("Narrator", "D. Someone is hanging a picture on the wall.")]),
        group("p1-g2", [q(
            "", ["A truck is being washed.",
                 "Some shelves are being assembled.",
                 "A worker is pushing a cart loaded with boxes.",
                 "Boxes are scattered across a road."],
            "C", "PHOTO_ACTION", ["DISTRACTOR_KEYWORD", "TENSE_VOICE"], 2,
            "(A) Một chiếc xe tải đang được rửa. (B) Mấy cái kệ đang được lắp ráp. (C) Một công nhân đang đẩy xe chở đầy thùng hàng. (D) Các thùng hàng nằm rải rác trên đường.",
            "Người công nhân đang đẩy xe chở thùng hàng nên (C) đúng. (A) và (B) dùng thể bị động tiếp diễn ('is being washed', 'are being assembled') mô tả hành động mà không ai đang thực hiện trong tranh; xe tải và kệ chỉ là bối cảnh. (D) 'scattered' sai vì thùng được xếp gọn. Bẫy: từ khóa có trong tranh (truck, shelves, boxes) nhưng hành động sai.")],
            image="images/p1-warehouse-loading.svg", audio="audio/tp1-p1-g2.wav", accent="UK",
            transcript=[("Narrator", "Number two. Look at the picture marked number two."),
                        ("Narrator", "A. A truck is being washed."),
                        ("Narrator", "B. Some shelves are being assembled."),
                        ("Narrator", "C. A worker is pushing a cart loaded with boxes."),
                        ("Narrator", "D. Boxes are scattered across a road.")]),
        group("p1-g3", [q(
            "", ["Customers are seated at outdoor tables.",
                 "A menu is being printed.",
                 "A cashier is counting money on the floor.",
                 "A server is handing a beverage to a customer."],
            "D", "PHOTO_ACTION", ["PARAPHRASE", "TENSE_VOICE"], 3,
            "(A) Khách hàng đang ngồi ở bàn ngoài trời. (B) Thực đơn đang được in. (C) Một thu ngân đang đếm tiền trên sàn. (D) Một nhân viên phục vụ đang đưa đồ uống cho khách.",
            "Ở quầy cà phê, nhân viên đưa một cốc đồ uống cho khách nên (D) đúng; 'beverage' là cách diễn đạt khác (paraphrase) của 'coffee/cup'. (A) không có bàn ngoài trời. (B) thực đơn chỉ treo trên bảng, không ai in. (C) không có ai đếm tiền, càng không phải trên sàn. Hãy quen với việc đề thay danh từ cụ thể bằng từ chung hơn.")],
            image="images/p1-cafe-counter.svg", audio="audio/tp1-p1-g3.wav", accent="AU",
            transcript=[("Narrator", "Number three. Look at the picture marked number three."),
                        ("Narrator", "A. Customers are seated at outdoor tables."),
                        ("Narrator", "B. A menu is being printed."),
                        ("Narrator", "C. A cashier is counting money on the floor."),
                        ("Narrator", "D. A server is handing a beverage to a customer.")]),
    ]

    # ------------------------------------------------------------------ PART 2
    def p2(key, accent, question, answers, **kw):
        spk = kw.pop("speakers", ("Man", "Woman"))
        tr = [(spk[0], question)] + [(spk[1], a) for a in answers]
        return group(key, [q("", answers, kw["ans"], kw["skill"], kw["traps"], kw["diff"], kw["vi"], kw["ex"])],
                     audio=f"audio/tp1-{key}.wav", accent=accent, transcript=tr)

    p2g = [
        p2("p2-g1", "US", "When does the quarterly report need to be submitted?",
           ["By the end of this week.", "In the conference room on the third floor.", "Yes, I reported it yesterday."],
           ans="A", skill="WH_QUESTION", traps=["SIMILAR_SOUND"], diff=1,
           vi="Khi nào cần nộp báo cáo quý? (A) Trước cuối tuần này. (B) Trong phòng họp ở tầng ba. (C) Vâng, hôm qua tôi đã báo cáo rồi.",
           ex="Câu hỏi 'When' cần đáp án chỉ thời gian: 'By the end of this week'. (B) trả lời cho 'Where'. (C) 'reported' nghe gần giống 'report' (bẫy âm/từ lặp) và 'Yes' không hợp với câu hỏi Wh-."),
        p2("p2-g2", "UK", "Why was the shipment delayed?",
           ["It was shipped by express mail.", "There was a problem at customs.", "About two hundred boxes."],
           ans="B", skill="WH_QUESTION", traps=["DISTRACTOR_KEYWORD"], diff=2,
           vi="Tại sao lô hàng bị trễ? (A) Nó được gửi bằng chuyển phát nhanh. (B) Có vấn đề ở hải quan. (C) Khoảng hai trăm thùng.",
           ex="'Why' cần lý do: 'a problem at customs'. (A) lặp ý 'shipped' nhưng nói về cách gửi chứ không phải lý do trễ. (C) trả lời cho 'How many'."),
        p2("p2-g3", "AU", "Could you send me the updated invoice?",
           ["No, the voice was too low.", "Yes, it was an excellent trip.", "Sure, I'll email it to you this afternoon."],
           ans="C", skill="REQUEST_RESPONSE", traps=["SIMILAR_SOUND"], diff=2,
           vi="Bạn có thể gửi cho tôi hóa đơn đã cập nhật được không? (A) Không, giọng nói quá nhỏ. (B) Vâng, đó là một chuyến đi tuyệt vời. (C) Chắc chắn, chiều nay tôi sẽ gửi email cho bạn.",
           ex="Đây là lời yêu cầu lịch sự; (C) đồng ý và nêu thời điểm thực hiện. (A) 'voice' nghe gần giống 'invoice' (SIMILAR_SOUND) nhưng vô nghĩa. (B) 'Yes' đúng dạng nhưng nội dung về chuyến đi, không liên quan."),
        p2("p2-g4", "CA", "Who is going to lead the new hire orientation?",
           ["At nine o'clock in the lobby.", "Ms. Petrov from Human Resources.", "Our new hires are all engineers."],
           ans="B", skill="WH_QUESTION", traps=["DISTRACTOR_KEYWORD", "WRONG_SPEAKER"], diff=3,
           vi="Ai sẽ dẫn buổi định hướng nhân viên mới? (A) Lúc chín giờ ở sảnh. (B) Cô Petrov của phòng Nhân sự. (C) Các nhân viên mới của chúng tôi đều là kỹ sư.",
           ex="'Who' cần tên người/bộ phận: 'Ms. Petrov from Human Resources'. (A) trả lời cho 'When/Where'. (C) lặp từ 'new hires' nhưng không nói ai dẫn buổi định hướng."),
        p2("p2-g5", "US", "Haven't the printers been repaired yet?",
           ["Yes, I printed ten copies.", "The repair costs are listed on page two.", "The technician is scheduled to come this afternoon."],
           ans="C", skill="NEGATIVE_QUESTION", traps=["DISTRACTOR_KEYWORD", "TENSE_VOICE"], diff=3,
           vi="Máy in vẫn chưa được sửa à? (A) Vâng, tôi đã in mười bản. (B) Chi phí sửa chữa được liệt kê ở trang hai. (C) Kỹ thuật viên dự kiến đến vào chiều nay.",
           ex="Câu hỏi phủ định hỏi về tình trạng sửa chữa; (C) ngầm cho biết chưa sửa và nêu lịch hẹn. (A) lặp 'printed/printers'. (B) lặp 'repair' nhưng nói về chi phí, không trả lời tình trạng."),
        p2("p2-g6", "UK", "You're attending the budget workshop, aren't you?",
           ["I have a conflict with a client call.", "It's well within our budget.", "Over at the front desk."],
           ans="A", skill="TAG_QUESTION", traps=["DISTRACTOR_KEYWORD", "PARAPHRASE"], diff=5,
           vi="Bạn sẽ tham dự buổi hội thảo ngân sách, đúng không? (A) Tôi bị trùng lịch với một cuộc gọi khách hàng. (B) Nó nằm trong ngân sách của chúng ta. (C) Ở ngay quầy lễ tân.",
           ex="Đáp án gián tiếp: không nói 'No' nhưng 'I have a conflict' ngụ ý không tham dự được. (B) lặp từ 'budget' (bẫy từ khóa). (C) trả lời cho 'Where'. Câu hỏi đuôi thường được trả lời gián tiếp ở mức 800+."),
    ]

    # ------------------------------------------------------------------ PART 3
    p3 = [
        group("p3-g1", [
            q("What problem are the speakers discussing?",
              ["A product launch has been canceled.", "A supplier's shipment has not arrived.",
               "A warehouse team is short-staffed.", "A price quote is incorrect."],
              "B", "MAIN_IDEA", ["PARAPHRASE"], 1,
              "Những người nói đang thảo luận vấn đề gì? (A) Buổi ra mắt sản phẩm bị hủy. (B) Lô hàng của nhà cung cấp chưa đến. (C) Đội kho thiếu người. (D) Báo giá bị sai.",
              "Người phụ nữ hỏi hàng bao bì 'arrive yet?' và người đàn ông nói xe tải bị kẹt ở biên giới → lô hàng chưa đến (B). (A) buổi ra mắt vẫn diễn ra thứ Sáu. (C) và (D) chưa được đề cập."),
            q("What does the man suggest doing?",
              ["Postponing the launch until next week.", "Hiring temporary warehouse workers.",
               "Asking another company for materials.", "Driving to the border."],
              "C", "SUGGESTION", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 2,
              "Người đàn ông đề nghị làm gì? (A) Hoãn buổi ra mắt sang tuần sau. (B) Thuê công nhân kho tạm thời. (C) Nhờ một công ty khác cung cấp vật liệu. (D) Lái xe tới biên giới.",
              "Anh ta nói 'I could ask our other supplier, Delta Pack' = hỏi công ty khác về vật liệu (C). (A) chưa ai đề xuất hoãn. (B) 'warehouse team' được nhắc nhưng không có đề xuất thuê thêm. (D) 'border' chỉ là nơi xe tải bị kẹt."),
            q("What will the man send to the woman by noon?",
              ["A revised schedule.", "A customs form.", "A notice for the marketing team.", "Some price information."],
              "D", "FUTURE_ACTION", ["WRONG_SPEAKER", "PARAPHRASE"], 3,
              "Người đàn ông sẽ gửi gì cho người phụ nữ trước buổi trưa? (A) Lịch trình sửa đổi. (B) Biểu mẫu hải quan. (C) Thông báo cho nhóm marketing. (D) Thông tin về giá.",
              "Anh ta nói 'send you the prices by noon' → 'price information' (D). (C) là việc của người phụ nữ ('I'll let the marketing team know') – bẫy nhầm người nói. (B) 'paperwork' là vấn đề của nhà cung cấp, không phải việc anh ấy gửi."),
        ], audio="audio/tp1-p3-g1.wav", accent="US", transcript=[
            ("Woman", "Hi Daniel, did the packaging materials from Greenway Supplies arrive yet? We need them for Friday's product launch."),
            ("Man", "Not yet. I just called them, and they said the truck is stuck at the border because of missing paperwork."),
            ("Woman", "That's a problem. Our warehouse team needs at least two days to pack everything."),
            ("Man", "I know. I could ask our other supplier, Delta Pack, if they have anything in stock. Their warehouse is only an hour away."),
            ("Woman", "Good idea. Please get a quote, and I'll let the marketing team know about the possible delay."),
            ("Man", "Will do. I'll call them right now and send you the prices by noon."),
        ]),
        group("p3-g2", [
            q("Why is the man calling?",
              ["To arrange an interview.", "To offer her a promotion.", "To ask about an insurance claim.", "To confirm a delivery."],
              "A", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 1,
              "Tại sao người đàn ông gọi điện? (A) Để sắp xếp một buổi phỏng vấn. (B) Để đề nghị thăng chức. (C) Để hỏi về yêu cầu bồi thường bảo hiểm. (D) Để xác nhận giao hàng.",
              "Anh ta nói 'We'd like to invite you for an interview' (A). (C) 'Brightline Insurance' là tên công ty, gây nhiễu từ khóa 'insurance'. (B) cô ấy mới ứng tuyển, chưa có chuyện thăng chức."),
            q("Why does the woman ask to change the time?",
              ["She will be traveling.", "She is working that morning.", "She has a class.", "She has a medical appointment."],
              "D", "DETAIL", ["PARAPHRASE"], 3,
              "Tại sao người phụ nữ xin đổi giờ? (A) Cô ấy sẽ đi công tác/du lịch. (B) Cô ấy phải làm việc sáng hôm đó. (C) Cô ấy có lớp học. (D) Cô ấy có lịch khám bệnh.",
              "Cô nói 'I have a dental appointment that morning' – 'dental appointment' được diễn đạt lại thành 'medical appointment' (D). Các lựa chọn khác không được nhắc đến."),
            q("What is the woman told about the company?",
              ["It is hiring several coordinators.", "It has moved to a new building.", "It reimburses travel expenses.", "It closes on Tuesdays."],
              "B", "DETAIL", ["NOT_MENTIONED", "PARAPHRASE"], 4,
              "Người phụ nữ được cho biết điều gì về công ty? (A) Đang tuyển nhiều điều phối viên. (B) Đã chuyển sang tòa nhà mới. (C) Hoàn trả chi phí đi lại. (D) Đóng cửa vào thứ Ba.",
              "'we've moved to the new building on Maple Avenue' = 'relocated/moved to a new building' (B). (A) chỉ có một vị trí được nhắc. (C) và (D) không được nói tới – 'Tuesday' chỉ là ngày phỏng vấn, bẫy từ khóa."),
        ], audio="audio/tp1-p3-g2.wav", accent="UK", transcript=[
            ("Man", "Good morning, Ms. Clarke. This is Oliver from Brightline Insurance. I'm calling about your application for the accounts coordinator position."),
            ("Woman", "Oh, hello. Thank you for getting back to me."),
            ("Man", "We'd like to invite you for an interview. Would next Tuesday at ten o'clock work for you?"),
            ("Woman", "I'm afraid I have a dental appointment that morning. Would the afternoon be possible?"),
            ("Man", "Let me check. Yes, we have an opening at two thirty. Please bring a copy of your résumé and two references."),
            ("Woman", "Great. Should I go to the main office on Harbor Street?"),
            ("Man", "Actually, we've moved to the new building on Maple Avenue, next to the post office. Parking is free for visitors."),
        ]),
    ]

    # ------------------------------------------------------------------ PART 4
    p4 = [
        group("p4-g1", [
            q("Where is the announcement most likely being made?",
              ["At a home goods store.", "At a restaurant.", "At a garden club.", "At a hardware warehouse."],
              "A", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 1,
              "Thông báo này có khả năng được phát ở đâu? (A) Tại cửa hàng đồ gia dụng. (B) Tại nhà hàng. (C) Tại câu lạc bộ làm vườn. (D) Tại kho vật liệu xây dựng.",
              "Người nói chào 'Thank you for visiting Mason's Home Goods' và nói về giảm giá cookware → cửa hàng đồ gia dụng (A). (C) 'garden section' chỉ là một khu trong cửa hàng."),
            q("What will customers receive if they spend more than one hundred dollars?",
              ["A discount card.", "A pair of heat-resistant gloves.", "A cookware set.", "A gift voucher."],
              "B", "DETAIL", ["PARAPHRASE"], 3,
              "Khách chi hơn một trăm đô la sẽ nhận được gì? (A) Thẻ giảm giá. (B) Một đôi găng tay chịu nhiệt. (C) Bộ nồi chảo. (D) Phiếu quà tặng.",
              "'a free set of oven mitts' = găng tay lót nồi → 'heat-resistant gloves' (B) là cách diễn đạt khác. (C) cookware được giảm 20% chứ không phải quà tặng. (A) thẻ Rewards Club là cho hội viên."),
            q("What does the speaker say about the garden section?",
              ["It offers extra discounts.", "It has moved to the first floor.", "It is not currently open.", "It requires a membership."],
              "C", "DETAIL", ["PARAPHRASE"], 2,
              "Người nói nói gì về khu vườn? (A) Có thêm giảm giá. (B) Đã chuyển xuống tầng một. (C) Hiện chưa mở cửa. (D) Yêu cầu có thẻ thành viên.",
              "'temporarily closed for renovation' = 'not currently open' (C). (D) 'membership' liên quan Rewards Club chứ không phải khu vườn; (B) chỉ có quầy thu ngân ở tầng một."),
        ], audio="audio/tp1-p4-g1.wav", accent="AU", transcript=[
            ("Announcer", "Attention, shoppers. Thank you for visiting Mason's Home Goods. Our annual kitchen sale begins today and runs through Sunday. Take twenty percent off all cookware and small appliances. Customers who spend more than one hundred dollars will also receive a free set of oven mitts. Please note that the garden section on the second floor is temporarily closed for renovation. The cashier on the first floor can help with any questions. And remember, members of our Rewards Club can enjoy an additional five percent off by showing their card at checkout."),
        ]),
        group("p4-g2", [
            q("What is the problem?",
              ["A laptop has been lost.", "A printer is jammed.", "A software update was not installed.", "A password has expired."],
              "C", "MAIN_IDEA", ["PARAPHRASE"], 2,
              "Vấn đề là gì? (A) Laptop bị mất. (B) Máy in bị kẹt giấy. (C) Bản cập nhật phần mềm chưa được cài. (D) Mật khẩu hết hạn.",
              "'didn't receive last night's security update' = bản cập nhật chưa được cài (C). Các phương án còn lại không được nhắc."),
            q("What does the speaker ask the listener to do?",
              ["Restart the computer immediately.", "Submit a work request online.", "Update a password.", "Avoid restarting a device."],
              "D", "REQUEST", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 4,
              "Người nói yêu cầu người nghe làm gì? (A) Khởi động lại máy ngay. (B) Gửi yêu cầu công việc trực tuyến. (C) Đổi mật khẩu. (D) Không khởi động lại thiết bị.",
              "'Please don't restart it' = 'Avoid restarting a device' (D). (A) ngược lại hoàn toàn: bẫy bỏ sót từ phủ định 'don't'. (B) và (C) không được nhắc."),
            q("According to the speaker, what can the listener get from the help desk?",
              ["An employee badge.", "A temporary laptop.", "A security update.", "A phone extension."],
              "B", "DETAIL", ["DISTRACTOR_KEYWORD", "PARAPHRASE"], 2,
              "Theo người nói, người nghe có thể nhận gì ở bàn hỗ trợ? (A) Thẻ nhân viên. (B) Một laptop tạm thời. (C) Bản cập nhật bảo mật. (D) Số máy lẻ.",
              "'borrow one of our spare ones' (laptop dự phòng) = 'temporary laptop' (B). (A) 'badge' là thứ phải xuất trình, không phải nhận. (D) số máy lẻ chỉ là để gọi."),
        ], audio="audio/tp1-p4-g2.wav", accent="CA", transcript=[
            ("Priya", "Hello, this is Priya from the IT Support Desk, returning your call about the problem with your laptop. I've checked the system log, and it looks like your computer didn't receive last night's security update. Please don't restart it until I get there. I'll come to your office at about three o'clock this afternoon, but if you need the laptop earlier for a presentation, you can borrow one of our spare ones from the help desk on the fourth floor. Just show your employee badge. If you have any other questions, call me at extension five oh two seven."),
        ]),
    ]

    # ------------------------------------------------------------------ PART 5
    p5 = group("p5-g1", [
        q("The new accounting software will be ______ to all employees by the end of the month.",
          ["availability", "availably", "available", "avail"],
          "C", "WORD_FORM", ["WORD_FORM"], 2,
          "Phần mềm kế toán mới sẽ ______ cho tất cả nhân viên vào cuối tháng. (available = có sẵn)",
          "Sau 'will be' cần một tính từ làm bổ ngữ: 'available'. 'availability' là danh từ, 'availably' không tồn tại, 'avail' là động từ."),
        q("Ms. Tanaka was promoted ______ she exceeded her sales targets for three consecutive quarters.",
          ["despite", "unless", "although", "because"],
          "D", "CONJUNCTION", ["CONJUNCTION"], 2,
          "Cô Tanaka được thăng chức ______ cô ấy vượt chỉ tiêu doanh số ba quý liên tiếp.",
          "Cần liên từ chỉ nguyên nhân + mệnh đề: 'because'. 'despite' là giới từ (không đi với mệnh đề), 'unless' = trừ khi, 'although' = mặc dù (nghĩa ngược)."),
        q("All invoices must be submitted ______ the finance department before the fifth of each month.",
          ["into", "to", "at", "onto"],
          "B", "PREPOSITION", ["PREPOSITION"], 3,
          "Tất cả hóa đơn phải được nộp ______ phòng tài chính trước ngày mùng 5 mỗi tháng.",
          "'submit something to + người/bộ phận' là cách dùng chuẩn: 'to'. 'into', 'onto' chỉ chuyển động vào/lên bề mặt; 'at' không đi với submit trong nghĩa này."),
        q("Mr. Alvarez, ______ proposal was accepted by the board, will lead the expansion project.",
          ["who", "which", "whom", "whose"],
          "D", "RELATIVE_PRONOUN", ["WORD_FORM"], 5,
          "Ông Alvarez, người có đề xuất được hội đồng chấp nhận, sẽ dẫn dắt dự án mở rộng.",
          "Sau chỗ trống là danh từ 'proposal' và có quan hệ sở hữu (đề xuất của ông) nên dùng 'whose'. 'who/whom' thay thế người nhưng không đứng trước danh từ sở hữu; 'which' dùng cho vật."),
        q("The company offers a generous ______ package, including health insurance and paid leave.",
          ["compensate", "compensation", "compensating", "compensated"],
          "B", "WORD_FORM", ["WORD_FORM", "VOCAB_COLLOCATION"], 3,
          "Công ty đưa ra một gói ______ hào phóng, bao gồm bảo hiểm y tế và nghỉ phép có lương.",
          "'compensation package' là cụm danh từ ghép (gói đãi ngộ): cần danh từ 'compensation' đứng trước 'package'. Các dạng còn lại là động từ/phân từ không tạo thành collocation này."),
        q("Before signing the contract, please ______ the terms carefully with your legal advisor.",
          ["discuss", "talk", "speak", "tell"],
          "A", "VOCAB_COLLOCATION", ["VOCAB_COLLOCATION", "PREPOSITION"], 4,
          "Trước khi ký hợp đồng, hãy ______ các điều khoản kỹ lưỡng với cố vấn pháp lý.",
          "'discuss' là ngoại động từ, đi thẳng với tân ngữ 'the terms' (discuss something with someone). 'talk/speak' cần giới từ 'about/of'; 'tell' cần tân ngữ người."),
    ])

    # ------------------------------------------------------------------ PART 6
    p6_passage = (
        "<p><strong>MEMO</strong><br/>To: All Employees<br/>From: Facilities Department<br/>Subject: Parking Lot Maintenance</p>"
        "<p>The east parking lot will be closed from Monday, June 10, through Wednesday, June 12, so that workers can repave the surface. "
        "During this <strong>(1)</strong> ______, employees are asked to park in the north lot, which has about eighty additional spaces. "
        "<strong>(2)</strong> ______ the north lot fills quickly, a free shuttle will run between Gate 4 and the main entrance every ten minutes.</p>"
        "<p>Visitors should check in at the front desk, where they will receive a temporary pass <strong>(3)</strong> ______ they must display on the dashboard. "
        "<strong>(4)</strong> ______ Thank you for your cooperation.</p>"
    )
    p6 = group("p6-g1", [
        q("During this ______, employees are asked to park in the north lot, which has about eighty additional spaces.",
          ["periodic", "period", "periodically", "periods"],
          "B", "WORD_FORM", ["WORD_FORM"], 1,
          "Trong ______ này, nhân viên được yêu cầu đỗ xe ở bãi phía bắc.",
          "Sau 'this' (từ hạn định số ít) cần danh từ số ít: 'period'. 'periodic' là tính từ, 'periodically' là trạng từ, 'periods' là số nhiều nên sai hòa hợp với 'this'."),
        q("______ the north lot fills quickly, a free shuttle will run between Gate 4 and the main entrance every ten minutes.",
          ["Despite", "Unless", "Because", "Whereas"],
          "C", "CONJUNCTION", ["CONJUNCTION"], 3,
          "______ bãi phía bắc nhanh đầy, một xe đưa đón miễn phí sẽ chạy giữa Cổng 4 và lối vào chính.",
          "Mệnh đề sau là lý do/điều kiện nên 'Because' hợp nghĩa. 'Despite' là giới từ (không đi với mệnh đề), 'Unless' (trừ khi) và 'Whereas' (trong khi đó/đối lập) làm sai logic."),
        q("Visitors should check in at the front desk, where they will receive a temporary pass ______ they must display on the dashboard.",
          ["who", "which", "what", "where"],
          "B", "RELATIVE_PRONOUN", ["WORD_FORM"], 2,
          "Khách phải đăng ký ở quầy lễ tân, nơi họ nhận thẻ tạm ______ họ phải đặt trên bảng điều khiển xe.",
          "Chỗ trống cần đại từ quan hệ thay cho vật 'pass' và làm tân ngữ của 'display': 'which'. 'who' dùng cho người; 'what' không có tiền ngữ; 'where' chỉ nơi chốn."),
        q("Choose the sentence that best completes the memo at position (4).",
          ["The cafeteria will reopen in July.", "Please submit expense reports by Friday.",
           "Bicycle racks are available near Gate 2.", "We apologize for the inconvenience this may cause."],
          "D", "SENTENCE_INSERTION", ["DISTRACTOR_KEYWORD", "NOT_MENTIONED"], 4,
          "Chọn câu phù hợp nhất để điền vào vị trí (4) của thông báo. (A) Căng-tin sẽ mở lại vào tháng Bảy. (B) Vui lòng nộp báo cáo chi phí trước thứ Sáu. (C) Giá để xe đạp có ở gần Cổng 2. (D) Chúng tôi xin lỗi vì sự bất tiện này.",
          "Câu cần nằm ngay trước 'Thank you for your cooperation' và nối mạch về việc đóng bãi xe: lời xin lỗi (D). (A), (B) lạc đề; (C) tuy liên quan đến việc đi lại nhưng đề cập một thông tin mới không có trong đoạn."),
    ], passage=p6_passage)

    # ------------------------------------------------------------------ PART 7
    art = (
        "<h4>Brightway Logistics Opens New Distribution Center</h4>"
        "<p><em>SPOKANE, March 4</em> – Brightway Logistics, a regional shipping company based in Tacoma, announced on Monday the opening of its third distribution center in Spokane. "
        "The 40,000-square-foot facility will employ 120 workers by the end of the year and is expected to cut delivery times to eastern Washington customers from three days to one.</p>"
        "<p>\"Our clients have asked for faster service for years,\" said CEO Rebecca Hall. \"This location lets us deliver on that promise.\"</p>"
        "<p>The company will hold a hiring fair at the Spokane Convention Center on Saturday, March 9, from 10 A.M. to 4 P.M. Applicants are encouraged to bring a résumé. "
        "Positions include forklift operators, dispatchers, and customer service representatives. Brightway also plans to add a fourth center in Boise next year, pending approval from city officials.</p>"
    )
    dbl = (
        "<div class=\"doc\"><p><strong>Email</strong><br/>From: Marcus Webb &lt;mwebb@halcyonfoods.com&gt;<br/>To: Elena Ruiz &lt;eruiz@halcyonfoods.com&gt;<br/>Date: October 3<br/>Subject: Supplier visit</p>"
        "<p>Elena,</p><p>The representatives from Coastline Packaging will visit our plant on October 17 to discuss next year's contract. I'd like you to join the afternoon session, since you handle our quality inspections. "
        "Their visit schedule is below. Please note that lunch has been moved to the staff cafeteria because the executive dining room is being painted. Also, could you bring the defect reports from the third quarter?</p><p>Thanks,<br/>Marcus</p></div>"
        "<hr/>"
        "<div class=\"doc\"><p><strong>Coastline Packaging Visit – October 17</strong></p><table>"
        "<tr><td>9:00 A.M.</td><td>Welcome and plant tour (Gina Park, Operations)</td></tr>"
        "<tr><td>10:30 A.M.</td><td>Presentation: Packaging Innovations (Coastline team)</td></tr>"
        "<tr><td>12:00 P.M.</td><td>Lunch (Staff Cafeteria)</td></tr>"
        "<tr><td>1:30 P.M.</td><td>Quality standards discussion (Elena Ruiz, Quality Control)</td></tr>"
        "<tr><td>3:00 P.M.</td><td>Contract negotiation (Marcus Webb, Purchasing)</td></tr>"
        "<tr><td>4:30 P.M.</td><td>Closing remarks</td></tr></table></div>"
    )
    p7 = [
        group("p7-g1", [
            q("What is the purpose of the article?",
              ["To describe a delivery delay.", "To advertise discounted shipping.", "To introduce a new CEO.", "To announce the opening of a facility."],
              "D", "MAIN_IDEA", ["DISTRACTOR_KEYWORD"], 1,
              "Mục đích của bài báo là gì? (A) Mô tả sự chậm trễ giao hàng. (B) Quảng cáo giảm giá vận chuyển. (C) Giới thiệu CEO mới. (D) Thông báo khai trương một cơ sở.",
              "Câu mở đầu: 'announced ... the opening of its third distribution center' → (D). (A) chỉ nhắc rút ngắn thời gian giao hàng. (C) CEO Rebecca Hall chỉ được trích lời, không phải người mới."),
            q("What will happen on March 9?",
              ["A new facility will be constructed.", "A Boise center will open.", "A hiring event will be held.", "A new CEO will speak."],
              "C", "DETAIL", ["PARAPHRASE", "DISTRACTOR_KEYWORD"], 2,
              "Điều gì sẽ diễn ra vào ngày 9 tháng 3? (A) Một cơ sở mới sẽ được xây. (B) Trung tâm Boise sẽ khai trương. (C) Một sự kiện tuyển dụng sẽ được tổ chức. (D) CEO mới sẽ phát biểu.",
              "'hold a hiring fair ... on Saturday, March 9' = 'a hiring event will be held' (C). (B) Boise là kế hoạch của năm sau."),
            q("What is indicated about the Boise center?",
              ["It has not yet received final approval.", "It will employ 120 workers.", "It opened in March.", "It is the company's headquarters."],
              "A", "INFERENCE", ["PARAPHRASE", "NOT_MENTIONED"], 4,
              "Điều gì được nêu về trung tâm Boise? (A) Chưa nhận được phê duyệt cuối cùng. (B) Sẽ tuyển 120 công nhân. (C) Khai trương vào tháng Ba. (D) Là trụ sở chính của công ty.",
              "'pending approval from city officials' = đang chờ phê duyệt, tức chưa được duyệt (A). (B) 120 là số nhân viên ở Spokane. (D) trụ sở ở Tacoma ('based in Tacoma')."),
        ], passage=art),
        group("p7-g2", [
            q("Why does Mr. Webb ask Ms. Ruiz to join the visit?",
              ["She is in charge of the cafeteria.", "She leads the contract negotiation.", "She oversees quality inspections.", "She works for Coastline Packaging."],
              "C", "DETAIL", ["PARAPHRASE", "WRONG_SPEAKER"], 3,
              "Tại sao ông Webb mời bà Ruiz tham gia buổi thăm? (A) Bà phụ trách căng-tin. (B) Bà dẫn dắt đàm phán hợp đồng. (C) Bà giám sát việc kiểm tra chất lượng. (D) Bà làm việc cho Coastline Packaging.",
              "Email: 'since you handle our quality inspections' = 'oversees quality inspections' (C). (B) ông Webb mới là người đàm phán hợp đồng theo lịch. (D) Coastline là bên nhà cung cấp."),
            q("What will Ms. Ruiz most likely be doing at 1:30 P.M.?",
              ["Leading a plant tour.", "Watching a presentation.", "Negotiating a contract.", "Taking part in a quality discussion."],
              "D", "CROSS_REFERENCE", ["DISTRACTOR_KEYWORD", "PARAPHRASE"], 4,
              "Lúc 1:30 chiều bà Ruiz nhiều khả năng đang làm gì? (A) Dẫn tham quan nhà máy. (B) Xem thuyết trình. (C) Đàm phán hợp đồng. (D) Tham gia buổi thảo luận về chất lượng.",
              "Cần kết hợp hai văn bản: email nói bà Ruiz tham dự phiên buổi chiều, lịch ghi 1:30 P.M. 'Quality standards discussion (Elena Ruiz)' → (D). (C) là phiên 3:00 do ông Webb phụ trách."),
        ], passage=dbl),
    ]

    exam = {
        "code": "TP-MINI-01", "title": "ToeicPulse Mini Test 01", "type": "MINI", "durationSec": 1800,
        "parts": [
            part(1, INSTR[1], p1), part(2, INSTR[2], p2g), part(3, INSTR[3], p3), part(4, INSTR[4], p4),
            part(5, INSTR[5], [p5]), part(6, INSTR[6], [p6]), part(7, INSTR[7], p7),
        ],
    }
    return finalize(exam)
