import argparse
import csv
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests
from requests.adapters import HTTPAdapter


BASE_URL = "https://physionet.org/files/challenge-2021/1.0.3/training"
_thread_local = threading.local()


def get_session(pool_maxsize):
    session = getattr(_thread_local, "session", None)
    if session is None:
        session = requests.Session()
        adapter = HTTPAdapter(pool_connections=pool_maxsize, pool_maxsize=pool_maxsize, max_retries=0)
        session.mount("https://", adapter)
        session.mount("http://", adapter)
        _thread_local.session = session
    return session


def read_event_ids(labels_csv, limit=None):
    event_ids = []
    with open(labels_csv, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            event_ids.append(row["EventID"])
            if limit is not None and len(event_ids) >= limit:
                break
    return event_ids


def download_file(url, out_path, connect_timeout=15, read_timeout=60, retries=5, pool_maxsize=64):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
        return "skipped", out_path

    last_error = "unknown"
    for attempt in range(1, retries + 1):
        try:
            session = get_session(pool_maxsize)
            with session.get(url, stream=True, timeout=(connect_timeout, read_timeout)) as r:
                if r.status_code == 200:
                    tmp_path = out_path + f".part.{os.getpid()}.{threading.get_ident()}"
                    with open(tmp_path, "wb") as f:
                        for chunk in r.iter_content(chunk_size=1 << 16):
                            if chunk:
                                f.write(chunk)
                    os.replace(tmp_path, out_path)
                    return "ok", out_path

                if r.status_code == 404:
                    return "http_404", out_path

                if r.status_code in (429, 500, 502, 503, 504):
                    last_error = f"http_{r.status_code}"
                else:
                    return f"http_{r.status_code}", out_path
        except requests.RequestException as exc:
            last_error = exc.__class__.__name__

        if attempt < retries:
            time.sleep(min(2 ** (attempt - 1), 8))

    return f"failed_after_retries:{last_error}", out_path


def download_record(event_id, out_root, connect_timeout, read_timeout, retries, pool_maxsize):
    results = []
    for ext in (".hea", ".mat"):
        rel_path = event_id + ext
        url = f"{BASE_URL}/{rel_path}"
        out_path = os.path.join(out_root, rel_path.replace("/", os.sep))
        results.append(
            download_file(
                url,
                out_path,
                connect_timeout=connect_timeout,
                read_timeout=read_timeout,
                retries=retries,
                pool_maxsize=pool_maxsize,
            )
        )
    return results


def main():
    parser = argparse.ArgumentParser(description="Download PhysioNet Challenge 2021 records listed in labels CSV")
    parser.add_argument("--labels-csv", required=True, help="Path to labels CSV with EventID column")
    parser.add_argument("--out-root", required=True, help="Output training root used as ECG_DATA_DIR")
    parser.add_argument("--limit", type=int, default=None, help="Optional max number of records to download")
    parser.add_argument("--workers", type=int, default=32, help="Download worker threads")
    parser.add_argument("--retries", type=int, default=5, help="Retry attempts for transient failures")
    parser.add_argument("--connect-timeout", type=int, default=15, help="Connect timeout in seconds")
    parser.add_argument("--read-timeout", type=int, default=60, help="Read timeout in seconds")
    parser.add_argument("--progress-every", type=int, default=100, help="Log progress every N records")
    args = parser.parse_args()

    event_ids = read_event_ids(args.labels_csv, limit=args.limit)
    total_files = len(event_ids) * 2
    print(f"Records: {len(event_ids)} | Files: {total_files}")

    counts = {"ok": 0, "skipped": 0, "failed": 0}
    failures = []
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futures = [
            ex.submit(
                download_record,
                event_id,
                args.out_root,
                args.connect_timeout,
                args.read_timeout,
                args.retries,
                args.workers,
            )
            for event_id in event_ids
        ]
        for i, fut in enumerate(as_completed(futures), start=1):
            try:
                record_results = fut.result()
                for status, path in record_results:
                    if status in ("ok", "skipped"):
                        counts[status] += 1
                    else:
                        counts["failed"] += 1
                        if len(failures) < 20:
                            failures.append((status, path))
            except Exception as exc:
                counts["failed"] += 2
                print(f"FAILED exception: {exc}")

            if i % args.progress_every == 0 or i == len(event_ids):
                print(
                    f"Progress records {i}/{len(event_ids)} | ok={counts['ok']} "
                    f"skipped={counts['skipped']} failed={counts['failed']}"
                )

    print("Done")
    print(counts)
    if failures:
        print("Sample failures (up to 20):")
        for status, path in failures:
            print(f"FAILED {status}: {path}")


if __name__ == "__main__":
    main()
