import io
import os
import uuid
import imagehash
from fastapi import UploadFile
from PIL import Image, UnidentifiedImageError

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
MAX_SIZE_BYTES = 5 * 1024 * 1024


async def save_and_hash_image(file: UploadFile) -> tuple[str, str | None]:
    content = await file.read()
    if len(content) > MAX_SIZE_BYTES:
        raise ValueError("Image file exceeds the 5 MB limit.")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported format. Upload JPG, PNG, or WEBP.")

    try:
        img = Image.open(io.BytesIO(content))
        img.verify()
        img = Image.open(io.BytesIO(content)).convert("RGB")
    except (UnidentifiedImageError, Exception) as exc:
        raise ValueError("Corrupt or unreadable image file.") from exc

    filename = f"{uuid.uuid4().hex}{ext}"
    dest = os.path.join(UPLOAD_DIR, filename)
    img.save(dest, format=ALLOWED_EXTENSIONS[ext])
    phash_hex = str(imagehash.phash(img))
    return f"/uploads/{filename}", phash_hex


def compute_image_similarity(hash_a: str | None, hash_b: str | None) -> float | None:
    if not hash_a or not hash_b:
        return None
    try:
        h1 = imagehash.hex_to_hash(hash_a)
        h2 = imagehash.hex_to_hash(hash_b)
        dist = h1 - h2
        return round(max(0.0, (1.0 - dist / 64.0)) * 100.0, 1)
    except Exception:
        return None
