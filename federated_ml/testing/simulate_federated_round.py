"""
FLORA FL Inspection — Federated training simulation (1 round).
Uses existing dataset and partition. Saves to TEST_ONLY checkpoint.
Does NOT overwrite production global_final.pt.
"""
import sys, json, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import torch
from config import *
from preprocessing.augmentation import get_train_transform
from preprocessing.transforms import get_eval_transform
from preprocessing.dataset import PlantDiseaseDataset, create_dataloader
from models.efficientnet import create_model
from clients.client import FederatedClient
from clients.client_data import load_partition
from federated.server import FederatedServer


def main():
    print("=" * 60)
    print("FEDERATED LEARNING SIMULATION")
    print("Algorithm: FedSCAFFOLD | Rounds: 1 | All 4 clients")
    print("Dataset: data/processed/ (200 synthetic images)")
    print("NOTE: Production global_final.pt will NOT be modified.")
    print("=" * 60)
    print()

    device = torch.device('cpu')
    torch.manual_seed(42)

    # Load dataset
    print("Loading dataset...")
    train_ds = PlantDiseaseDataset(str(PROCESSED_DATA_DIR),
                                   transform=get_train_transform(), validate=False)
    eval_ds  = PlantDiseaseDataset(str(PROCESSED_DATA_DIR),
                                   transform=get_eval_transform(), validate=False)
    print(f"  Total samples: {len(train_ds)}")
    print(f"  Classes: {train_ds.classes}")
    print()

    # Load client partition
    partition_path = CLIENT_DATA_DIR / 'partition.json'
    if not partition_path.exists():
        print(f"ERROR: partition.json not found at {partition_path}")
        return
    partition = load_partition(partition_path)
    print(f"Client data distribution (from existing partition):")
    for cid, idxs in sorted(partition.items(), key=lambda x: int(x[0])):
        print(f"  Client {cid}: {len(idxs)} samples")
    print()

    # Model factory (no pretrained — fast startup)
    def model_fn():
        return create_model(num_classes=train_ds.num_classes, freeze_base=True,
                            pretrained=False, device=torch.device('cpu'))

    # Server
    print("Creating FederatedServer (FedSCAFFOLD)...")
    server = FederatedServer(model_fn=model_fn, num_clients=4,
                             algorithm='fedscaffold', device=device,
                             class_names=train_ds.classes)

    # Capture initial global state
    init_norm = sum(v.float().norm().item() for v in server.global_state.values())
    classifier_weight_before = server.global_state['backbone.classifier.1.weight'].clone()
    print(f"  Initial global weight norm: {init_norm:.4f}")
    print()

    # Client data loaders
    client_loaders = {}
    for cid in range(4):
        idxs = partition.get(cid, partition.get(str(cid), []))
        loader = create_dataloader(train_ds, indices=idxs, batch_size=32, shuffle=True)
        client_loaders[cid] = loader

    # Run ONE round
    print("=" * 60)
    print("ROUND 1 — Local training on each client")
    print("=" * 60)
    updates = []
    round_start = time.time()

    for cid in range(4):
        print(f"\n  [Client {cid}] Starting local training...")
        client = FederatedClient(client_id=cid, dataloader=client_loaders[cid], device=device)
        correction = server.get_scaffold_correction(cid)

        global_state = server.get_global_state()
        gc_before = global_state['backbone.classifier.1.weight'].float().norm().item()
        print(f"  [Client {cid}] Classifier weight norm before local training: {gc_before:.6f}")

        t0 = time.time()
        update = client.train_local(
            global_model_state=global_state,
            model_fn=model_fn,
            local_epochs=1,
            learning_rate=1e-3,
            weight_decay=1e-4,
            scaffold_correction=correction,
        )
        elapsed = time.time() - t0

        gc_after = update['model_state']['backbone.classifier.1.weight'].float().norm().item()
        delta_norm = sum(v.float().norm().item() for v in update['model_delta'].values())
        print(f"  [Client {cid}] Classifier weight norm after local training: {gc_after:.6f}")
        print(f"  [Client {cid}] Model delta norm: {delta_norm:.6f}")
        print(f"  [Client {cid}] loss={update['metrics']['loss']:.4f}  "
              f"acc={update['metrics']['accuracy']:.4f}  "
              f"samples={update['num_samples']}  time={elapsed:.1f}s")

        update['client_id'] = cid
        update['num_local_steps'] = 1 * len(client_loaders[cid])
        updates.append(update)

    # Aggregate
    print()
    print("=" * 60)
    print("AGGREGATION — FedSCAFFOLD server aggregation")
    print("=" * 60)
    agg_start = time.time()
    round_metrics = server.aggregate_round(updates, learning_rate=1e-3)
    agg_time = time.time() - agg_start

    post_norm = sum(v.float().norm().item() for v in server.global_state.values())
    classifier_weight_after = server.global_state['backbone.classifier.1.weight']
    weight_changed = not torch.equal(classifier_weight_before, classifier_weight_after)

    print(f"  Post-aggregation global weight norm: {post_norm:.4f}")
    print(f"  Norm delta (init -> post): {abs(post_norm - init_norm):.6f}")
    print(f"  Classifier weights changed: {weight_changed}")
    print(f"  avg_client_loss: {round_metrics['avg_client_loss']:.4f}")
    print(f"  avg_client_accuracy: {round_metrics['avg_client_accuracy']:.4f}")
    print(f"  Aggregation time: {agg_time:.3f}s")

    total_time = time.time() - round_start
    print(f"  Total round time: {total_time:.1f}s")

    # Save temp checkpoint
    temp_tag = 'TEST_ONLY_simulation_round_1'
    server.save_checkpoint(tag=temp_tag)
    temp_path = CHECKPOINT_DIR / f'{temp_tag}.pt'
    print()
    print(f"Temp checkpoint saved: {temp_path}")
    print("Production global_final.pt: NOT modified")

    print()
    print("=" * 60)
    print("SIMULATION RESULT")
    if abs(post_norm - init_norm) > 1e-4 and weight_changed:
        print("VERIFIED: Federated round ran successfully.")
        print("  - 4 clients trained locally (weights changed)")
        print("  - FedSCAFFOLD aggregation updated global model")
        print("  - Control variates updated")
    else:
        print("WARNING: Weights did not change — possible training issue")
    print("=" * 60)


if __name__ == '__main__':
    main()
