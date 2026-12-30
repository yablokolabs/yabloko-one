"""Request limits and evidence checks shared by the Space and its tests."""

from release import check, prompt


def normalize(text):
    if not isinstance(text, str) or not 10 <= len(text.strip()) <= 2400:
        raise ValueError("Use a brief of 10 to 2,400 characters.")
    text = text.strip()
    prompt("fde", text)
    return text


def validated(text, raw):
    return check("fde", text, raw)
