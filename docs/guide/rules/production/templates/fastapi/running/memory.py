"""How full the memory of this container is."""

import ctypes
from pathlib import Path

CGROUP = Path("/sys/fs/cgroup")
# Linux takes these back by itself when somebody needs the memory: copies of files, and
# lists that it can build again.
GIVEN_BACK = ("active_file", "inactive_file", "slab_reclaimable")


def used_memory_percent() -> int | None:
    """Returns how much of its memory the container has used.

    What Linux can take back doesn't count.

    Returns:
        The percentage, or None without a limit, such as on a developer's computer.
    """
    try:
        limit = (CGROUP / "memory.max").read_text().strip()
        if limit == "max":
            return None
        used = int((CGROUP / "memory.current").read_text())
        lines = (CGROUP / "memory.stat").read_text().splitlines()
    except OSError:
        return None
    stat = dict(line.split() for line in lines)
    free = sum(int(stat.get(name, 0)) for name in GIVEN_BACK)
    return round(100 * (used - free) / int(limit))


def give_back_free_memory() -> None:
    """Gives memory that Python has freed back to Linux.

    Python's memory comes from the C library, which keeps freed parts for later. Without
    this, an app would look full long after the big request is gone.
    """
    try:
        ctypes.CDLL(None).malloc_trim(0)
    except AttributeError, OSError, TypeError:  # Not glibc: Alpine, macOS or Windows
        return
