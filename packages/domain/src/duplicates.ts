import { assertTransaction } from "./transactions";
import type { DuplicateCandidate, Transaction } from "./types";

function normalizedText(transaction: Transaction): string {
  return (transaction.normalizedDescription ?? transaction.originalDescription)
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function dayDifference(left: string, right: string): number {
  return Math.floor(Math.abs(Date.parse(left) - Date.parse(right)) / 86_400_000);
}

/**
 * Return warnings, never automatic deletions. Candidates must share owner,
 * account, currency, direction, kind, and amount; the score records why.
 */
export function findDuplicateTransactionCandidates(
  transactions: readonly Transaction[],
  options: { readonly maximumDayDifference: number; readonly minimumScore?: number },
): readonly DuplicateCandidate[] {
  if (!Number.isInteger(options.maximumDayDifference) || options.maximumDayDifference < 0) {
    throw new RangeError("maximumDayDifference must be a non-negative integer");
  }
  const minimumScore = options.minimumScore ?? 60;
  if (!Number.isInteger(minimumScore) || minimumScore < 0) {
    throw new RangeError("minimumScore must be a non-negative integer");
  }
  const candidates: DuplicateCandidate[] = [];
  for (let leftIndex = 0; leftIndex < transactions.length; leftIndex += 1) {
    const left = transactions[leftIndex];
    if (left === undefined) continue;
    assertTransaction(left);
    if (left.deletedAt !== null) continue;
    for (let rightIndex = leftIndex + 1; rightIndex < transactions.length; rightIndex += 1) {
      const right = transactions[rightIndex];
      if (right === undefined) continue;
      assertTransaction(right);
      if (
        right.deletedAt !== null ||
        left.userId !== right.userId ||
        left.accountId !== right.accountId ||
        left.amount.currency !== right.amount.currency ||
        left.amount.minorUnits !== right.amount.minorUnits ||
        left.direction !== right.direction ||
        left.kind !== right.kind
      ) {
        continue;
      }
      const reasons: DuplicateCandidate["reasons"][number][] = ["amount"];
      let score = 40;
      if (
        left.sourceTransactionId !== null &&
        left.sourceTransactionId === right.sourceTransactionId
      ) {
        reasons.push("source_id");
        score += 100;
      }
      if (dayDifference(left.occurredAt, right.occurredAt) <= options.maximumDayDifference) {
        reasons.push("date");
        score += 20;
      }
      if (normalizedText(left) !== "" && normalizedText(left) === normalizedText(right)) {
        reasons.push("description");
        score += 20;
      }
      if (left.merchantId !== null && left.merchantId === right.merchantId) {
        reasons.push("merchant");
        score += 20;
      }
      if (score >= minimumScore) {
        const [firstTransactionId, secondTransactionId] = [left.id, right.id].sort();
        if (firstTransactionId !== undefined && secondTransactionId !== undefined) {
          candidates.push({
            firstTransactionId,
            secondTransactionId,
            score,
            reasons: Object.freeze(reasons),
          });
        }
      }
    }
  }
  return Object.freeze(
    candidates.sort(
      (left, right) =>
        right.score - left.score ||
        left.firstTransactionId.localeCompare(right.firstTransactionId) ||
        left.secondTransactionId.localeCompare(right.secondTransactionId),
    ),
  );
}
