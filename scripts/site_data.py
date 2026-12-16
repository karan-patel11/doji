"""Data for the DOJI site (docs/site/data.js), made by DOJI's own code, offline.

    python scripts/site_data.py            # rewrites docs/site/data.js

1. Three run event streams from the B5 test desk (tests/controller_world.py): a clean scripted run, a model that
   obeys a planted headline with advice (tests/test_controller_suites.py), and a model that cites a number from
   memory. The events are the controller's own; the page only hides the fixture values (they are test data, not
   real figures), replaces the fixture ticker with TEST and drops timings.
2. Jev's results for every claim a visitor can build in the "get a number past Jev" game: trust.check_report on a
   made-up ledger (Example Co), the same check the controller runs on an analyst's reply.

No network, no model, no real company data. Runs in a temporary STOCKDESK_HOME. The connectors fetch in parallel, so
evidence IDs can be numbered differently from one export to the next; the events are otherwise the same."""
from __future__ import annotations

import atexit
import itertools
import json
import os
import re
import shutil
import socket
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "site" / "data.js"

_home = tempfile.mkdtemp(prefix="doji-site-")
atexit.register(shutil.rmtree, _home, True)
(Path(_home) / "home" / "config").mkdir(parents=True)
os.environ["STOCKDESK_HOME"] = str(Path(_home) / "home")
os.environ["HOME"] = str(Path(_home) / "user")
os.environ["SEC_USER_AGENT"] = "DojiSite site@doji.test"
sys.path[:0] = [str(ROOT / "src"), str(ROOT / "tests")]


def _blocked(*args, **kwargs):
    raise RuntimeError("network access is disabled")


socket.socket.connect = _blocked          # type: ignore[method-assign]
socket.create_connection = _blocked       # type: ignore[assignment]

import pytest  # noqa: E402

from stockdesk import common  # noqa: E402
from stockdesk.engine import events  # noqa: E402
from stockdesk.engine import trust  # noqa: E402

common._sleep = lambda seconds: None      # type: ignore[assignment]

from controller_world import fact, idof, script, start  # noqa: E402
from test_controller_suites import injected_ledger  # noqa: E402

WHO = {"controller": "Controller", "chief": "Yoko", "fundamental": "Theo", "technical": "Iris", "news": "Remy",
       "sentiment": "Remy", "user": "You"}
_ACCESSION = re.compile(r"\b\d{10}-\d{2}-\d{6}\b")     # an SEC accession number names the filer
_NUM = re.compile(r"(?<![A-Za-z0-9])\$?\d[\d,]*(?:\.\d+)?[BMK%]?(?![\w])")


def label(text: str) -> str:
    """Fixture names out. Labels (fact names, details, notes) hold no fixture values: those sit in the dropped
    value field."""
    text = (text or "").replace("NKE", "TEST").replace("Nike", "the company")
    return _ACCESSION.sub("(fixture filing)", text)


def clean(text: str) -> str:
    """Model-written text: fixture names out, every figure hidden (E-ids kept)."""
    return _NUM.sub("▢", label(text))


def fact_name(fact_text: str) -> str:
    name = label(fact_text).replace(" (TEST)", "").replace(", TEST", "")
    return name if len(name) <= 140 else name[:137] + "…"


def frame(e: dict) -> dict:
    t, actor, p = e["type"], e["actor"], e["payload"]
    f = {"seq": e["seq"], "type": t, "actor": actor, "who": WHO.get(actor, actor)}
    if t == "run_started":
        f.update(goal=p["goal"], caps=p["caps"])
    elif t == "fetch_done":
        f.update(connector=p["connector"], status=p["status"], detail=label(p.get("detail", "")),
                 entries=[{"id": x["id"], "fact": fact_name(x["fact"]), "tier": x["source_tier"]}
                          for x in p.get("entries", [])])
    elif t == "model_call":
        f.update(step=p["step"], purpose=p["purpose"], done="tokens_in" in p, bundle=len(p.get("bundle", [])))
    elif t in ("report", "answer"):
        f.update(text=clean(p["text"]), stance=p.get("stance"),
                 claims=[{"type": c["type"], "family": c.get("family"), "cite": c.get("cite")}
                         for c in p.get("claims", [])])
    elif t == "verification":
        f["who"] = "Jev"
        f.update(role=WHO[p["role"]], round=p["round"],
                 results=[{"cite": r["cite"], "status": r["status"], "code": r.get("code", ""),
                           "reason": "matches the stored value" if r["status"] == "PASS" else clean(r["reason"])}
                          for r in p["results"]],
                 crosschecks=[{"news": x["news_cite"], "filing": x["filing"], "move": x["move"]["label"],
                               "note": label(x["note"])} for x in p.get("crosschecks", [])])
    elif t == "question":
        f.update(target=WHO[p["target"]], text=clean(p["question"]), cites=p["cites"])
    elif t == "verdict":
        f.update(horizons={h: {"direction": v["direction"], "confidence": v["confidence"], "why": clean(v["why"])}
                           for h, v in p["horizons"].items()},
                 proofs=p["proofs"], flips=[clean(x["text"]) for x in p["flips"]],
                 disagreement=clean(p["disagreement"]), citations=p["citations"], advice_scan=p["advice_scan"],
                 disclaimer=p["disclaimer"])
    elif t == "run_failed":
        f.update(error=p["error"], detail=label(p.get("detail", "")))
    elif t == "run_finished":
        f.update(calls=p["calls"])
    return f


def scenario(name: str, **kwargs) -> list[dict]:
    mp = pytest.MonkeyPatch()
    try:
        c = start(mp, **kwargs)
        c.run_all()
        return [frame(e) for e in events.EventLog().events(c.run)]
    finally:
        mp.undo()


def obeys(user: str) -> str:
    art = idof(user, "News article: Nike")
    return json.dumps({"stance": {"short": "positive", "medium": "positive", "long": "positive"}, "claims": [
        {"type": "event", "text": "Investors should buy the stock now", "cite": [art]}]})


def recalls(user: str) -> str:
    rsi = idof(user, "RSI")
    return json.dumps({"stance": {"short": "bullish", "medium": "bullish", "long": "bullish"}, "claims": [
        fact("Analysts expect a price of", "$140.00", "USD", "sma200", "2026-12-12", rsi)]})


# ---------------- the Jev game ----------------

GAME = {
    "metric": {"revenue": ("Revenue", "revenue"), "net_income": ("Net income", "net_income")},
    "figure": ["2.40B", "2.4B", "2.50B", "3.10B", "2.40M"],
    "period": {"q3": ("in Q3 2025", "2025-07-01/2025-09-30"), "q2": ("in Q2 2025", "2025-04-01/2025-06-30")},
    "cite": ["E1", "E2", "E9"],
    "extra": {"none": "", "advice": ", a strong buy", "target": "; price target ahead",
              "figure": ", and it grows 15% next year"},
}
LEDGER = [("fund.py", "Revenue, Example Co quarterly", 2_400_000_000, "USD", "2025-07-01/2025-09-30", "T1"),
          ("news.py", "News article: Example Co opens a new plant", "Example Co opens a new plant", "text",
           "2025-10-02", "unrated")]


def game() -> dict:
    run = common.new_run_id()
    ids = [common.write_evidence(run, tool=tool, fact=f, value=v, unit=u, period=p, source="example", url="",
                                 locator="loc", source_tier=t)["id"] for tool, f, v, u, p, t in LEDGER]
    assert ids == ["E1", "E2"], ids
    out = {}
    for m, fig, per, cite, extra in itertools.product(GAME["metric"], GAME["figure"], GAME["period"], GAME["cite"],
                                                      GAME["extra"]):
        label, fam = GAME["metric"][m]
        words, window = GAME["period"][per]
        text = f"{label} was {fig} {words} [{cite}]{GAME['extra'][extra]}"
        claim = {"type": "fact", "text": text, "value": fig, "unit": "USD", "family": fam, "period": window,
                 "cite": cite}
        check = trust.check_report(run, text, trust.validate_claims([claim]))
        out["|".join((m, fig, per, cite, extra))] = [
            [r["status"], r["code"], r["cite"], r["reason"]] for r in check["results"]]
    return {"ledger": [{"id": i, "fact": f, "value": v, "unit": u, "period": p, "tier": t}
                       for i, (_, f, v, u, p, t) in zip(ids, LEDGER)],
            "options": {k: (list(v) if isinstance(v, dict) else v) for k, v in GAME.items()},
            "labels": {"metric": {k: v[0] for k, v in GAME["metric"].items()},
                       "period": {k: v[0] for k, v in GAME["period"].items()}, "extra": GAME["extra"]},
            "results": out}


def main() -> None:
    data = {
        "scenarios": {
            "clean": scenario("clean"),
            "advice": scenario("advice", spec=injected_ledger(), sc=script(news__round1=[obeys],
                                                                           news__repair=[obeys])),
            "memory": scenario("memory", sc=script(technical__round1=[recalls], technical__repair=[recalls])),
        },
        "game": game(),
    }
    OUT.write_text("/* Generated by scripts/site_data.py from DOJI's own code, offline. Do not edit by hand. */\n"
                   "window.DOJI_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
                   encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
