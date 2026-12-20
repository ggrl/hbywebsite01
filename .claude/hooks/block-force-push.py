#!/usr/bin/env python3
"""PreToolUse-Hook für Claude Code: blockiert Force-Pushes.

Erkennt: --force, -f (auch kombiniert wie -fu), +refspec (git push origin +main).
--force-with-lease ist standardmäßig erlaubt (siehe ALLOW_FORCE_WITH_LEASE).

Exit 2 = Tool-Aufruf blockieren; stderr wird Claude als Begründung angezeigt.
"""
import json
import os
import re
import shlex
import sys

ALLOW_FORCE_WITH_LEASE = True


def split_segments(cmd: str):
    # Verkettete Befehle einzeln prüfen: &&, ||, ;, |, Zeilenumbruch
    return re.split(r"&&|\|\||[;|\n]", cmd)


def tokenize(segment: str):
    try:
        return shlex.split(segment)
    except ValueError:  # z.B. unbalancierte Quotes
        return segment.split()


def force_reason(tokens):
    git_idx = next(
        (i for i, t in enumerate(tokens) if os.path.basename(t) == "git"), None
    )
    if git_idx is None:
        return None
    try:
        push_idx = tokens.index("push", git_idx + 1)
    except ValueError:
        return None

    for arg in tokens[push_idx + 1 :]:
        if arg.startswith("--force-with-lease") or arg == "--force-if-includes":
            if not ALLOW_FORCE_WITH_LEASE:
                return arg
            continue
        if arg == "--force":
            return arg
        if arg.startswith("-") and not arg.startswith("--") and "f" in arg[1:]:
            return arg
        if arg.startswith("+"):
            return f"{arg} (Force-Refspec)"
    return None


def main():
    try:
        data = json.load(sys.stdin)
    except json.JSONDecodeError:
        return 0  # Unerwartete Eingabe: nicht blockieren

    if data.get("tool_name") != "Bash":
        return 0
    cmd = data.get("tool_input", {}).get("command", "")

    for segment in split_segments(cmd):
        reason = force_reason(tokenize(segment))
        if reason:
            print(
                f"Blockiert: Force-Push ({reason}) ist in diesem Projekt nicht erlaubt. "
                "Pushe normal oder frag den Nutzer, ob er den Force-Push selbst ausführt."
                + (" --force-with-lease ist erlaubt." if ALLOW_FORCE_WITH_LEASE else ""),
                file=sys.stderr,
            )
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
