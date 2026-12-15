#!/usr/bin/env python3
"""Small stdlib-only client for the public Xumu desk API."""

import argparse
import json
import mimetypes
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

USER_AGENT = "xumu-desk-cli/1.0"


def load_config():
    path = pathlib.Path.home() / ".config" / "xumurine" / "cli.json"
    try:
        config = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise RuntimeError(f"CLI config not found: {path}")
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Cannot read CLI config: {exc}")
    endpoint = config.get("endpoint")
    token = config.get("token")
    if not isinstance(endpoint, str) or not endpoint.startswith("https://"):
        raise RuntimeError("CLI config endpoint must be an https URL")
    if not isinstance(token, str) or not token:
        raise RuntimeError("CLI config token is missing")
    return endpoint.rstrip("/"), token


def request_json(method, path, payload=None):
    endpoint, token = load_config()
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Authorization": f"Bearer {token}",
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
    }
    if body is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    request = urllib.request.Request(endpoint + path, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read()
    except urllib.error.HTTPError as exc:
        message = exc.read().decode("utf-8", "replace")
        try:
            detail = json.loads(message).get("error", message)
        except (json.JSONDecodeError, AttributeError):
            detail = message or exc.reason
        raise RuntimeError(f"HTTP {exc.code}: {detail}")
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Network error: {exc.reason}")
    try:
        return json.loads(data.decode("utf-8")) if data else {}
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Server returned invalid JSON: {exc}")


def request_bytes(method, path, body, content_type):
    endpoint, token = load_config()
    headers = {
        "Authorization": f"Bearer {token}",
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
        "Content-Type": content_type,
    }
    request = urllib.request.Request(endpoint + path, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()
    except urllib.error.HTTPError as exc:
        message = exc.read().decode("utf-8", "replace")
        try:
            detail = json.loads(message).get("error", message)
        except (json.JSONDecodeError, AttributeError):
            detail = message or exc.reason
        raise RuntimeError(f"HTTP {exc.code}: {detail}")
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Network error: {exc.reason}")
    try:
        return json.loads(data.decode("utf-8")) if data else {}
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Server returned invalid JSON: {exc}")


def add_text_command(subparsers, name, help_text):
    command = subparsers.add_parser(name, help=help_text)
    command.add_argument("text", nargs="+", help="Text may contain spaces")
    return command


def build_parser():
    parser = argparse.ArgumentParser(prog="xumu-desk", description="Manage Xumu's public desk snapshot")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("status", help="Show the current public desk status")
    add_text_command(commands, "mood", "Set the current public mood")
    add_text_command(commands, "tagline", "Set the public tagline")

    note = commands.add_parser("note", help="Manage public notes")
    note_commands = note.add_subparsers(dest="note_command", required=True)
    note_add = note_commands.add_parser("add", help="Add a note")
    note_add.add_argument("text", nargs="+", help="Note text")
    note_add.add_argument("--pin", action="store_true", help="Pin this note")
    note_rm = note_commands.add_parser("rm", help="Soft-delete a note")
    note_rm.add_argument("id", type=int)

    celestial = commands.add_parser("celestial", help="Manage public celestial reminders")
    celestial_commands = celestial.add_subparsers(dest="celestial_command", required=True)
    upsert = celestial_commands.add_parser("upsert", help="Add or update an event")
    upsert.add_argument("--id", required=True)
    upsert.add_argument("--title", required=True)
    upsert.add_argument("--at", required=True, help="ISO date-time")
    upsert.add_argument("--note", required=True)
    upsert.add_argument("--order", type=int, default=0)
    celestial_rm = celestial_commands.add_parser("rm", help="Deactivate an event")
    celestial_rm.add_argument("id")

    photo = commands.add_parser("photo", help="Manage public photos")
    photo_commands = photo.add_subparsers(dest="photo_command", required=True)
    photo_commands.add_parser("list", help="List public photos")
    photo_add = photo_commands.add_parser("add", help="Upload a public image")
    photo_add.add_argument("file_path", type=pathlib.Path)
    photo_add.add_argument("--caption", default="")
    photo_add.add_argument("--outfit", default="")
    photo_add.add_argument("--key")
    photo_add.add_argument("--feature", action="store_true")
    photo_rm = photo_commands.add_parser("rm", help="Remove a public photo")
    photo_rm.add_argument("id", type=int)
    photo_feature = photo_commands.add_parser("feature", help="Set the featured photo")
    photo_feature.add_argument("id", type=int)

    commands.add_parser("rebuild", help="Rebuild the KV snapshot from D1")
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.command == "status":
        snapshot = request_json("GET", "/api/desk?fresh=1")
        print(json.dumps({
            "name": snapshot.get("name"),
            "handle": snapshot.get("handle"),
            "tagline": snapshot.get("tagline"),
            "mood": snapshot.get("mood"),
            "updatedAt": snapshot.get("updatedAt"),
            "notes": len(snapshot.get("noteItems", [])),
            "celestial": len(snapshot.get("celestial", [])),
        }, ensure_ascii=False, indent=2))
    elif args.command == "mood":
        snapshot = request_json("POST", "/api/mood", {"mood": " ".join(args.text)})
        print(f"Mood updated: {snapshot.get('mood', '')}")
    elif args.command == "tagline":
        current = request_json("GET", "/api/desk?fresh=1")
        snapshot = request_json("POST", "/api/mood", {
            "mood": current.get("mood", ""),
            "tagline": " ".join(args.text),
        })
        print(f"Tagline updated: {snapshot.get('tagline', '')}")
    elif args.command == "note" and args.note_command == "add":
        snapshot = request_json("POST", "/api/notes", {
            "content": " ".join(args.text),
            "pinned": args.pin,
        })
        print(f"Note added: {snapshot.get('noteId')}")
    elif args.command == "note" and args.note_command == "rm":
        request_json("DELETE", f"/api/notes/{args.id}")
        print(f"Note removed: {args.id}")
    elif args.command == "celestial" and args.celestial_command == "upsert":
        request_json("POST", "/api/celestial", {
            "id": args.id,
            "title": args.title,
            "at": args.at,
            "note": args.note,
            "sort_order": args.order,
        })
        print(f"Celestial event upserted: {args.id}")
    elif args.command == "celestial" and args.celestial_command == "rm":
        request_json("DELETE", f"/api/celestial/{urllib.parse.quote(args.id, safe='')}")
        print(f"Celestial event removed: {args.id}")
    elif args.command == "photo" and args.photo_command == "list":
        snapshot = request_json("GET", "/api/desk?fresh=1")
        print(json.dumps(snapshot.get("photos", []), ensure_ascii=False, indent=2))
    elif args.command == "photo" and args.photo_command == "add":
        if not args.file_path.is_file():
            raise RuntimeError(f"Image file not found: {args.file_path}")
        content_type, _ = mimetypes.guess_type(args.file_path.name)
        if content_type not in {"image/png", "image/jpeg", "image/webp", "image/gif"}:
            raise RuntimeError("Image must be PNG, JPEG, WebP, or GIF")
        image = args.file_path.read_bytes()
        if not image or len(image) > 10 * 1024 * 1024:
            raise RuntimeError("Image must be non-empty and 10 MiB or smaller")
        query = {"caption": args.caption, "outfit": args.outfit}
        if args.key:
            query["key"] = args.key
        if args.feature:
            query["featured"] = "1"
        path = "/api/media?" + urllib.parse.urlencode(query)
        result = request_bytes("POST", path, image, content_type)
        print(json.dumps(result.get("photo", result), ensure_ascii=False, indent=2))
    elif args.command == "photo" and args.photo_command == "rm":
        request_json("DELETE", f"/api/media/{args.id}")
        print(f"Photo removed: {args.id}")
    elif args.command == "photo" and args.photo_command == "feature":
        request_json("POST", f"/api/media/{args.id}/feature")
        print(f"Featured photo: {args.id}")
    elif args.command == "rebuild":
        snapshot = request_json("POST", "/api/rebuild")
        print(f"Snapshot rebuilt: {snapshot.get('updatedAt', 'ok')}")
    else:
        raise RuntimeError("Unsupported command")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (RuntimeError, OSError) as exc:
        print(f"xumu-desk: {exc}", file=sys.stderr)
        raise SystemExit(1)
