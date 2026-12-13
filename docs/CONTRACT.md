# ToeicPulse – Shared Contract (backend ⇄ frontend ⇄ ai-service ⇄ content)

Ports: frontend 3000, backend 5000 (`http://localhost:5000`), ai-service 8001. JSON is camelCase everywhere (backend) and snake_case ONLY inside ai-service.
Frontend calls backend via `NEXT_PUBLIC_API_URL` (default `http://localhost:5000`). CORS allows `http://localhost:3000`.
Auth: `Authorization: Bearer <accessToken>`. Roles: `USER`, `ADMIN`. Seed accounts: `demo@toeicpulse.vn / ToeicPulse123!` (PRO), `admin@toeicpulse.vn / AdminPulse123!` (ADMIN).

## 1. Exam content JSON (content/exams/*.json) — imported by backend (also the admin import payload)
```json
{
  "code": "TP-MINI-01", "title": "ToeicPulse Mini Test 01", "type": "MINI|FULL|PLACEMENT", "durationSec": 2700,
  "parts": [
    { "partNumber": 1, "instruction": "...",
      "groups": [
        { "key": "p1-g1",
          "passageHtml": "<p>..</p>" | null,
          "imageFile": "images/p1-office-meeting.svg" | null,
          "audioFile": "audio/tp1-p1-g1.wav" | null,
          "accent": "US|UK|AU|CA" | null,
          "transcript": [ { "speaker": "Man", "text": "...", "startMs": 0, "endMs": 3200 } ],
          "questions": [
            { "orderNo": 1,                      // GLOBAL order across exam, 1..N
              "content": "question stem" ,       // Part1/2: "" or short prompt; Part 5/6: sentence with ______
              "options": ["A text","B text","C text","D text"],   // Part 2 has 3 options
              "correctOption": "A",
              "skillTag": "WORD_FORM",
              "trapTags": ["HOMOPHONE"],
              "targetBand": "450|650|800+",
              "difficultyLevel": 1,              // 1..5
              "translationVi": "...", "explanationBase": "..." }
          ] } ] } ]
}
```
Files are under `backend/src/ToeicPulse.Api/Media/` (`audio/*.wav`, `images/*.svg`). Part 6/7 passages use `passageHtml`. Allowed trapTags: HOMOPHONE, WORD_FORM, PARAPHRASE, TENSE_VOICE, PREPOSITION, DISTRACTOR_KEYWORD, SIMILAR_SOUND, WRONG_SPEAKER, NOT_MENTIONED, CONJUNCTION, VOCAB_COLLOCATION.

## 2. Backend REST API (all under `/api`, JSON camelCase)
Media URLs returned by backend are already signed, relative to backend origin: `/api/media/audio/x.wav?expires=..&sig=..` → frontend prefixes API base URL.

### Auth
- `POST /auth/register` {email,password,fullName,targetScore?,examDate?} → AuthResult
- `POST /auth/login` {email,password} → AuthResult
- `POST /auth/google` {email?,fullName?} (demo OAuth exchange; creates/logs in user) → AuthResult
- `POST /auth/refresh` {refreshToken} → AuthResult
- `GET /users/me` → User ; `PUT /users/me/goals` {targetScore,examDate} → User
AuthResult = `{accessToken, refreshToken, user}`; User = `{id,email,fullName,role,tier,targetScore,examDate,streakDays,hasCompletedPlacement}`

### Exams
- `GET /exams` → `[{id,code,title,type,totalQuestions,durationSec,partCounts:{"1":3,...}}]`
- `POST /exams/report-question` {questionId,reason} → 204

### Attempts
- `POST /attempts/start` {examId, mode:"EXAM"|"PRACTICE", parts?:[1..7]} → AttemptPayload
- `GET /attempts/active` → AttemptPayload | 204
- `GET /attempts/history` → `[{id,examTitle,mode,status,listenScore,readScore,totalScore,submittedAt}]`
- `GET /attempts/{id}` → AttemptPayload when IN_PROGRESS (no correctOption); ReviewPayload when SUBMITTED
- `PATCH /attempts/{id}/autosave` {answers:[{questionId,selectedOption|null,timeSpentSec,isFlagged}], remainingSec?} → `{savedAt, remainingSec}`
- `POST /attempts/{id}/submit` {answers?:[same as autosave]} → ReviewPayload

AttemptPayload:
```
{ id, examId, examTitle, mode, status:"IN_PROGRESS", startedAt, expiresAt, remainingSec, durationSec,
  parts:[{ partNumber, instruction, groups:[{ id, passageHtml, imageUrl, audioUrl, accent, questions:[{ id, orderNo, partNumber, content, options:[..] }] }] }],
  answers:[{questionId,selectedOption,timeSpentSec,isFlagged}] }
```
ReviewPayload:
```
{ id, examTitle, mode, status:"SUBMITTED", submittedAt, listenScore|null, readScore|null, totalScore|null,
  correctCount, totalCount, listenCorrect, listenTotal, readCorrect, readTotal,
  partStats:[{partNumber,correct,total,avgSec}],
  parts:[{ partNumber, instruction, groups:[{ id, passageHtml, imageUrl, audioUrl, accent, transcript:[{speaker,text,startMs,endMs}],
     questions:[{ id, orderNo, partNumber, content, options, correctOption, selectedOption, isCorrect, timeSpentSec, isFlagged,
                  translationVi, explanationBase, skillTag, trapTags:[..], aiExplanation: AiExplanation|null }] }] }] }
```
AiExplanation = `{trapType,trapNameVi,whyWrongVi,keywordEvidence:[..],correctReasoningVi,proTipVi,modelUsed}`

### Placement (adaptive, 14 questions: 2 per Part)
- `POST /placement/start` → `{attemptId, total:14, answered:0, question:PlacementQuestion}`
- `POST /placement/{attemptId}/answer` {questionId,selectedOption,timeSpentSec} → `{isCorrect, answered, total, done:boolean, question:PlacementQuestion|null}`
- `POST /placement/{attemptId}/complete` → PlacementResult
PlacementQuestion = `{id, partNumber, content, options, passageHtml, imageUrl, audioUrl, transcriptForVoice?:[{speaker,text}]|null}` (transcriptForVoice only for listening parts so web-speech fallback can work; never reveals correctOption).
PlacementResult = `{estimatedListening, estimatedReading, estimatedTotal, bandLabel, radar:[{part:1..7,label,score:0-100}], topWeaknesses:[{part,label,reason}], roadmap30Days:[{day,focus,tasks:[..]}]}`

### Analytics
- `GET /analytics/dashboard` → `{user, latestScore|null, targetScore, daysToExam|null, streakDays, activeAttemptId|null, dueFlashcards, dueMistakes, dailySprintDoneToday, radar:[..], topWeaknesses:[..], scoreHistory:[{date,total,listen,read}] }`
- `GET /analytics/radar-7parts` → `[{part,label,score,correct,total}]`
- `GET /analytics/pace` → `{parts:[{part,avgSec,benchmarkSec,status:"OK"|"SLOW"|"NO_DATA",warning|null}], slowest:[{questionId,partNumber,timeSpentSec,content}], trapFrequency:[{trapType,trapNameVi,count}]}`  (benchmarks: P1 20s? use P1 15,P2 10,P3 25,P4 25,P5 30(warn >30),P6 40,P7 65(warn >65))

### AI & Mistakes
- `POST /ai/explain-mistake` {questionId, chosenOption} → `{explanation:AiExplanation, cacheHit:boolean, cacheTier:"L1_MEMORY"|"L2_DB"|"L3_AI", latencyMs}`
- `GET /mistakes/review-queue?filter=due|all|mastered&part=&trapType=` → `[{id,questionId,partNumber,trapType,trapNameVi,masteryLevel,nextReviewAt,isDue,question:{content,options,passageHtml,imageUrl,audioUrl},chosenOption,aiExplanation|null}]`
- `POST /mistakes/{id}/practice-check` {selectedOption} → `{isCorrect, correctOption, masteryLevel, nextReviewAt}`

### Flashcards (SM-2)
- `GET /flashcards?due=true|false` → `[{id,word,phonetic,meaning,contextSentence,audioClipUrl,intervalDays,easeFactor,repetitions,dueAt}]`
- `GET /flashcards/stats` → `{total, due, limit|null}`
- `GET /flashcards/lookup?word=` → `{word,phonetic,meaningVi,partOfSpeech,exampleNoteVi}`
- `POST /flashcards` {word,phonetic?,meaning,contextSentence?,audioClipUrl?} → card (403 `{error:"FREE_LIMIT"}` when FREE tier and ≥100 cards)
- `POST /flashcards/{id}/review` {quality:0..5} (Again=1,Hard=3,Good=4,Easy=5) → card
- `DELETE /flashcards/{id}` → 204

### Daily Sprint
- `GET /daily-sprint` → `{date, completedToday, estimatedMinutes, flashcards:[card], mistakes:[review-queue item], drills:[{questionId,partNumber,content,options,passageHtml,imageUrl,audioUrl}] }`
- `POST /daily-sprint/drill-check` {questionId,selectedOption} → `{isCorrect,correctOption,explanationBase}`
- `POST /daily-sprint/complete` {flashcardsReviewed,mistakesPracticed,drillsCorrect,drillsTotal} → `{streakDays, completedToday:true}`

### Admin (ADMIN role)
- `GET /admin/exams` → `[{id,code,title,type,status,totalQuestions,createdAt}]`
- `POST /admin/exams/import` (body = exam JSON of §1) → `{id,code,totalQuestions}` or 400 `{errors:[..]}`
- `DELETE /admin/exams/{id}` → 204

### Media
- `GET /media/{*path}?expires=<unix>&sig=<hmac>` Range-enabled stream.

## 3. AI sidecar (ai-service, snake_case)
- `GET /health` → `{status:"ok", llm:"gemini|openai|local"}`
- `POST /ai/explain-mistake` req `{question_id,part_number,content,options:[..],correct_option,chosen_option,skill_tag,trap_tags:[..],passage_or_transcript,explanation_base}` → `{trap_type,trap_name_vi,why_wrong_vi,keyword_evidence:[..],correct_reasoning_vi,pro_tip_vi,model_used}`
- `POST /ai/placement/next-step` req `{theta,difficulty,is_correct,answered,total}` → `{theta,next_difficulty:1..5}`
- `POST /ai/placement/diagnose` req `{answers:[{part_number,difficulty,is_correct,time_spent_sec}],target_score?}` → `{estimated_listening,estimated_reading,estimated_total,band_label,radar_parts:[{part,label,score}],top_weaknesses:[{part,label,reason}],roadmap_30_days:[{day,focus,tasks:[..]}]}`
- `POST /ai/vocab/lookup` `{word,context?}` → `{word,phonetic,meaning_vi,part_of_speech,example_note_vi}`

Part labels (Vietnamese): 1 Tranh tả người/vật, 2 Hỏi – Đáp, 3 Hội thoại, 4 Bài nói, 5 Hoàn thành câu, 6 Hoàn thành đoạn văn, 7 Đọc hiểu.
Trap names VI: HOMOPHONE "Bẫy đồng âm", WORD_FORM "Bẫy từ loại", PARAPHRASE "Bẫy diễn đạt lại (paraphrase)", TENSE_VOICE "Bẫy thì/thể", PREPOSITION "Bẫy giới từ", DISTRACTOR_KEYWORD "Bẫy từ khóa gây nhiễu", SIMILAR_SOUND "Bẫy âm gần giống", WRONG_SPEAKER "Bẫy nhầm người nói", NOT_MENTIONED "Bẫy thông tin không được đề cập", CONJUNCTION "Bẫy liên từ", VOCAB_COLLOCATION "Bẫy từ vựng/collocation".
