import { parseLineColumn } from '../../file-links/file-link-location'
import type { ParsedTerminalFileLink } from './terminal-links'

// zsh prints an error of a built-in command as `script:command:line: message` (`run.sh:cd:10: no such file ...`).
// Why a fixed list: `a.yml:port:80: x` is a grep match, not a line of `a.yml`. These commands commonly fail in
// scripts and startup files; errors of other built-ins are not read.
// Never add `source` or `.`: when a script's own `source a.sh` fails, zsh prints `a.sh:source:10:` with that script's line.
const BUILTIN =
  '(?:autoload|bindkey|cd|export|kill|local|read|readonly|setopt|shift|typeset|unsetopt|zmodload|zstyle)'

const BUILTIN_LINE_SUFFIX_REGEX = new RegExp(`:${BUILTIN}:(\\d+): `, 'y')
const BARE_BUILTIN_ERROR_REGEX = new RegExp(`^([^:]+):${BUILTIN}:\\d+$`)

/** The script at the start of the word `run.sh:cd:10`, if zsh's message follows it. */
export function readBareZshErrorFile(
  word: string,
  lineText: string,
  startIndex: number,
  endIndex: number
): string | undefined {
  // Why: zsh prints the script first, so a word before it is part of its name (`Copy of run.sh`), not of `run.sh`.
  // The limit keeps long lines of symbols fast.
  return startIndex < 256 &&
    lineText.startsWith(': ', endIndex) &&
    !/[\p{L}\p{N}]/u.test(lineText.slice(0, startIndex))
    ? BARE_BUILTIN_ERROR_REGEX.exec(word)?.[1]
    : undefined
}

/** Reads the line zsh prints after the name of a failed built-in command. */
export function withZshBuiltinLine(
  link: ParsedTerminalFileLink,
  lineText: string
): ParsedTerminalFileLink {
  if (link.line !== null) {
    return link
  }
  BUILTIN_LINE_SUFFIX_REGEX.lastIndex = link.endIndex
  const match = BUILTIN_LINE_SUFFIX_REGEX.exec(lineText)
  return match ? { ...link, ...parseLineColumn(match[1], undefined) } : link
}
