"""Create independent disposable WP21 password files, keeping existing ones."""

import argparse
import os
import secrets
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    directory = parser.parse_args().directory
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)

    created = 0
    for role in ("bootstrap", "migration", "runtime"):
        try:
            fd = os.open(
                directory / f"{role}.password", os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600
            )
        except FileExistsError:
            continue
        with os.fdopen(fd, "w", encoding="ascii", newline="\n") as stream:
            stream.write(secrets.token_hex(32) + "\n")
        created += 1
    print(f"Created {created} dedicated WP21 development secret files.")


if __name__ == "__main__":
    main()
