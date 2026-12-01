"""Direct tests cover contract controls and the scheduled transfer request."""

import sys

import pytest


PRINCIPAL = 4_000_000_000_000
PAYOUT = 1_000_000_000_000


@pytest.fixture
def gate(direct_vm, direct_deploy, direct_alice, direct_bob):
    direct_vm.sender = direct_alice
    return direct_deploy("custody_gate.py", "0x" + direct_bob.hex(), sdk_version="v0.6.0-rc14")


def test_funding_requires_owner_exact_amount_and_no_prior_funding(
    gate, direct_vm, direct_charlie
):
    direct_vm.value = PRINCIPAL
    with direct_vm.prank(direct_charlie), direct_vm.expect_revert("UNAUTHORIZED"):
        gate.fund()
    direct_vm.value = PRINCIPAL - 1
    with direct_vm.expect_revert("INCORRECT_PRINCIPAL"):
        gate.fund()
    assert gate.state()["principal"] == 0

    direct_vm.value = PRINCIPAL
    gate.fund()
    assert gate.state()["principal"] == PRINCIPAL
    with direct_vm.expect_revert("ALREADY_FUNDED"):
        gate.fund()


def test_allocation_requires_funding_authority_cap_and_cash(gate, direct_vm, direct_charlie):
    with direct_vm.expect_revert("UNFUNDED"):
        gate.allocate(PAYOUT)
    direct_vm.value = PRINCIPAL
    gate.fund()
    direct_vm.value = 0

    with direct_vm.prank(direct_charlie), direct_vm.expect_revert("UNAUTHORIZED"):
        gate.allocate(PAYOUT)
    for amount in (0, PAYOUT + 1):
        with direct_vm.expect_revert("OUTSIDE_ALLOCATION_CAP"):
            gate.allocate(amount)
    with direct_vm.expect_revert("INSUFFICIENT_BALANCE"):
        gate.allocate(PAYOUT)
    assert gate.state()["committed"] == 0


def test_only_fixed_recipient_is_scheduled_and_request_cannot_repeat(
    gate, direct_vm, direct_bob, monkeypatch
):
    direct_vm.value = PRINCIPAL
    gate.fund()
    direct_vm.value = 0
    direct_vm.deal(direct_vm._contract_address, PRINCIPAL)
    emitted = []

    def record_transfer(proxy, value):
        emitted.append((proxy.address.as_bytes, value))

    module = sys.modules[gate.__class__.__module__]
    proxy_type = type(module.NativeRecipient(gate.state()["recipient"]))
    monkeypatch.setattr(proxy_type, "emit_transfer", record_transfer)

    gate.allocate(PAYOUT)
    assert emitted == [(bytes(direct_bob), PAYOUT)]
    assert gate.state()["committed"] == PAYOUT
    assert gate.state()["native_balance"] == PRINCIPAL
    with direct_vm.expect_revert("ALREADY_COMMITTED"):
        gate.allocate(1)
    assert len(emitted) == 1


def test_owner_is_not_a_valid_recipient(direct_vm, direct_deploy, direct_alice):
    direct_vm.sender = direct_alice
    with pytest.raises(Exception, match="INVALID_RECIPIENT"):
        direct_deploy("custody_gate.py", "0x" + direct_alice.hex(), sdk_version="v0.6.0-rc14")
