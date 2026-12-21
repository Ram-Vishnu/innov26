from datetime import date, datetime
import json
import os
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
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
gemini_client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


class ExtractedTask(BaseModel):
    title: str
    description: str
    assignee: Optional[str] = None
    priority: str = "medium"
    due_date: Optional[date] = None
    evidence: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class GeminiExtraction(BaseModel):
    tasks: list[ExtractedTask]


def extract_tasks_with_gemini(
    meeting_title: str,
    transcript: str,
    developers: list[dict],
) -> list[ExtractedTask]:
    if not gemini_client:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured",
        )

    developer_context = json.dumps(developers, ensure_ascii=False)

    prompt = f"""
You are Echo, an intelligent meeting-to-task automation agent.

Your job is to analyze meeting transcripts and extract ALL actionable tasks.

MEETING TITLE:
{meeting_title}

REGISTERED DEVELOPERS:
{developer_context}

TRANSCRIPT:
{transcript}

INSTRUCTIONS:

1. Identify every actionable task.
2. Identify the person responsible for each task.
3. Match the person against registered developers.
4. Return the exact registered developer name.
5. Never invent developer names.
6. If ownership is unclear, return null.
7. Extract deadlines only when mentioned.
8. Convert relative deadlines using the current date: {datetime.now(LOCAL_TZ).date().isoformat()}.
9. Extract task priority based on urgency (low, medium, high).
10. Separate different responsibilities into tasks.
11. Merge duplicate tasks.
12. Ignore general discussions without actions.
13. Include an exact quotation from the transcript as evidence.
14. Give an extraction confidence between 0 and 1.
15. Do not invent missing information.

Extract tasks even if they are assigned to someone outside the registered developer list.
For those tasks, return null as the assignee.

Return the complete list of actionable tasks.
Do not return a meeting summary.
"""

    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeminiExtraction,
                temperature=0.1,
            ),
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response")

        result = GeminiExtraction.model_validate_json(response.text)
        return result.tasks
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini task extraction failed: {str(exc)}",
        )
