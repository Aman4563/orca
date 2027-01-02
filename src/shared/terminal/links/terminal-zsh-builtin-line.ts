import { parseLineColumn } from '../../file-links/file-link-location'
import type { ParsedTerminalFileLink } from './terminal-links'

// zsh prints an error of a built-in command as `script:command:line: message` (`run.sh:cd:10: no such file ...`).
// Why a fixed list: `a.yml:port:80: x` is a grep match, not a line of `a.yml`. These are the built-ins of
// zsh 5.9 (`print -l ${(k)builtins}`) except:
// - `:`, `true` and `false`, which print no errors;
// - `source` and `.`: when a script's own `source a.sh` fails, zsh prints `a.sh:source:10:` with that script's line.
const BUILTIN =
  '(?:' +
  'alias|autoload|bg|bindkey|break|builtin|bye|cd|chdir|command|compadd|comparguments|compcall|' +
  'compctl|compdescribe|compfiles|compgroups|compquote|compset|comptags|comptry|compvalues|' +
  'continue|declare|dirs|disable|disown|echo|echotc|echoti|emulate|enable|eval|exec|exit|export|' +
  'fc|fg|float|functions|getln|getopts|hash|history|integer|jobs|kill|let|limit|local|log|' +
  'logout|noglob|popd|print|printf|private|pushd|pushln|pwd|r|read|readonly|rehash|return|sched|' +
  'set|setopt|shift|suspend|test|times|trap|ttyctl|type|typeset|ulimit|umask|unalias|' +
  'unfunction|unhash|unlimit|unset|unsetopt|vared|wait|whence|where|which|zcompile|zformat|zle|' +
  'zmodload|zparseopts|zregexparse|zstyle|' +
  '\\[)'

const BUILTIN_SWALLOWED_REGEX = new RegExp(`:${BUILTIN}$`)
const BUILTIN_LINE_SUFFIX_REGEX = new RegExp(`:${BUILTIN}:(\\d+): `, 'y')
const BARE_BUILTIN_ERROR_REGEX = new RegExp(`^([^:]+):${BUILTIN}:\\d+$`)

/** The script at the start of `run.sh:cd:10`, a word that ends at `endIndex`, if zsh's message follows it. */
export function readBareZshErrorFile(
  word: string,
  lineText: string,
  endIndex: number
): string | undefined {
  return lineText.startsWith(': ', endIndex) ? BARE_BUILTIN_ERROR_REGEX.exec(word)?.[1] : undefined
}

/** Reads the line zsh prints after the name of a failed built-in command. */
export function withZshBuiltinLine(
  link: ParsedTerminalFileLink,
  lineText: string
): ParsedTerminalFileLink {
  // Why: growing a spaced path (`my dir/run it.sh:cd:10`) takes the command into the path and reads the line.
  const swallowed = BUILTIN_SWALLOWED_REGEX.exec(link.pathText)
  if (link.line !== null && !swallowed) {
    return link
  }
  const pathText = swallowed ? link.pathText.slice(0, swallowed.index) : link.pathText
  const endIndex = swallowed ? link.startIndex + pathText.length : link.endIndex
  BUILTIN_LINE_SUFFIX_REGEX.lastIndex = endIndex
  const match = BUILTIN_LINE_SUFFIX_REGEX.exec(lineText)
  return match
    ? {
        ...link,
        ...parseLineColumn(match[1], undefined),
        pathText,
        endIndex,
        displayText: link.displayText.slice(0, endIndex - link.startIndex)
      }
    : link
}
