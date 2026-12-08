/**
 * A line-based diff algorithm.
 *
 * This is a simplified Myers diff: it finds the shortest edit script (SES) that
 * transforms one sequence of lines into another, then formats the result as a
 * unified diff. The implementation is O((N+M)D) time and O(N+M) space, where
 * N and M are the line counts and D is the edit distance.
 *
 * For very large files this may be slow; a production implementation would use
 * a patience diff or histogram diff. This is good enough for typical text files
 * under ~10k lines.
 */

export interface DiffLine {
  kind: 'context' | 'add' | 'del';
  text: string;
  /** 1-indexed line number in the old file (for context and del lines). */
  oldLine?: number;
  /** 1-indexed line number in the new file (for context and add lines). */
  newLine?: number;
}

export interface DiffResult {
  lines: DiffLine[];
  /** Number of lines added. */
  additions: number;
  /** Number of lines deleted. */
  deletions: number;
}

/**
 * Compute the longest common subsequence (LCS) of two arrays.
 *
 * Returns an array of [oldIndex, newIndex] pairs indicating matching elements.
 */
function lcs<T>(oldLines: readonly T[], newLines: readonly T[]): Array<[number, number]> {
  const n = oldLines.length;
  const m = newLines.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i]![j] = dp[i - 1]![j - 1]! + 1;
      } else {
        dp[i]![j] = Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
      }
    }
  }

  const result: Array<[number, number]> = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (oldLines[i - 1] === newLines[j - 1]) {
      result.unshift([i - 1, j - 1]);
      i -= 1;
      j -= 1;
    } else if (dp[i - 1]![j]! >= dp[i]![j - 1]!) {
      i -= 1;
    } else {
      j -= 1;
    }
  }
  return result;
}

/**
 * Compute a line-based diff between two texts.
 *
 * Splits both texts into lines (preserving trailing newlines), computes the LCS,
 * and emits context/add/del lines with line numbers.
 */
export function diffText(oldText: string, newText: string): DiffResult {
  const oldLines = oldText.split(/\r\n|\r|\n/);
  const newLines = newText.split(/\r\n|\r|\n/);

  // Remove a trailing empty line caused by a final newline (both texts should
  // end the same way for a fair comparison).
  if (oldLines.length > 0 && oldLines[oldLines.length - 1] === '') oldLines.pop();
  if (newLines.length > 0 && newLines[newLines.length - 1] === '') newLines.pop();

  const matches = lcs(oldLines, newLines);
  const lines: DiffLine[] = [];
  let additions = 0;
  let deletions = 0;

  let oldIdx = 0;
  let newIdx = 0;
  for (const [matchOld, matchNew] of matches) {
    while (oldIdx < matchOld) {
      lines.push({ kind: 'del', text: oldLines[oldIdx]!, oldLine: oldIdx + 1 });
      deletions += 1;
      oldIdx += 1;
    }
    while (newIdx < matchNew) {
      lines.push({ kind: 'add', text: newLines[newIdx]!, newLine: newIdx + 1 });
      additions += 1;
      newIdx += 1;
    }
    lines.push({ kind: 'context', text: oldLines[matchOld]!, oldLine: matchOld + 1, newLine: matchNew + 1 });
    oldIdx = matchOld + 1;
    newIdx = matchNew + 1;
  }
  while (oldIdx < oldLines.length) {
    lines.push({ kind: 'del', text: oldLines[oldIdx]!, oldLine: oldIdx + 1 });
    deletions += 1;
    oldIdx += 1;
  }
  while (newIdx < newLines.length) {
    lines.push({ kind: 'add', text: newLines[newIdx]!, newLine: newIdx + 1 });
    additions += 1;
    newIdx += 1;
  }

  return { lines, additions, deletions };
}

/**
 * Format a diff result as a unified diff string.
 *
 * Includes a header with file names and hunk markers. Context lines are shown
 * with a leading space, additions with `+`, deletions with `-`.
 */
export function formatUnified(diff: DiffResult, oldName = 'a', newName = 'b'): string {
  const out: string[] = [];
  out.push(`--- ${oldName}`);
  out.push(`+++ ${newName}`);

  if (diff.lines.length === 0) {
    out.push('@@ -0,0 +0,0 @@');
    return out.join('\n') + '\n';
  }

  // Group lines into hunks: a hunk starts when there's a gap of more than 3
  // context lines between changes.
  const hunks: DiffLine[][] = [];
  let current: DiffLine[] = [];
  let contextSinceChange = 0;

  for (const line of diff.lines) {
    if (line.kind === 'context') {
      current.push(line);
      contextSinceChange += 1;
      if (contextSinceChange > 6 && current.length > 0) {
        // Flush the current hunk and start a new one.
        hunks.push(current);
        current = [];
        contextSinceChange = 0;
      }
    } else {
      if (contextSinceChange > 3 && current.length > 0) {
        // There was a gap; flush the old hunk.
        hunks.push(current);
        current = [];
      }
      current.push(line);
      contextSinceChange = 0;
    }
  }
  if (current.length > 0) hunks.push(current);

  for (const hunk of hunks) {
    const firstOld = hunk.find((l) => l.oldLine !== undefined)?.oldLine ?? 1;
    const firstNew = hunk.find((l) => l.newLine !== undefined)?.newLine ?? 1;
    const oldCount = hunk.filter((l) => l.kind === 'context' || l.kind === 'del').length;
    const newCount = hunk.filter((l) => l.kind === 'context' || l.kind === 'add').length;
    out.push(`@@ -${firstOld},${oldCount} +${firstNew},${newCount} @@`);
    for (const line of hunk) {
      const prefix = line.kind === 'context' ? ' ' : line.kind === 'add' ? '+' : '-';
      out.push(`${prefix}${line.text}`);
    }
  }

  return out.join('\n') + '\n';
}
