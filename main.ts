// Reverse the lines of a UTF-8 text file.
//
// Usage: node main.ts <file>
//
// Lines are separated by "\n". A "\r" is ordinary line content and is
// preserved, so CRLF input keeps its "\r" bytes (now at the end of
// each reversed line, just before the "\n" we emit). The reversed
// lines are written to stdout, each terminated by "\n". Empty input
// produces empty output; a final "\n" terminates the last line rather
// than adding an extra empty one after it.
//
// The file is handled as raw bytes (never decoded), so every byte of
// every line is preserved exactly, whatever the encoding. Input is at
// most 64 MiB / 1,000,000 lines, so it is read in one go and the
// output is assembled in a single pre-sized buffer: no recursion, no
// per-line string churn, and exactly one write to stdout.

import { readFileSync } from "node:fs";

const NEWLINE = 10; // "\n"

const input = readFileSync(process.argv[2]);

if (input.length > 0) {
  // Line content lives in input[0..contentEnd): when the file ends
  // with "\n", that byte closes the last line and is not content.
  // ("\n" -> contentEnd 0, still one empty line; "a\n" -> just "a";
  // "a" without a final newline -> contentEnd 1, also just "a".)
  const contentEnd =
    input[input.length - 1] === NEWLINE ? input.length - 1 : input.length;

  // Start offset of every line, in file order. Buffer.indexOf scans
  // natively, so locating up to a million line breaks stays fast.
  // Only separators before contentEnd split lines; the closing "\n"
  // at contentEnd (if present) does not start another line.
  const lineStarts = [0];
  let scanFrom = 0;
  let separatorAt;
  while (
    (separatorAt = input.indexOf(NEWLINE, scanFrom)) !== -1 &&
    separatorAt < contentEnd
  ) {
    lineStarts.push(separatorAt + 1);
    scanFrom = separatorAt + 1;
  }

  // Output = every line's bytes plus one "\n" per line. The line
  // bytes total contentEnd - (lineStarts.length - 1) once the
  // interior separators are removed, so adding one terminator per
  // line makes the output exactly contentEnd + 1 bytes: allocate it
  // once, at its final size, and fill it back to front by line.
  const output = Buffer.allocUnsafe(contentEnd + 1);
  let writePos = 0;
  for (let line = lineStarts.length - 1; line >= 0; line--) {
    const lineStart = lineStarts[line];
    // A line ends just before the separator that precedes the next
    // line's start; the last line ends at contentEnd.
    const lineEnd =
      line + 1 < lineStarts.length ? lineStarts[line + 1] - 1 : contentEnd;
    input.copy(output, writePos, lineStart, lineEnd);
    writePos += lineEnd - lineStart;
    output[writePos++] = NEWLINE;
  }

  process.stdout.write(output);
}
