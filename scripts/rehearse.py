"""Read-only Hosted Studionet rehearsal. It never builds or sends a signed transaction."""

from argparse import ArgumentParser
from base64 import b64decode
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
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


def main(revision, destination, local_source):
    root = f"https://raw.githubusercontent.com/{REPOSITORY}/{revision}"
    source = Path("contracts/sluvara.py").read_bytes()
    if not local_source and source != request(root + "/contracts/sluvara.py"):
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
            first, first_support = _assess(packet, hash_value)
            independent_packet = _packet(repository, revision, key, hash_value, incident, scope)
            second, second_support = _assess(independent_packet, hash_value)
            return {"outcomes": [first["outcome"], second["outcome"]],
                    "equivalent": _equivalent(first, second, second_support)
                                  and _equivalent(second, first, first_support),
                    "findings": [first["findings"], second["findings"]]}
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
        encoded = receipt.get("eq_outputs", {}).get("0")
        output = b64decode(encoded) if encoded else b""
        decoded = calldata.decode(output[1:]) if output.startswith(b"\x00") else None
        passed = (receipt.get("execution_result") == "SUCCESS" and bool(verdict) and decoded == verdict
                  and verdict["equivalent"] is True and verdict["outcomes"] == [EXPECTED[key], EXPECTED[key]])
        model = receipt.get("node_config", {}).get("primary_model", {}).get("model")
        print(key, model, verdict or vm.get("stderr", "").splitlines()[-4:], "PASS" if passed else "FAIL", flush=True)
        return key, {"comparison": verdict, "model": model, "passed": passed, "raw": result}

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcome = dict(pool.map(read, EXPECTED))
    passed = all(run["passed"] for run in outcome.values())
    result = {"historicalRevision": revision, "sha256": sha256(source).hexdigest(), "localSource": local_source, "rpc": STUDIO,
              "constructor": deployment, "simulationOnly": True, "allPassed": passed, "cases": outcome}
    output = Path(destination)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + "\n")
    if not passed:
        raise SystemExit("Unsigned rehearsal did not pass every case")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("revision", help="Public revision containing the pinned evidence")
    parser.add_argument("destination")
    parser.add_argument("--local-source", action="store_true", help="Rehearse an unpublished candidate")
    options = parser.parse_args()
    main(options.revision, options.destination, options.local_source)
