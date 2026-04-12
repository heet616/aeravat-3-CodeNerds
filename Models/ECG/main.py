import os

import torch
import pytorch_lightning as pl
from pytorch_lightning.callbacks import ModelCheckpoint

from dataset.dataset import get_loaders
from model.topic_transformer import TopicTransformer

from config import *


def init_directory():
    if not os.path.exists('./logs'):
        os.mkdir('./logs')
    if not os.path.exists('./logs/results'):
        os.mkdir('./logs/results')


def validate_training_inputs():
    if not os.path.isdir(DATA_CONFIG['data_dir']):
        raise FileNotFoundError(
            f"DATA_CONFIG['data_dir'] does not exist: {DATA_CONFIG['data_dir']}\n"
            "Set ECG_DATA_DIR environment variable or update config.py."
        )

    required_files = [
        DATA_CONFIG['train_labels_csv'],
        DATA_CONFIG['val_labels_csv'],
        DATA_CONFIG['test_labels_csv'],
    ]
    for path in required_files:
        if not os.path.isfile(path):
            raise FileNotFoundError(f"Required label file not found: {path}")


def cli_main():
    pl.seed_everything(1234)
    validate_training_inputs()

    if use_gpu:
        # Improve Tensor Core utilization on supported NVIDIA GPUs.
        torch.set_float32_matmul_precision('high')

    train_loader, val_loader, test_loader, vocab = get_loaders(DATA_CONFIG)

    model = TopicTransformer(vocab, **MODEL_CONFIG)

    checkpoint_callback = ModelCheckpoint(save_top_k=-1, save_last=False)

    trainer_kwargs = {
        'max_epochs': HYPER_PARAMETERS_CONFIG['epochs'],
        'default_root_dir': 'logs/training/',
        'log_every_n_steps': 5,
        'callbacks': [checkpoint_callback],
    }
    if use_gpu:
        trainer_kwargs.update({'accelerator': 'gpu', 'devices': 1})
    else:
        trainer_kwargs.update({'accelerator': 'cpu', 'devices': 1})

    trainer = pl.Trainer(**trainer_kwargs)

    trainer.fit(model, train_loader, val_loader)


if __name__ == '__main__':
    use_gpu = 1 if USE_GPU and torch.cuda.is_available() else 0
    init_directory()
    cli_main()
