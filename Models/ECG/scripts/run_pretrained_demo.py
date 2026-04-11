import argparse
import csv
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(__file__)))

import pandas as pd
import torch
from torch.utils.data import DataLoader
from torchvision import transforms

from dataset.dataset import ECGDataset, collate_fn
from model.topic_transformer import TopicTransformer
from utils.transforms import ToTensor


def main():
    parser = argparse.ArgumentParser(description="Run pretrained checkpoint on a labels CSV")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--labels-csv", required=True)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--max-batches", type=int, default=2)
    parser.add_argument("--out-csv", default="logs/results/demo_predictions.csv")
    args = parser.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = TopicTransformer.load_from_checkpoint(checkpoint_path=args.checkpoint).to(device)
    model.eval()

    test_df = pd.read_csv(args.labels_csv)
    dataset = ECGDataset(
        length=len(test_df),
        dataset=test_df,
        vocab=model.vocab,
        training=False,
        waveform_dir=args.data_root,
        transform=transforms.Compose([ToTensor()]),
    )
    loader = DataLoader(dataset, batch_size=args.batch_size, num_workers=0, collate_fn=collate_fn)

    sample_method = {"temp": None, "k": None, "p": None, "greedy": True, "m": None}
    max_length = 50

    rows = []
    for batch_idx, batch in enumerate(loader):
        if batch_idx >= args.max_batches:
            break
        waveforms, specs, ids, targets, *_ = batch
        waveforms = waveforms.to(device)
        specs = specs.to(device)

        with torch.no_grad():
            words = model.sample(waveforms, specs, sample_method, max_length)

        generated = model.vocab.decode(words, skip_first=False)
        truth = model.vocab.decode(targets)

        for i in range(len(ids)):
            event_id = test_df.iloc[ids[i]]["EventID"]
            rows.append([event_id, truth[i], generated[i]])

    with open(args.out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["EventID", "TechnicianComments", "PredictComments"])
        writer.writerows(rows)

    print(f"Wrote {len(rows)} predictions to {args.out_csv}")
    for preview in rows[:5]:
        print("---")
        print("EventID:", preview[0])
        print("Truth:", preview[1])
        print("Pred :", preview[2])


if __name__ == "__main__":
    main()
