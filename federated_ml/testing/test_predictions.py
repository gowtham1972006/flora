"""
FLORA FL Inspection — Real image prediction test.
Tests Flask API with actual dataset images. Does NOT modify production files.
"""
import sys, json, base64, io, time, subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import urllib.request, urllib.error

PORT = 5088

def predict(img_path, label, port=PORT):
    with open(img_path, 'rb') as f:
        b64 = base64.b64encode(f.read()).decode('utf-8')
    data = json.dumps({'image': b64, 'gradcam': True}).encode()
    req = urllib.request.Request(
        f'http://localhost:{port}/predict',
        data=data, headers={'Content-Type': 'application/json'}, method='POST'
    )
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=30) as r:
        result = json.loads(r.read())
    elapsed_ms = (time.time() - t0) * 1000
    has_gradcam = bool(result.get('gradcam_base64'))
    predicted = result.get('predicted_class', 'ERROR')
    conf = result.get('confidence', 0)
    correct = predicted.lower().replace('_', '') == label.lower().replace('_', '')
    status = 'CORRECT' if correct else 'WRONG'
    print(f"  [{status}] Label={label:20s} -> Predicted={predicted:20s}  Conf={conf:5.1f}%  GradCAM={has_gradcam}  Time={elapsed_ms:.0f}ms")
    if not correct:
        probs = result.get('all_probabilities', {})
        print(f"           All probs: {probs}")
    return result, correct


def main():
    print("Starting Flask API...")
    proc = subprocess.Popen(
        ['python', 'inference.py', '--port', str(PORT)],
        cwd=str(Path(__file__).parent.parent),
        stdout=subprocess.PIPE, stderr=subprocess.PIPE
    )
    time.sleep(8)

    # Health check
    try:
        health_req = urllib.request.Request(f'http://localhost:{PORT}/health', method='GET')
        with urllib.request.urlopen(health_req, timeout=5) as r:
            health = json.loads(r.read())
        print(f"Health: {health}")
    except Exception as e:
        print(f"Health check FAILED: {e}")
        proc.terminate()
        return

    print()
    print("=" * 70)
    print("REAL IMAGE PREDICTION TESTS (using data/processed/)")
    print("=" * 70)

    base = Path(__file__).parent.parent / 'data' / 'processed'
    tests = []
    # Pick 2 images per class
    for cls in ['Chlorosis', 'Healthy', 'Powdery_Mildew', 'Rust', 'Wilting']:
        cls_dir = base / cls
        imgs = sorted(cls_dir.glob('*.jpg'))[:3]  # first 3 images
        for img in imgs:
            tests.append((str(img), cls))

    correct_count = 0
    total = 0
    timings = []
    for img_path, label in tests:
        try:
            t0 = time.time()
            result, correct = predict(img_path, label)
            timings.append((time.time() - t0) * 1000)
            if correct:
                correct_count += 1
            total += 1
        except Exception as e:
            print(f"  ERROR on {label}: {e}")
            total += 1

    print()
    print(f"Accuracy on {total} test images: {correct_count}/{total} = {100*correct_count/max(1,total):.0f}%")
    if timings:
        print(f"Avg prediction time: {sum(timings)/len(timings):.0f}ms")
        print(f"Min/Max: {min(timings):.0f}ms / {max(timings):.0f}ms")

    print()
    print("=" * 70)
    print("ERROR HANDLING TESTS")
    print("=" * 70)

    # Invalid base64
    bad = json.dumps({'image': 'NOT_VALID_BASE64!!!', 'gradcam': False}).encode()
    req_bad = urllib.request.Request(f'http://localhost:{PORT}/predict', data=bad,
        headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req_bad, timeout=10) as r:
            print(f"  Invalid b64: Unexpected success: {r.read()}")
    except urllib.error.HTTPError as e:
        print(f"  Invalid b64: HTTP {e.code} (expected 400) -> {e.read().decode()}")

    # Missing field
    missing = json.dumps({'not_image': 'oops'}).encode()
    req_miss = urllib.request.Request(f'http://localhost:{PORT}/predict', data=missing,
        headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req_miss, timeout=10) as r:
            print(f"  Missing field: Unexpected success")
    except urllib.error.HTTPError as e:
        print(f"  Missing field: HTTP {e.code} (expected 400) -> {e.read().decode()}")

    # Measure repeated request performance
    print()
    print("=" * 70)
    print("REPEATED REQUEST PERFORMANCE (5 requests, same image)")
    print("=" * 70)
    sample_img = str(base / 'Chlorosis' / 'chlorosis_000.jpg')
    with open(sample_img, 'rb') as f:
        b64_sample = base64.b64encode(f.read()).decode('utf-8')
    for i in range(5):
        d = json.dumps({'image': b64_sample, 'gradcam': False}).encode()
        rq = urllib.request.Request(f'http://localhost:{PORT}/predict', data=d,
            headers={'Content-Type': 'application/json'}, method='POST')
        t0 = time.time()
        with urllib.request.urlopen(rq, timeout=15) as r:
            res2 = json.loads(r.read())
        ms = (time.time() - t0) * 1000
        print(f"  Request {i+1}: {res2.get('predicted_class')} {res2.get('confidence')}%  {ms:.0f}ms")

    proc.terminate()
    print()
    print("Test script complete.")


if __name__ == '__main__':
    main()
