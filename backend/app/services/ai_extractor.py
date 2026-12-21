from datetime import date, datetime
import json
import os
import re
from typing import Optional
from zoneinfo import ZoneInfo

from pathlib import Path
from dotenv import load_dotenv
from fastapi import HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

LOCAL_TZ = ZoneInfo(os.getenv("APP_TIMEZONE", "Asia/Kolkata"))
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
gemini_client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


class ExtractedTask(BaseModel):
    title: str
    description: str
    assignee: Optional[str] = None
    priority: str = "medium"
    due_date: Optional[date] = None
    evidence: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class TranscriptSegment(BaseModel):
    speaker: str
    timestamp: str
    seconds: int = 0
    text: str


class MeetingAnalysis(BaseModel):
    summary: str = ""
    key_discussions: list[str] = Field(default_factory=list)
    decisions: list[str] = Field(default_factory=list)
    tasks: list[ExtractedTask] = Field(default_factory=list)
    transcript_segments: list[TranscriptSegment] = Field(default_factory=list)


class MeetingMediaAnalysis(MeetingAnalysis):
    transcript: str = ""
    duration: str = ""


def _timestamp_to_seconds(ts: str) -> int:
    """Convert MM:SS or HH:MM:SS string into total integer seconds."""
    cleaned = ts.strip().strip("[]()")
    parts = [p for p in cleaned.split(":") if p.isdigit()]
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    if len(parts) == 2:
        return int(parts[0]) * 60 + int(parts[1])
    return 0


def _seconds_to_timestamp(total_seconds: int) -> str:
    hrs = total_seconds // 3600
    mins = (total_seconds % 3600) // 60
    secs = total_seconds % 60
    if hrs > 0:
        return f"{hrs:02d}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def parse_transcript_segments(transcript: str) -> list[dict]:
    """Deterministically parse transcript lines into speaker + timestamp segments."""
    segments: list[dict] = []
    # Matches patterns like:
    # [00:01:23] Arun: Hello
    # 01:23 - Bala: Hello
    # Arun [01:23]: Hello
    # Arun: Hello
    ts_prefix_re = re.compile(r"^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*[-–]?\s*([^:\n]{1,40}):\s*(.+)$")
    name_ts_re = re.compile(r"^([^:\[\n]{1,40})\s*\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*:\s*(.+)$")
    speaker_only_re = re.compile(r"^([A-Za-z][A-Za-z0-9 ._-]{0,36}):\s*(.+)$")

    running_seconds = 0
    for raw_line in transcript.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        m1 = ts_prefix_re.match(line)
        m2 = name_ts_re.match(line)
        m3 = speaker_only_re.match(line)

        if m1:
            ts, speaker, text = m1.group(1), m1.group(2).strip(), m1.group(3).strip()
            secs = _timestamp_to_seconds(ts)
            running_seconds = secs + 18
        elif m2:
            speaker, ts, text = m2.group(1).strip(), m2.group(2), m2.group(3).strip()
            secs = _timestamp_to_seconds(ts)
            running_seconds = secs + 18
        elif m3:
            speaker, text = m3.group(1).strip(), m3.group(2).strip()
            secs = running_seconds
            ts = _seconds_to_timestamp(secs)
            running_seconds += 18
        else:
            if segments:
                segments[-1]["text"] = f"{segments[-1]['text']} {line}".strip()
                continue
            speaker = "Speaker"
            secs = running_seconds
            ts = _seconds_to_timestamp(secs)
            text = line
            running_seconds += 18

        segments.append(
            {
                "speaker": speaker,
                "timestamp": ts,
                "seconds": secs,
                "text": text,
            }
        )

    return segments


def analyze_meeting_with_gemini(
    meeting_title: str,
    transcript: str,
    developers: list[dict],
) -> MeetingAnalysis:
    """Analyze meeting transcript with Gemini to return summary, discussions, decisions, and tasks."""
    if not gemini_client:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env",
        )

    developer_context = json.dumps(developers, ensure_ascii=False)
    parsed_segments = parse_transcript_segments(transcript)

    prompt = f"""
You are Echo, an intelligent meeting-to-task automation agent.

Analyze the meeting transcript thoroughly and extract:
1. A concise, factual meeting summary (2-4 sentences).
2. Key discussion points (bullet list of main topics discussed).
3. Concrete decisions made (bullet list of finalized decisions; empty if none).
4. ALL actionable tasks with owners, priority, deadline, exact quote evidence, and confidence.

MEETING TITLE:
{meeting_title}

REGISTERED DEVELOPERS:
{developer_context}

TRANSCRIPT:
{transcript}

TASK EXTRACTION INSTRUCTIONS:
1. Identify every actionable task.
2. Identify the person responsible for each task.
3. Match the person against registered developers and return the exact registered name.
4. Never invent developer names. If ownership is unclear or outside the list, return null.
5. Extract deadlines only when mentioned.
6. Convert relative deadlines using the current date: {datetime.now(LOCAL_TZ).date().isoformat()}.
7. Extract task priority based on urgency (low, medium, high).
8. Separate different responsibilities into distinct tasks.
9. Merge duplicate tasks.
10. Ignore general discussions without actions.
11. Include an exact quotation from the transcript as evidence.
12. Give an extraction confidence between 0 and 1.
13. Do not invent missing information.
"""

    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=MeetingAnalysis,
                temperature=0.1,
            ),
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response")

        analysis = MeetingAnalysis.model_validate_json(response.text)
        # Always prefer deterministic parsed segments when present so timestamps stay accurate
        if parsed_segments:
            analysis.transcript_segments = [TranscriptSegment(**s) for s in parsed_segments]
        return analysis
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini meeting analysis failed: {str(exc)}",
        )


def extract_tasks_with_gemini(
    meeting_title: str,
    transcript: str,
    developers: list[dict],
) -> list[ExtractedTask]:
    """Backwards-compatible helper returning extracted tasks only."""
    analysis = analyze_meeting_with_gemini(meeting_title, transcript, developers)
    return analysis.tasks


def analyze_media_with_gemini(
    meeting_title: str,
    file_path: str,
    developers: list[dict],
    mime_type: Optional[str] = None,
) -> MeetingMediaAnalysis:
    """Upload a video/audio recording to Gemini, transcribe it with speakers & timestamps, and analyze tasks."""
    import time

    if not gemini_client:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env",
        )

    uploaded_file = None
    try:
        file_size = os.path.getsize(file_path)
        developer_context = json.dumps(developers, ensure_ascii=False)

        prompt = f"""
You are Echo, an intelligent meeting intelligence agent.

Listen to the attached meeting recording carefully and produce:
1. "transcript": The complete verbatim transcript with speaker names and MM:SS timestamps on each line (e.g. "[00:00] Arun: Hello everyone.").
2. "transcript_segments": Structured list of segments with speaker, timestamp (MM:SS or HH:MM:SS), seconds (integer), and text.
3. "duration": Approximate duration of the recording (e.g. "12 min" or "38 min").
4. "summary": A clear, factual 2-4 sentence summary of the meeting.
5. "key_discussions": Bullet list of the main topics discussed.
6. "decisions": Bullet list of concrete decisions finalized in the meeting.
7. "tasks": ALL actionable tasks mentioned in the meeting.

MEETING TITLE:
{meeting_title}

REGISTERED DEVELOPERS:
{developer_context}

TASK EXTRACTION INSTRUCTIONS:
1. Identify every actionable task and match the assignee against registered developers.
2. Return the exact registered developer name if matched, otherwise null. Never invent names.
3. Extract deadlines only when mentioned, converting relative dates using {datetime.now(LOCAL_TZ).date().isoformat()}.
4. Priority must be one of: low, medium, high.
5. Include an exact quotation from the transcript as "evidence".
6. Give a confidence score between 0 and 1.
7. Merge duplicate tasks and ignore casual chatter.
"""

        # Fast-path: send files <= 18 MB inline to skip File API upload + PROCESSING polling
        if file_size <= 18 * 1024 * 1024 and mime_type:
            with open(file_path, "rb") as f:
                media_bytes = f.read()
            media_part = types.Part.from_bytes(data=media_bytes, mime_type=mime_type)
            contents = [media_part, prompt]
        else:
            upload_kwargs = {"file": file_path}
            if mime_type:
                upload_kwargs["config"] = types.UploadFileConfig(mime_type=mime_type)
            uploaded_file = gemini_client.files.upload(**upload_kwargs)

            waited = 0
            while getattr(uploaded_file, "state", None) and getattr(uploaded_file.state, "name", "") == "PROCESSING":
                if waited >= 180:
                    raise TimeoutError("Gemini took too long to process the uploaded media file.")
                sleep_sec = 1 if waited < 10 else 2
                time.sleep(sleep_sec)
                waited += sleep_sec
                uploaded_file = gemini_client.files.get(name=uploaded_file.name)

            if getattr(uploaded_file, "state", None) and getattr(uploaded_file.state, "name", "") == "FAILED":
                raise RuntimeError("Gemini failed to process the uploaded media file.")

            contents = [uploaded_file, prompt]

        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=MeetingMediaAnalysis,
                temperature=0.1,
            ),
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response for the uploaded recording.")

        analysis = MeetingMediaAnalysis.model_validate_json(response.text)
        if not analysis.transcript_segments and analysis.transcript:
            analysis.transcript_segments = [
                TranscriptSegment(**s) for s in parse_transcript_segments(analysis.transcript)
            ]
        return analysis
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini media transcription & analysis failed: {str(exc)}",
        )
    finally:
        if uploaded_file is not None:
            try:
                gemini_client.files.delete(name=uploaded_file.name)
            except Exception:
                pass
