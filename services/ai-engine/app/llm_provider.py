from abc import ABC, abstractmethod
from typing import Optional
from .config import settings


class LLMProvider(ABC):
    @abstractmethod
    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        pass


class GeminiProvider(LLMProvider):
    def __init__(self, api_key: str, model: str):
        self.api_key = api_key
        self.model = model

    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        try:
            from google import genai

            client = genai.Client(api_key=self.api_key)
            resp = client.models.generate_content(
                model=self.model,
                contents=f"{system_prompt}\n\nUser: {user_prompt}",
            )
            return resp.text or ""
        except Exception as exc:
            return f"[Gemini fallback notice: {exc}] Please contact local emergency services if in immediate danger."


class SafeFallbackProvider(LLMProvider):
    """Deterministic fallback when AI_API_KEY is not yet configured."""

    def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        lower = user_prompt.lower()
        if "water" in lower or "నీరు" in user_prompt or "पानी" in user_prompt:
            return (
                "Drinking water relief is tracked under verified regional suppliers and community water camps. "
                "Please submit an Emergency Report with your approximate location so coordinators can allocate water."
            )
        if "road" in lower or "route" in lower:
            return (
                "Confirmed road closures are marked on the ResQSwarm Risk Map. Unknown road segments are NOT "
                "assumed safe — always verify with local authorities before travelling."
            )
        return (
            "I can help you submit an emergency report (English, Telugu, or Hindi), find verified nearby relief resources, "
            "or check known road hazards. Note: AI responses are advisory and do not replace official emergency services."
        )


def get_llm_provider() -> tuple[LLMProvider, str]:
    if settings.AI_PROVIDER == "gemini" and settings.AI_API_KEY.strip():
        return GeminiProvider(settings.AI_API_KEY.strip(), settings.AI_MODEL), f"gemini:{settings.AI_MODEL}"
    return SafeFallbackProvider(), "safe-deterministic-fallback"
