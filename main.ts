// Reverse the lines of a UTF-8 text file.
//
// Usage: node main.ts <file>
//
// Lines are separated by "\n". A "\r" is ordinary line content and is
// preserved. The reversed lines are written to stdout, each terminated
// by "\n". Empty input produces empty output.
//
// The file is handled as raw bytes (never decoded), so every byte of
// every line is preserved exactly. Input is at most 64 MiB / 1,000,000
// lines, so it is read in one go and the output is assembled in a
// single pre-sized buffer: no recursion, no per-line string churn.

import { readFileSync } from "node:fs";

const buf = readFileSync(process.argv[2]);

if (buf.length > 0) {
  // A trailing "\n" terminates the last line instead of starting an
  // extra empty one, so the line content lives in buf[0..limit).
  // ("\n" -> limit 0, still one empty line; "a\n" -> just "a".)
  const limit = buf[buf.length - 1] === 10 ? buf.length - 1 : buf.length;

  // Start offset of every line. indexOf scans natively, so finding up
  // to a million line breaks stays fast.
  const starts = [0];
  let pos = 0;
  let idx;
  while ((idx = buf.indexOf(10, pos)) !== -1 && idx < limit) {
    starts.push(idx + 1);
    pos = idx + 1;
  }

  // Output = every line's bytes plus one "\n" per line. The line bytes
  // total limit - (starts.length - 1) (the interior separators), so
  // the output is exactly limit + 1 bytes.
  const out = Buffer.allocUnsafe(limit + 1);
  let outPos = 0;
  for (let i = starts.length - 1; i >= 0; i--) {
    const start = starts[i];
    const end = i + 1 < starts.length ? starts[i + 1] - 1 : limit;
    buf.copy(out, outPos, start, end);
    outPos += end - start;
    out[outPos++] = 10;
  }

  process.stdout.write(out);
}
