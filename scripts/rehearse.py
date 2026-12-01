"""Read-only Hosted Studionet rehearsal. It never builds or sends a signed transaction."""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import sys
import urllib.request

from genlayer_py.abi import calldata
from genlayer_py.abi.transactions import serialize
from genlayer_py.contracts.utils import make_calldata_object


REPOSITORY = "alaminvyn/sluvara-genlayer"
SIGNER = "0xf6dBF59cCaA56D044c3e7Bb72a136B96C277d52B"
RECIPIENT = "0xD62c747bC929025ea2b337Da8dfFf8c95d84A265"
STUDIO = "https://studio.genlayer.com/api"
EXPECTED = {"apr20": "LOCKED", "may14": "LIMITED", "may27": "RESTORED", "may27-review": "REVIEW"}


def request(url, body=None):
    headers = {"User-Agent": "Sluvara-read-only-verification"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers), timeout=75) as reply:
        return reply.read()


def simulate(code, args, method):
    ctor = calldata.encode(make_calldata_object(method=None, args=args, kwargs=None))
    params = {"type": "deploy", "from": SIGNER, "to": "0x" + "00" * 20,
              "data": serialize([code, ctor, b"\x00"])}
    return json.loads(request(STUDIO, json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": [params]}).encode()))


def main(revision, destination):
    root = f"https://raw.githubusercontent.com/{REPOSITORY}/{revision}"
    source = request(root + "/contracts/sluvara.py")
    if source != Path("contracts/sluvara.py").read_bytes():
        raise RuntimeError("Local code differs from public source")
    catalog = json.loads(request(root + "/public/historical/index.json"))
    cases = {}
    for entry in catalog["packets"]:
        file = request(root + "/public" + entry["path"])
        if sha256(file).hexdigest() != entry["sha256"]:
            raise RuntimeError("Evidence hash mismatch")
        cases[entry["id"]] = entry["sha256"]

    def args(entries):
        return [catalog["incident"], catalog["scope"], REPOSITORY, revision,
                [f"{key}={cases[key]}" for key in entries], 10_000_000_000_000, SIGNER, [RECIPIENT]]

    deployment = simulate(source, args(cases), "gen_call")
    if deployment.get("result") != "00":
        raise RuntimeError(f"Unsigned constructor failed: {deployment}")
    marker = b"        self.expires_at = u256(0)\n"
    assert source.count(marker) == 1
    # This added constructor probe runs only inside the read-only simulation.
    # Both evidence reads and model judgments use the unchanged production functions.
    probe = marker + b"""        key, _, hash_value = catalog[0].partition("=")
        def compare_rehearsal():
            packet = _packet(repository, revision, key, hash_value, incident, scope)
            first = _assess(packet, hash_value)
            independent_packet = _packet(repository, revision, key, hash_value, incident, scope)
            second = _assess(independent_packet, hash_value)
            return {"outcomes": [first["outcome"], second["outcome"]],
                    "equivalent": _equivalent(independent_packet, first, second)}
        def check_rehearsal(leader):
            return isinstance(leader, gl.vm.Return) and leader.calldata == compare_rehearsal()
        result = gl.vm.run_nondet(compare_rehearsal, check_rehearsal)
        print("SLUVARA_REHEARSAL", _json_dump(result))
"""
    probe_source = source.replace(marker, probe)

    def read(key):
        result = simulate(probe_source, args([key]), "sim_call")
        payload = result.get("result", {})
        receipt = payload.get("receipt", payload) if isinstance(payload, dict) else {}
        receipt = receipt or result.get("error", {}).get("data", {}).get("receipt", {})
        vm = receipt.get("genvm_result", {})
        stdout = vm.get("stdout", "") if isinstance(vm, dict) else ""
        line = next((line for line in stdout.splitlines() if line.startswith("SLUVARA_REHEARSAL ")), "")
        verdict = json.loads(line.removeprefix("SLUVARA_REHEARSAL ")) if line else None
        print(key, verdict or vm.get("stderr", "").splitlines()[-4:], flush=True)
        return key, {"comparison": verdict, "raw": result}

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcome = dict(pool.map(read, EXPECTED))
    result = {"revision": revision, "sha256": sha256(source).hexdigest(), "constructor": deployment,
              "simulationOnly": True, "cases": outcome}
    Path(destination).write_text(json.dumps(result, indent=2) + "\n")
    for key, expected in EXPECTED.items():
        comparison = outcome[key]["comparison"]
        if comparison != {"outcomes": [expected, expected], "equivalent": True}:
            raise SystemExit(f"Unsigned rehearsal did not pass: {key}")


if __name__ == "__main__":
    main(*sys.argv[1:])
