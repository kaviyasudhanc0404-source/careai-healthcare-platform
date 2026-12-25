"""Skin-condition classifier: EfficientNet-B0 trained on DermNet (23 classes), run with ONNX Runtime.

Model files (from training/skin_model_training.ipynb, then training/add_skin_check.py):
  models/skin_disease_model.onnx  input  float32 [N, 224, 224, 3], RGB pixels 0-255 (normalised inside the model)
                                  output probabilities     float32 [N, 23], one per class
                                  output skin_probability  float32 [N, 1], how likely the photo shows skin at all
  models/skin_classes.json        class names in the model's output order
"""
import io
import json
import os
import threading

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

from skin_conditions import CONDITIONS, INCONCLUSIVE, SEVERITIES

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
MODEL_PATH = os.path.join(MODELS_DIR, 'skin_disease_model.onnx')
CLASSES_PATH = os.path.join(MODELS_DIR, 'skin_classes.json')
INPUT_SIZE = (224, 224)
# The small cloud instance has a fraction of one CPU: more threads only add overhead
NUM_THREADS = int(os.getenv('MODEL_THREADS', '1'))
# Below this the top answer is right only about 1 time in 3 (DermNet test set), so no single condition is named
LOW_CONFIDENCE = 0.40
# The 23 classes have no "not skin" answer, so the model would label ANY picture as a condition. A second output,
# trained by training/add_skin_check.py, says whether the photo shows skin. Below this, no condition is reported.
SKIN_OUTPUT = 'skin_probability'
MIN_SKIN_PROBABILITY = 0.5
# Decoded size limit: a small file can hold a huge picture that would use up the server's memory
MAX_PIXELS = 25_000_000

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
_probabilities_output = None
_classes: list[str] = []
_lock = threading.Lock()  # one photo at a time: the small instance has little memory and a single CPU


class NotSkinImageError(ValueError):
    """The photo does not appear to show skin."""


def load_model() -> bool:
    """Load the model and class list once at startup. Returns False if they are missing or invalid."""
    global _session, _input_name, _probabilities_output, _classes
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
        if SKIN_OUTPUT not in [output.name for output in session.get_outputs()]:
            raise ValueError(f'model has no {SKIN_OUTPUT!r} output; run training/add_skin_check.py on it')
        outputs = session.get_outputs()[0].shape[-1]
        if outputs != len(classes):
            raise ValueError(f'model has {outputs} outputs but skin_classes.json lists {len(classes)} classes')

        _input_name, _probabilities_output = session.get_inputs()[0].name, session.get_outputs()[0].name
        _session, _classes = session, classes
        print(f'✅ Skin model loaded ({len(classes)} classes)')
    except Exception as e:
        print(f'⚠️ Could not load skin model: {e}')
        _session = None
    return _session is not None


def is_loaded() -> bool:
    return _session is not None


def load_image(image_bytes: bytes) -> Image.Image:
    """Decode an upload into a 224x224 RGB image, resized the same way as in training (bicubic stretch)."""
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.draft('RGB', (INPUT_SIZE[0] * 4, INPUT_SIZE[1] * 4))  # decode large JPEGs at a reduced size
        if img.width * img.height <= MAX_PIXELS:
            img = ImageOps.exif_transpose(img)  # phone photos store their rotation in EXIF
            return img.convert('RGB').resize(INPUT_SIZE, Image.Resampling.BICUBIC)
    except Exception:
        raise ValueError('Could not read the image. Please upload a valid PNG or JPEG photo.')
    raise ValueError('The image resolution is too high. Please upload a smaller photo.')


def predict(image_bytes: bytes) -> dict:
    """Classify a skin photo: the most likely condition with advice, plus the next two possibilities.

    When the model is unsure, no condition is named and the top three are returned as possibilities."""
    if _session is None:
        raise RuntimeError('Skin model is not loaded')
    with _lock:
        batch = np.asarray(load_image(image_bytes), dtype=np.float32)[np.newaxis]  # (1, 224, 224, 3), pixels 0-255
        probabilities, skin_probability = _session.run([_probabilities_output, SKIN_OUTPUT], {_input_name: batch})
    if skin_probability[0, 0] < MIN_SKIN_PROBABILITY:
        raise NotSkinImageError(
            'This photo does not seem to show skin. Please upload a clear, close-up photo of the affected skin area.'
        )
    ranked = np.argsort(probabilities[0])[::-1][:3]
    candidates = [{'condition': _classes[i], 'confidence': float(probabilities[0, i])} for i in ranked]
    best = candidates[0]
    low_confidence = best['confidence'] < LOW_CONFIDENCE
    if low_confidence:
        # Keep the most urgent severity, so a possible melanoma still sends the patient to a doctor
        severity = max((CONDITIONS[c['condition']]['severity'] for c in candidates), key=SEVERITIES.index)
        advice = {**INCONCLUSIVE, 'severity': severity}
    else:
        advice = CONDITIONS[best['condition']]
    return {
        **best,
        **advice,
        'alternative_diagnoses': candidates if low_confidence else candidates[1:],
        'low_confidence': low_confidence,
        'note': LOW_CONFIDENCE_NOTE if low_confidence else None,
        'disclaimer': DISCLAIMER,
    }
