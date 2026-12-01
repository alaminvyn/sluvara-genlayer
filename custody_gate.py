# v0.4.0
# { "Depends": "py-genlayer:kzybg95x1gn21dw72m7hyg0maaap04n4nx55j9yt6fkdqxtz6bz0" }

import genlayer as gl
from genlayer.types import Address, u256


PRINCIPAL = u256(4_000_000_000_000)
ALLOCATION_CAP = u256(1_000_000_000_000)
ZERO_ADDRESS = Address("0x0000000000000000000000000000000000000000")


@gl.evm.contract_interface
class NativeRecipient:
    class View:
        pass

    class Write:
        pass


class CustodyGate(gl.contract.Contract):
    owner: Address
    recipient: Address
    principal: u256
    committed: u256

    def __init__(self, recipient_address: str):
        owner = gl.message.sender_address
        recipient = Address(recipient_address)
        if recipient in (ZERO_ADDRESS, owner, gl.message.contract_address):
            raise gl.vm.UserError("INVALID_RECIPIENT")
        self.owner = owner
        self.recipient = recipient
        self.principal = u256(0)
        self.committed = u256(0)

    @gl.public.write.payable
    def fund(self) -> None:
        if gl.message.sender_address != self.owner:
            raise gl.vm.UserError("UNAUTHORIZED")
        if self.principal:
            raise gl.vm.UserError("ALREADY_FUNDED")
        if gl.message.value != PRINCIPAL:
            raise gl.vm.UserError("INCORRECT_PRINCIPAL")
        self.principal = PRINCIPAL

    @gl.public.write
    def allocate(self, amount: u256) -> None:
        if gl.message.sender_address != self.owner:
            raise gl.vm.UserError("UNAUTHORIZED")
        if self.principal != PRINCIPAL:
            raise gl.vm.UserError("UNFUNDED")
        if self.committed:
            raise gl.vm.UserError("ALREADY_COMMITTED")
        if not 0 < amount <= ALLOCATION_CAP:
            raise gl.vm.UserError("OUTSIDE_ALLOCATION_CAP")
        if self.balance < amount:
            raise gl.vm.UserError("INSUFFICIENT_BALANCE")
        self.committed = amount
        NativeRecipient(self.recipient).emit_transfer(value=amount)

    @gl.public.view
    def state(self) -> dict:
        return {
            "owner": self.owner,
            "recipient": self.recipient,
            "principal": self.principal,
            "cap": ALLOCATION_CAP,
            "committed": self.committed,
            "native_balance": self.balance,
        }
