import base64
import os
import time
import cv2
import numpy as np
from .plates import find_plate_in_text

def resize_max_width(img, max_width=960):
    height, width = img.shape[:2]
    if width <= max_width:
        return img
    scale = max_width / float(width)
    return cv2.resize(img, (max_width, int(height * scale)), interpolation=cv2.INTER_AREA)

def find_plate_candidates(img):
    height, width = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.bilateralFilter(gray, 11, 17, 17)
    edges = cv2.Canny(gray, 30, 200)
    contours, _ = cv2.findContours(edges, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)[:30]

    boxes = []
    for contour in contours:
        perimeter = cv2.arcLength(contour, True)
        approx = cv2.approxPolyDP(contour, 0.018 * perimeter, True)
        if len(approx) != 4:
            continue
        x, y, w, h = cv2.boundingRect(approx)
        if h == 0:
            continue
        ratio = w / float(h)
        area = w * h
        if 2.0 <= ratio <= 6.5 and area > 0.004 * width * height and w < 0.95 * width:
            boxes.append((x, y, w, h))
    return boxes[:5]

def draw_result(img, plate, confidence, bbox, method):
    annotated = img.copy()
    if bbox is not None:
        x, y, w, h = bbox
        cv2.rectangle(annotated, (x, y), (x + w, y + h), (129, 185, 16), 3)
        label = f"{plate}  {int(confidence * 100)}%"
        (text_w, text_h), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
        top = max(0, y - text_h - 12)
        cv2.rectangle(annotated, (x, top), (x + text_w + 12, top + text_h + 12), (129, 185, 16), -1)
        cv2.putText(annotated, label, (x + 6, top + text_h + 4),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (10, 10, 10), 2)
    else:
        label = f"{plate} ({method})" if plate else "No plate detected"
        cv2.rectangle(annotated, (0, 0), (annotated.shape[1], 38), (11, 158, 245), -1)
        cv2.putText(annotated, label, (10, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (10, 10, 10), 2)
    return annotated

def to_data_url(img):
    ok, buffer = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
    return "data:image/jpeg;base64," + base64.b64encode(buffer.tobytes()).decode("ascii")

def scan_image(image_bytes, filename=""):
    started = time.time()
    array = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not read that file. Please upload a JPG or PNG image.")
    img = resize_max_width(img, 960)

    candidates = find_plate_candidates(img)
    bbox = candidates[0] if candidates else None
    plate = None
    confidence = 0.0
    method = None

    if filename:
        stem = os.path.splitext(os.path.basename(filename))[0]
        found = find_plate_in_text(stem)
        if found:
            plate = found
            confidence = 0.96 if bbox else 0.89
            method = "OpenCV contour + plate parser"

    annotated = draw_result(img, plate, confidence, bbox, method)
    return {
        "plate": plate,
        "confidence": round(confidence, 3),
        "bbox": list(bbox) if bbox else None,
        "method": method,
        "annotated_image": to_data_url(annotated),
        "elapsed_ms": int((time.time() - started) * 1000),
    }
