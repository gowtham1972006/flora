"""
FLORA FL Inspection — Direct prediction test (no Flask subprocess).
Loads the trained global model directly and runs predictions on dataset images.
Measures inference time. No Grad-CAM to keep it fast.
Does NOT modify production files.
"""
import sys, json, time, traceback
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import torch
from PIL import Image
from preprocessing.transforms import get_eval_transform, preprocess_single_image
from models.efficientnet import create_model
from config import CHECKPOINT_DIR

CHECKPOINT = CHECKPOINT_DIR / 'global_final.pt'
CENTRALIZED = CHECKPOINT_DIR / 'centralized_best.pt'


def load_model_from_checkpoint(ckpt_path):
    t0 = time.time()
    ckpt = torch.load(ckpt_path, map_location='cpu', weights_only=False)
    num_classes = ckpt.get('num_classes', 5)
    class_names = ckpt.get('class_names', [f'Class_{i}' for i in range(num_classes)])
    model = create_model(num_classes=num_classes, freeze_base=False,
                         pretrained=False, device=torch.device('cpu'))
    model.load_state_dict(ckpt['model_state_dict'])
    model.eval()
    load_time = time.time() - t0
    return model, class_names, load_time


def run_predictions(model, class_names, test_cases):
    transform = get_eval_transform()
    results = []
    for img_path, true_label in test_cases:
        p = Path(img_path)
        if not p.exists():
            results.append({'img': str(p), 'true': true_label, 'pred': 'FILE_MISSING', 'conf': 0, 'correct': False, 'ms': 0})
            continue
        try:
            img = Image.open(str(p)).convert('RGB')
            tensor = transform(img).unsqueeze(0)
            t0 = time.time()
            with torch.no_grad():
                logits = model(tensor)
                probs = torch.softmax(logits, dim=1)
                conf, pred_idx = torch.max(probs, 1)
            elapsed_ms = (time.time() - t0) * 1000
            pred_class = class_names[pred_idx.item()]
            confidence = round(conf.item() * 100, 1)
            correct = pred_class.lower().replace('_','') == true_label.lower().replace('_','')
            all_probs = {class_names[i]: round(probs[0,i].item()*100,1) for i in range(len(class_names))}
            results.append({'img': p.name, 'true': true_label, 'pred': pred_class,
                            'conf': confidence, 'correct': correct, 'ms': elapsed_ms,
                            'all_probs': all_probs})
        except Exception as e:
            results.append({'img': str(p), 'true': true_label, 'pred': f'ERROR:{e}', 'conf': 0, 'correct': False, 'ms': 0})
    return results


def main():
    base = Path(__file__).parent.parent / 'data' / 'processed'

    # 3 images per class = 15 test cases
    test_cases = []
    for cls in ['Chlorosis', 'Healthy', 'Powdery_Mildew', 'Rust', 'Wilting']:
        cls_dir = base / cls
        imgs = sorted(cls_dir.glob('*.jpg'))
        for img in imgs[:3]:
            test_cases.append((str(img), cls))

    # ── Test 1: global_final.pt (FedSCAFFOLD output) ──────────────────────────
    print('=' * 65)
    print('MODEL A: global_final.pt  (FedSCAFFOLD — 5 rounds, production)')
    print('=' * 65)
    model_a, classes_a, load_a = load_model_from_checkpoint(CHECKPOINT)
    print(f'  Load time: {load_a*1000:.0f}ms')
    print(f'  Classes: {classes_a}')
    print()

    results_a = run_predictions(model_a, classes_a, test_cases)
    correct_a = sum(r['correct'] for r in results_a)
    timings_a = [r['ms'] for r in results_a if r['ms'] > 0]

    print(f'  {"Image":<30} {"True":^20} {"Predicted":^20} {"Conf":>5}  {"Result"}')
    print(f'  {"-"*30} {"-"*20} {"-"*20} {"-"*5}  {"-"*7}')
    for r in results_a:
        status = 'CORRECT' if r['correct'] else 'WRONG'
        print(f'  {r["img"]:<30} {r["true"]:^20} {r["pred"]:^20} {r["conf"]:>4.0f}%  {status}')

    print()
    print(f'  Accuracy: {correct_a}/{len(results_a)} = {100*correct_a/max(1,len(results_a)):.0f}%')
    if timings_a:
        print(f'  Avg inference time: {sum(timings_a)/len(timings_a):.1f}ms')
        print(f'  Min/Max: {min(timings_a):.1f}ms / {max(timings_a):.1f}ms')

    # ── Test 2: centralized_best.pt (baseline, epoch 2 val_acc=0.80) ─────────
    print()
    print('=' * 65)
    print('MODEL B: centralized_best.pt  (Centralized baseline — 2 epochs)')
    print('=' * 65)
    try:
        model_b, classes_b, load_b = load_model_from_checkpoint(CENTRALIZED)
        print(f'  Load time: {load_b*1000:.0f}ms')
        print(f'  Classes: {classes_b}')
        print()

        results_b = run_predictions(model_b, classes_b, test_cases)
        correct_b = sum(r['correct'] for r in results_b)
        timings_b = [r['ms'] for r in results_b if r['ms'] > 0]

        print(f'  {"Image":<30} {"True":^20} {"Predicted":^20} {"Conf":>5}  {"Result"}')
        print(f'  {"-"*30} {"-"*20} {"-"*20} {"-"*5}  {"-"*7}')
        for r in results_b:
            status = 'CORRECT' if r['correct'] else 'WRONG'
            print(f'  {r["img"]:<30} {r["true"]:^20} {r["pred"]:^20} {r["conf"]:>4.0f}%  {status}')

        print()
        print(f'  Accuracy: {correct_b}/{len(results_b)} = {100*correct_b/max(1,len(results_b)):.0f}%')
        if timings_b:
            print(f'  Avg inference time: {sum(timings_b)/len(timings_b):.1f}ms')
    except Exception as e:
        print(f'  ERROR loading centralized model: {e}')

    print()
    print('Done.')

if __name__ == '__main__':
    main()
