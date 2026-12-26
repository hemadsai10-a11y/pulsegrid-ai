import re

VALID_STATES = {
    "AN", "AP", "AR", "AS", "BR", "CH", "CG", "DD", "DL", "DN", "GA", "GJ", "HP", "HR",
    "JH", "JK", "KA", "KL", "LA", "LD", "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR",
    "PB", "PY", "RJ", "SK", "TN", "TR", "TS", "UK", "UP", "WB",
}

PLATE_REGEX = re.compile(r"^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{4})$")
TO_LETTER = {"0": "O", "1": "I", "2": "Z", "4": "A", "5": "S", "6": "G", "8": "B"}
TO_DIGIT = {"O": "0", "D": "0", "Q": "0", "I": "1", "L": "1", "Z": "2", "A": "4", "S": "5", "G": "6", "B": "8"}

def clean_text(text):
    return re.sub(r"[^A-Z0-9]", "", text.upper())

def format_plate(compact):
    match = PLATE_REGEX.match(compact)
    if not match:
        return None
    state, district, series, number = match.groups()
    if state not in VALID_STATES:
        return None
    return f"{state}-{district.zfill(2)}-{series}-{number}"

def fix_plate(raw):
    compact = clean_text(raw)
    plate = format_plate(compact)
    if plate:
        return plate

    size = len(compact)
    if size < 9 or size > 11:
        return None

    series_length = size - 8
    chars = list(compact)
    for i in range(size):
        is_letter_slot = i < 2 or (4 <= i < 4 + series_length)
        if is_letter_slot:
            chars[i] = TO_LETTER.get(chars[i], chars[i])
        else:
            chars[i] = TO_DIGIT.get(chars[i], chars[i])
    return format_plate("".join(chars))

def find_plate_in_text(raw):
    compact = clean_text(raw)
    for size in (10, 9, 11):
        for start in range(0, len(compact) - size + 1):
            plate = fix_plate(compact[start:start + size])
            if plate:
                return plate
    return None
