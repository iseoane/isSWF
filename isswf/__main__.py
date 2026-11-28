"""Operator CLI for U1."""
import argparse
import json
import sys

from .intake import IntakeError, authorize, decide, prepare, show


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m isswf")
    parser.add_argument("--state", required=True, help="directorio privado de estado")
    commands = parser.add_subparsers(dest="command", required=True)
    auth = commands.add_parser("authorize")
    auth.add_argument("file")
    prep = commands.add_parser("prepare")
    prep.add_argument("file")
    decision = commands.add_parser("decide")
    decision.add_argument("file")
    display = commands.add_parser("show")
    display.add_argument("id", nargs="?")
    args = parser.parse_args(argv)
    try:
        if args.command == "authorize":
            result = authorize(args.state, args.file)
        elif args.command == "prepare":
            result = prepare(args.state, args.file)
        elif args.command == "decide":
            result = decide(args.state, args.file)
        else:
            result = show(args.state, args.id)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except IntakeError as exc:
        print(f"isswf: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
