import os


def _env_int(name, default):
    value = os.getenv(name)
    if value is None:
        return default
    return int(value)


def _env_float(name, default):
    value = os.getenv(name)
    if value is None:
        return default
    return float(value)


def _env_bool(name, default):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


USE_GPU = _env_bool("ECG_USE_GPU", True)

TOPIC = True
GHOSTNET = False
SPECTRAL = False
FNET = False

FILTERED = False
ADD_NOISE = 15
NUM_WORKERS = _env_int("ECG_NUM_WORKERS", 4)

DEFAULT_DATA_DIR = "/absolute/path/to/physionet.org/files/challenge-2021/1.0.3/training"

MODEL_CONFIG = {
    "in_length": 2500,
    "in_channels": 1,
    "n_grps": 3,
    "num_classes": 8,
    "N": 4,
    "k": 3,
    "dropout": 0.3,
    "first_width": 32,
    "stride": [2, 1, 2, 1],
    "num_layers": 4,
    "d_mode": 128,
    "nhead": 8,
    "dilation": 100,
}

DATA_CONFIG = {
    "data_dir": os.getenv("ECG_DATA_DIR", DEFAULT_DATA_DIR),
    "train_labels_csv": os.getenv("ECG_TRAIN_LABELS_CSV", "dataset/train_labels.csv"),
    "val_labels_csv": os.getenv("ECG_VAL_LABELS_CSV", "dataset/val_labels.csv"),
    "test_labels_csv": os.getenv("ECG_TEST_LABELS_CSV", "dataset/test_labels.csv"),
}

HYPER_PARAMETERS_CONFIG = {
    "learning_rate": _env_float("ECG_LEARNING_RATE", 0.0001),
    "batch_size": _env_int("ECG_BATCH_SIZE", 32),
    "epochs": _env_int("ECG_EPOCHS", 60),
}

CHECKPOINT_LOCATION = os.getenv("ECG_CHECKPOINT", "checkpoints/paper_topic10.ckpt")

LIST_MAIN_WORDS = ['atrial', 'fibrillation/flutter', '2nd', 'degree', 'av', 'block', '3rd',
                   'sinus', 'rhythm', 'svt', 'vt', 'tachycardia', 'bradycardia', 'at', 'unk', 'bpm', 'with',
                   'arrhythmia', '1st']
