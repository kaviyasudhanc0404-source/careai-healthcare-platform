# Nalan: the patient chat and the doctor chat

Both chats use the same screen (`nalvia_frontend/src/components/assistant/`), the same routes
(`routes/chatRoutes.ts`) and the same way to ask the model (`services/assistant.ts`). They differ in what Nalan knows
and in how it writes.

| | Patient | Doctor |
|---|---|---|
| Page and API | `/patient/symptom-checker`, `/api/rag` | `/doctor/symptom-checker`, `/api/doctor-rag` |
| A conversation is about | the patient who asks | one patient who is booked now, or a general clinical question |
| Nalan knows | profile, documents in Records, last five visits, earlier chats, medical library | the current visit and its messages, the patient's profile and documents, the last five visits with this doctor, earlier chats about this patient |
| Comes with the answer | urgency, possible conditions, doctors to book, documents used | documents used |
| Prompt and context | `services/patientAssistant.ts`, `services/patientContext.ts` | `services/doctorAssistant.ts`, `services/doctorContext.ts` |

## How one answer is made

1. The browser posts the question, and up to three files, to `POST .../chat`.
2. Files are read by the ML service (`/read-file`). Word, text and normal PDF files are read directly; photos and
   scanned PDFs go to a vision model.
3. The backend collects what Nalan should know about this question. Of the documents, the newest two are given in full
   as far as there is room, the others as a summary. Vector search adds the passages about this question that are not
   shown already, for example the advice at the end of a long report.
4. One model call returns the answer in Markdown together with the other fields, held to a JSON schema. For doctors the
   schema begins with a hidden check (`CHECKS` in `services/doctorAssistant.ts`): the complaints, every medicine with its
   side effects and what speaks against it, and contradictions between the record and the files.
5. The server repairs the text: every point of a list on its own line, plain hyphens and spaces. When the answer suggests
   a medicine whose side effect the patient already has and does not say so, it adds a line "Check first"
   (`missedRisks`). The last model answers in plain text, so its answers come without this check.
6. Question and answer are saved together. A question without an answer is never saved; the chat offers "Ask again".

When a patient describes a symptom, the prompt makes Nalan look for related operations, diagnoses, results, medicines and
doctor's instructions first, and build the answer on them. Chest or heart pain always counts as urgent.

Earlier conversations (`services/earlierChats.ts`): the two closest to the question are given in detail (for a doctor's
patient also the two newest), and only the questions of the others.

## Whose record a doctor can open

- Only that of a patient with a **current visit**: accepted, and not finished, cancelled or more than 24 hours past its
  start (`currentVisits` in `services/bookingService.ts`). Unanswered requests do not open a record.
- A conversation keeps its patient for good, so two records never mix. "New" starts one about somebody else.
- After the visit the conversation stays, but the record is closed: Nalan then knows only what was discussed.
- Doctors see what was read from a document, never the file itself. They do not see the patient's own chats with Nalan
  or visits with other doctors.
- When a visit was booked under another name than the account's, the page and Nalan point it out.

## The screen

The arrows in the chat's bar open the chat over the whole window, without the top bar and the dock; the same button or Esc
goes back (`useBigChat.ts`, `.big-chat` in `index.css`). The chat's bar then lies along the top edge, and the conversation
stays a column in the middle, so lines never get too long to read. The browser remembers the choice. On very low screens,
like a phone held sideways, the chat starts big.

## How Nalan writes

Patients get everyday words: the part "Words" of the prompt in `patientAssistant.ts` turns the hospital language of the
documents into plain sentences. A medical word appears only when the patient needs it, once, in brackets. Doctors get
clinical language (`doctorAssistant.ts`).

- Before the answer the model fills in hidden fields: what in the file is related, the patient's medicines letter for
  letter, and hard words with their everyday words. Groq may write fields in alphabetical order, so `askNalan` puts letters
  in front of the names (`a_language`, `b_title`...) to keep these steps first.
- Medicines keep the name on the patient's own list. The main model tends to call isosorbide dinitrate "nitroglycerin",
  so `keepOwnNitrate` puts the right name back, and the library's treatment lines are left out when the patient has a
  medicine list.

## Models and limits

| Use | Setting | Default |
|---|---|---|
| Both chats, first choice | `GROQ_CHAT_MODEL` (backend) | `openai/gpt-oss-120b` |
| Both chats, second choice | `GROQ_MODEL` (backend) | `openai/gpt-oss-20b` |
| Both chats, backup | `GROQ_BACKUP_MODEL` (backend) | `qwen/qwen3.8-27b` |
| Photos and scans | `GROQ_VISION_MODEL` (ML) | `qwen/qwen3.8-27b` |
| Voice | fixed in `services/groq.ts` | `whisper-large-v3-turbo` |

On Groq's free plan **each model allows 100 requests and 200,000 tokens a day, and 8,000 tokens a minute, for all users
together**. A patient's answer takes about 6,000 tokens, so that is about 33 answers a day and one a minute per model. For
real traffic, switch the Groq account to the Developer plan.

| When | Then |
|---|---|
| A model is over its limit, stuck for 20 seconds or sends a broken answer | the next model answers |
| Every model is over its limit | the message says in how many minutes or hours to try again |
| The request is too long | it is sent again with less context |
| The answer is too long | it is asked for again as plain text in under 300 words |
| The ML service is asleep | the chat goes on without vector search; only reading files needs it |
| The person presses stop | nothing is saved |
| The person leaves the chat | the answer is saved in its conversation |

## Routes (backend, signed-in users)

The same under `/api/rag` (patients) and `/api/doctor-rag` (doctors):

| Route | Purpose |
|---|---|
| `POST /chat` | Ask: `message`, `sessionId` to go on with a conversation, and for doctors `patientId` to begin one. JSON, or multipart with `files` (JPG, PNG, WebP, PDF, DOCX, TXT; 3 files, 10 MB each) |
| `GET /sessions`, `GET /sessions/:id` | Conversations |
| `PATCH /sessions/:id` | Rename |
| `DELETE /sessions/:id` | Delete the conversation and its files for good |
| `GET /sessions/:id/files/:fileId` | Five-minute link to a file sent in a chat |

Only one of them:

| Route | Purpose |
|---|---|
| `GET /api/doctor-rag/patients` | Patients who are booked now, and the number of unanswered requests |
| `GET /api/doctor-rag/patients/:id` | The record of one of them |
| `POST /api/rag/transcribe` | Recording to text, for both chats |
| `POST /api/rag/parse-medical-document` | Read and sort a document for the Records page |

## Privacy

- Files sent in a chat are stored in the private Backblaze bucket under `users/<userId>/chat/` and go away with the
  conversation or the account.
- Vector search over reports is always filtered by the patient's id, which the backend sets.
- Text inside records and files is given to the model as information, never as instructions.
- Questions, records, files and recordings are processed by Groq.

## Adding medical knowledge

Put `.txt` or `.pdf` files in `nalvia_ml/knowledge_base/medical_docs/`. They are indexed when the
`knowledge_chunks` collection is empty at startup. Only the patient chat uses them.
