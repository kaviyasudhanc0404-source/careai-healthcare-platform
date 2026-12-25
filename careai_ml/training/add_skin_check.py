"""Add the "is this a photo of skin?" check to the exported skin model.

The 23-class model must label any picture as a skin condition, even a photo of a field. This script trains a
small skin / not-skin layer on the model's own features and saves it as a second output of the same ONNX file,
so the service still loads one model and runs it once per photo. The 23 class probabilities do not change.

Run it after every retraining:
  pip install onnx scikit-learn
  python training/add_skin_check.py exported.onnx models/skin_disease_model.onnx \
      --skin  data/dermnet data/phone_skin_photos data/lesion_closeups \
      --other data/places data/food data/textures

Give --other as much variety as possible: places, soil, food, animals, objects, documents and textures.
--skin must include close-ups of moles and lesions: without them the check rejects about 1 in 4 such photos.
"""
import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnx import TensorProto, helper, numpy_helper
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from skin_model import SKIN_OUTPUT, load_image  # noqa: E402  (the service's own preprocessing)

IMAGE_SUFFIXES = {'.jpg', '.jpeg', '.png'}
BATCH_SIZE = 32


def list_images(folders: list[str]) -> list[Path]:
    return [p for folder in folders for p in sorted(Path(folder).rglob('*')) if p.suffix.lower() in IMAGE_SUFFIXES]


def feature_name(model: onnx.ModelProto) -> str:
    """The tensor that feeds the 23-class layer (the last fully connected layer)."""
    return [node for node in model.graph.node if node.op_type == 'Gemm'][-1].input[0]


def extract_features(model: onnx.ModelProto, paths: list[Path]) -> np.ndarray:
    name = feature_name(model)
    probe = onnx.ModelProto()
    probe.CopyFrom(model)
    probe.graph.output.append(helper.make_tensor_value_info(name, TensorProto.FLOAT, None))
    session = ort.InferenceSession(probe.SerializeToString(), providers=['CPUExecutionProvider'])

    features = []
    with ThreadPoolExecutor() as pool:
        for start in range(0, len(paths), BATCH_SIZE):
            images = pool.map(lambda p: np.asarray(load_image(p.read_bytes()), np.float32), paths[start:start + BATCH_SIZE])
            features.append(session.run([name], {session.get_inputs()[0].name: np.stack(list(images))})[0])
    return np.concatenate(features)


def fit(skin: np.ndarray, other: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Logistic regression, returned as (weights, bias) for the raw features."""
    x = np.concatenate([skin, other])
    y = np.concatenate([np.ones(len(skin)), np.zeros(len(other))])
    scaler, classifier = make_pipeline(
        StandardScaler(), LogisticRegression(C=0.001, class_weight='balanced', max_iter=2000)
    ).fit(x, y).named_steps.values()
    weights = classifier.coef_[0] / scaler.scale_
    bias = classifier.intercept_ - weights @ scaler.mean_
    return weights.astype(np.float32), bias.astype(np.float32)


def add_output(model: onnx.ModelProto, weights: np.ndarray, bias: np.ndarray) -> None:
    graph = model.graph
    graph.initializer.extend([
        numpy_helper.from_array(weights.reshape(1, -1), 'skin_check.weight'),
        numpy_helper.from_array(bias.reshape(1), 'skin_check.bias'),
    ])
    graph.node.extend([
        helper.make_node('Gemm', [feature_name(model), 'skin_check.weight', 'skin_check.bias'], ['skin_logit'], transB=1),
        helper.make_node('Sigmoid', ['skin_logit'], [SKIN_OUTPUT]),
    ])
    graph.output.append(helper.make_tensor_value_info(SKIN_OUTPUT, TensorProto.FLOAT, ['batch', 1]))
    onnx.checker.check_model(model)


def main() -> None:
    parser = argparse.ArgumentParser(description='Add the skin / not-skin output to the skin model')
    parser.add_argument('source', help='ONNX file exported by the training notebook')
    parser.add_argument('target', help='where to save the model with the skin check')
    parser.add_argument('--skin', nargs='+', required=True, help='folders of skin photos')
    parser.add_argument('--other', nargs='+', required=True, help='folders of photos that do not show skin')
    args = parser.parse_args()

    model = onnx.load(args.source)
    if any(output.name == SKIN_OUTPUT for output in model.graph.output):
        parser.error(f'{args.source} already has the skin check; start from the exported model')
    skin, other = list_images(args.skin), list_images(args.other)
    print(f'{len(skin)} skin and {len(other)} other photos')
    weights, bias = fit(extract_features(model, skin), extract_features(model, other))
    add_output(model, weights, bias)
    onnx.save(model, args.target)
    print(f'Saved {args.target}')


if __name__ == '__main__':
    main()
