"""Skin-condition classifier: EfficientNet-B0 trained on DermNet (23 classes), run with ONNX Runtime.

Model files (from training/skin_model_training.ipynb):
  models/skin_disease_model.onnx  input  float32 [N, 224, 224, 3], RGB pixels 0-255 (normalised inside the model)
                                  output float32 [N, 23], probabilities
  models/skin_classes.json        class names in the model's output order
"""
import io
import json
import os

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

from skin_conditions import CONDITIONS

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
MODEL_PATH = os.path.join(MODELS_DIR, 'skin_disease_model.onnx')
CLASSES_PATH = os.path.join(MODELS_DIR, 'skin_classes.json')
INPUT_SIZE = (224, 224)
# The small cloud instance has a fraction of one CPU: more threads only add overhead
NUM_THREADS = int(os.getenv('MODEL_THREADS', '1'))
# Below this, the photo is probably unclear or shows something the model was not trained on
LOW_CONFIDENCE = 0.40
# The model labels ANY picture as one of its classes, so first check that enough of the photo has
# skin colour. The rule uses colour shade (YCbCr chroma), not brightness, so it covers light and dark skin.
MIN_SKIN_FRACTION = 0.10
SKIN_CR_RANGE = (133, 180)
SKIN_CB_RANGE = (77, 130)

DISCLAIMER = (
    'This AI analysis is for informational purposes only and should not replace professional medical advice. '
    'Please consult a dermatologist for accurate diagnosis and treatment.'
)
LOW_CONFIDENCE_NOTE = (
    'The model is not confident about this photo. It may be blurry, too far away, badly lit, or show a condition '
    'the model does not know. Try a clear, close-up photo in good light, and see a doctor if you are worried.'
)

_session = None
_input_name = None
_classes: list[str] = []


class NotSkinImageError(ValueError):
    """The photo does not appear to show skin."""


def load_model() -> bool:
    """Load the model and class list once at startup. Returns False if they are missing or invalid."""
    global _session, _input_name, _classes
    try:
        with open(CLASSES_PATH, encoding='utf-8') as f:
            classes = json.load(f)
        missing = [name for name in classes if name not in CONDITIONS]
        if missing:
            raise ValueError(f'no entry in skin_conditions.py for: {missing}')

        options = ort.SessionOptions()
        options.intra_op_num_threads = NUM_THREADS
        options.inter_op_num_threads = 1
        session = ort.InferenceSession(MODEL_PATH, options, providers=['CPUExecutionProvider'])
        outputs = session.get_outputs()[0].shape[-1]
        if outputs != len(classes):
            raise ValueError(f'model has {outputs} outputs but skin_classes.json lists {len(classes)} classes')

        _session, _input_name, _classes = session, session.get_inputs()[0].name, classes
        print(f'✅ Skin model loaded ({len(classes)} classes)')
    except Exception as e:
        print(f'⚠️ Could not load skin model: {e}')
        _session = None
    return _session is not None


def is_loaded() -> bool:
    return _session is not None


def _load_image(image_bytes: bytes) -> Image.Image:
    """Decode an upload into a 224x224 RGB image, resized the same way as in training (bicubic stretch)."""
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImageOps.exif_transpose(img)  # phone photos store their rotation in EXIF
        return img.convert('RGB').resize(INPUT_SIZE, Image.Resampling.BICUBIC)
    except Exception:
        raise ValueError('Could not read the image. Please upload a valid PNG or JPEG photo.')


def skin_fraction(img: Image.Image) -> float:
    """Share of pixels with a skin-like colour (0-1)."""
    _, cb, cr = np.asarray(img.convert('YCbCr'), dtype=np.int16).transpose(2, 0, 1)
    skin = (cr >= SKIN_CR_RANGE[0]) & (cr <= SKIN_CR_RANGE[1]) & (cb >= SKIN_CB_RANGE[0]) & (cb <= SKIN_CB_RANGE[1])
    return float(skin.mean())


def predict(image_bytes: bytes) -> dict:
    """Classify a skin photo: the most likely condition with advice, plus the next two possibilities."""
    if _session is None:
        raise RuntimeError('Skin model is not loaded')
    img = _load_image(image_bytes)
    if skin_fraction(img) < MIN_SKIN_FRACTION:
        raise NotSkinImageError(
            'This photo does not seem to show skin. Please upload a clear, close-up photo of the affected skin area.'
        )
    batch = np.asarray(img, dtype=np.float32)[np.newaxis]  # (1, 224, 224, 3), pixels 0-255
    probabilities = _session.run(None, {_input_name: batch})[0][0]
    ranked = np.argsort(probabilities)[::-1]
    condition = _classes[ranked[0]]
    confidence = float(probabilities[ranked[0]])
    low_confidence = confidence < LOW_CONFIDENCE
    return {
        'condition': condition,
        'confidence': confidence,
        **CONDITIONS[condition],
        'alternative_diagnoses': [
            {'condition': _classes[i], 'confidence': float(probabilities[i])} for i in ranked[1:3]
        ],
        'low_confidence': low_confidence,
        'note': LOW_CONFIDENCE_NOTE if low_confidence else None,
        'disclaimer': DISCLAIMER,
    }
