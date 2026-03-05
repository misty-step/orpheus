import { type GateInput } from "./contracts";

type GatePredicate = {
  pass: boolean;
  failure: string;
};

export function evaluateEligibility(gates: GateInput): string[] {
  const predicates: GatePredicate[] = [
    {
      pass: gates.handoffReady,
      failure: "Ariadne handoff_ready not present for current head SHA."
    },
    {
      pass: gates.deterministicChecksGreen,
      failure: "Required deterministic checks are not green."
    },
    {
      pass: gates.reviewConversationsResolved,
      failure: "Review conversations are not fully resolved."
    },
    {
      pass: gates.noBlockingFindings,
      failure: "Blocking findings remain unresolved."
    },
    {
      pass: gates.intentContractLinked,
      failure: "PR is missing issue/spec intent linkage."
    }
  ];

  return predicates.filter((predicate) => !predicate.pass).map((predicate) => predicate.failure);
}
