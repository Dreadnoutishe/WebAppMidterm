"""Pure business rules: no HTTP or database dependency; independently testable."""
class RuleViolation(ValueError):
    pass

def require_planned(status):
    if status != "planned":
        raise RuleViolation("Only planned missions can be edited or deleted.")

def transition(status, action, energy, credits, cost, reward):
    if action == "launch":
        if status != "planned":
            raise RuleViolation("Only planned missions can be launched.")
        if energy < cost:
            raise RuleViolation("Insufficient energy. Recharge the colony first.")
        return "active", energy - cost, credits
    if action == "complete":
        if status != "active":
            raise RuleViolation("Only active missions can be completed; rewards are paid once.")
        return "completed", energy, credits + reward
    if action == "cancel":
        if status != "planned":
            raise RuleViolation("Only planned missions can be cancelled.")
        return "cancelled", energy, credits
    raise RuleViolation("Unknown mission action.")

def recharge(energy, amount):
    if not isinstance(amount, int) or isinstance(amount, bool) or amount < 1:
        raise RuleViolation("Recharge amount must be a positive integer.")
    if energy + amount > 1000:
        raise RuleViolation("Recharge would exceed the colony capacity of 1000 energy.")
    return energy + amount
