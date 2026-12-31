import re
import time

from langchain.chat_models import init_chat_model

from core import config

# Seconds to wait before each retry. 4 attempts in total, about 17 s of waiting at most.
RETRY_DELAYS = (2, 5, 10)


class GenerationError(Exception):
    """Raised when structured output could not be produced after all retries."""


def _extract_json(text: str) -> str:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        return fence.group(1).strip()
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        return text[start:end + 1]
    return text


def get_llm(temperature: float = 0.0, timeout: int = 90, **kwargs):
    if config.THINKING_LEVEL and "thinking_level" not in kwargs:
        kwargs["thinking_level"] = config.THINKING_LEVEL
    return init_chat_model(
        model=config.MODEL,
        model_provider=config.PROVIDER,
        temperature=temperature,
        timeout=timeout,
        max_retries=0,
        **kwargs,
    )


def as_text(msg) -> str:
    """Normalize content whether it's a string or a list of blocks."""
    c = msg.content
    if isinstance(c, str):
        return c
    parts = []
    for b in c:
        if isinstance(b, dict):
            if b.get("type") in ("thinking", "reasoning"):
                continue
            parts.append(b.get("text", ""))
        else:
            parts.append(str(b))
    return "".join(parts)


def invoke_with_retry(llm, messages, delays=RETRY_DELAYS):
    """llm.invoke with backoff, for transient API errors (500, 503, timeouts)."""
    last_error = None
    for attempt in range(len(delays) + 1):
        try:
            return llm.invoke(messages)
        except Exception as e:
            last_error = e
            if attempt < len(delays):
                time.sleep(delays[attempt])
    raise last_error


def generate(
    model_cls,
    system: str,
    user: str,
    max_attempts: int = 4,
    timeout: int = 120,
    error_cls: type[Exception] = GenerationError,
):
    llm = get_llm(0, timeout=timeout)
    messages = [("system", system), ("human", user)]
    last_error = None

    for attempt in range(1, max_attempts + 1):
        raw = ""
        try:
            raw = "".join(as_text(chunk) for chunk in llm.stream(messages))
            if not raw.strip():
                raise ValueError("empty response")
            return model_cls.model_validate_json(_extract_json(raw))
        except ValueError as e:  # bad JSON or schema validation failure
            last_error = e
            if raw.strip():
                messages = messages + [
                    ("ai", raw),
                    ("human", f"That output was invalid: {str(e)[:500]}\n"
                              "Return the corrected JSON object only."),
                ]
            else:
                time.sleep(RETRY_DELAYS[min(attempt - 1, len(RETRY_DELAYS) - 1)])
        except Exception as e:  # timeouts, 5xx, rate limits
            last_error = e
            time.sleep(RETRY_DELAYS[min(attempt - 1, len(RETRY_DELAYS) - 1)])

    raise error_cls(f"Generation failed after {max_attempts} attempts: {last_error}")


if __name__ == "__main__":
    print(as_text(get_llm().invoke("Say hello in one word.")))