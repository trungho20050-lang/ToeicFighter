# -*- coding: utf-8 -*-
"""Helpers shared by the exam data modules (see docs/CONTRACT.md section 1)."""

ALLOWED_TRAPS = {
    "HOMOPHONE", "WORD_FORM", "PARAPHRASE", "TENSE_VOICE", "PREPOSITION",
    "DISTRACTOR_KEYWORD", "SIMILAR_SOUND", "WRONG_SPEAKER", "NOT_MENTIONED",
    "CONJUNCTION", "VOCAB_COLLOCATION",
}
BAND_BY_DIFF = {1: "450", 2: "450", 3: "650", 4: "650", 5: "800+"}


def q(content, options, correct, skill, traps, diff, vi, expl, band=None):
    """Question factory. orderNo is assigned later by the exam builder."""
    return {
        "orderNo": 0,
        "content": content,
        "options": list(options),
        "correctOption": correct,
        "skillTag": skill,
        "trapTags": list(traps),
        "targetBand": band or BAND_BY_DIFF[diff],
        "difficultyLevel": diff,
        "translationVi": vi,
        "explanationBase": expl,
    }


def group(key, questions, passage=None, image=None, audio=None, accent=None, transcript=None):
    """Group factory. transcript = list of (speaker, text); timings are estimated here and
    replaced by real values from generate_assets.py after synthesis."""
    tr = None
    if transcript:
        tr = []
        t = 0
        for spk, text in transcript:
            dur = max(1200, int(len(text.split()) * 380))
            tr.append({"speaker": spk, "text": text, "startMs": t, "endMs": t + dur})
            t += dur + 400
    return {
        "key": key,
        "passageHtml": passage,
        "imageFile": image,
        "audioFile": audio,
        "accent": accent,
        "transcript": tr,
        "questions": questions,
    }


def part(n, instruction, groups):
    return {"partNumber": n, "instruction": instruction, "groups": groups}


INSTR = {
    1: "Part 1 – Tranh tả người/vật: Nghe 4 câu mô tả về mỗi bức tranh và chọn câu mô tả đúng nhất.",
    2: "Part 2 – Hỏi đáp: Nghe một câu hỏi hoặc câu nói và 3 phương án trả lời, chọn phương án phù hợp nhất.",
    3: "Part 3 – Hội thoại: Nghe đoạn hội thoại ngắn và trả lời 3 câu hỏi cho mỗi đoạn.",
    4: "Part 4 – Bài nói: Nghe bài nói ngắn (thông báo, tin nhắn, bài phát biểu) và trả lời 3 câu hỏi cho mỗi bài.",
    5: "Part 5 – Hoàn thành câu: Chọn từ hoặc cụm từ đúng nhất để hoàn thành mỗi câu.",
    6: "Part 6 – Hoàn thành đoạn văn: Đọc đoạn văn và chọn từ, cụm từ hoặc câu phù hợp cho mỗi chỗ trống.",
    7: "Part 7 – Đọc hiểu: Đọc các đoạn văn và trả lời các câu hỏi liên quan.",
}


def finalize(exam):
    n = 0
    for p in exam["parts"]:
        for g in p["groups"]:
            for qq in g["questions"]:
                n += 1
                qq["orderNo"] = n
    return exam


def validate(exam):
    errs = []
    orders = []
    pc = {}
    for p in exam["parts"]:
        pn = p["partNumber"]
        diffs = set()
        cnt = 0
        for g in p["groups"]:
            if pn <= 4:
                if not g["audioFile"] or not g["accent"] or not g["transcript"]:
                    errs.append(f"{g['key']}: listening group missing audio/accent/transcript")
            if pn == 1 and not g["imageFile"]:
                errs.append(f"{g['key']}: part1 needs image")
            for qq in g["questions"]:
                cnt += 1
                orders.append(qq["orderNo"])
                diffs.add(qq["difficultyLevel"])
                need = 3 if pn == 2 else 4
                if len(qq["options"]) != need:
                    errs.append(f"Q{qq['orderNo']}: options {len(qq['options'])} != {need}")
                if qq["correctOption"] not in "ABCD"[:need]:
                    errs.append(f"Q{qq['orderNo']}: bad correctOption")
                if not 1 <= qq["difficultyLevel"] <= 5:
                    errs.append(f"Q{qq['orderNo']}: bad difficulty")
                for t in qq["trapTags"]:
                    if t not in ALLOWED_TRAPS:
                        errs.append(f"Q{qq['orderNo']}: bad trap {t}")
                if len(set(qq["options"])) != len(qq["options"]):
                    errs.append(f"Q{qq['orderNo']}: duplicate options")
                if not qq["translationVi"] or not qq["explanationBase"]:
                    errs.append(f"Q{qq['orderNo']}: missing vi text")
        pc[pn] = cnt
        if len(diffs) < 2:
            errs.append(f"Part {pn}: difficulty spread < 2")
    if orders != list(range(1, len(orders) + 1)):
        errs.append("orderNo not sequential")
    exp = {1: 3, 2: 6, 3: 6, 4: 6, 5: 6}
    for k, v in exp.items():
        if pc.get(k) != v:
            errs.append(f"Part {k} count {pc.get(k)} != {v}")
    if pc.get(6, 0) < 4:
        errs.append("Part 6 < 4 questions")
    if pc.get(7, 0) < 4:
        errs.append("Part 7 < 4 questions")
    if len(orders) < 35:
        errs.append("fewer than 35 questions")
    return errs, pc
