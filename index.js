/**
 * Host half of the conversation system prompt bundle.
 *
 * One `/systemprompt` command records the per-conversation choice in the session
 * log (`command/run`), one `sessionSystemPrompt` projection folds those records
 * so the browser can read the current text, and the plugin applies the choice by
 * registering a scoped prompt section on each agent's own scope.
 *
 * The section is registered on `agent.ctx.systemPrompt`, so it exists only for
 * that agent: the assembly the agent loop requests carries the agent as its
 * scope. `append` places one extra section after every built-in section
 * (the largest built-in order is 10200); `replace` registers the same text as a
 * complete section, which the assembler restores afterwards as the sole prompt
 * section.
 */

const COMMAND_NAME = 'systemprompt'
const PROJECTION_KEY = 'sessionSystemPrompt'
const SECTION_NAME = 'plugin:session-system-prompt'
const PLUGIN_LABEL = 'session-system-prompt'

/** Placement after every built-in section; the fixed table ends at 10200. */
const APPEND_ORDER = 20000

/** Upper bound for one stored prompt, in characters. */
const MAX_CHARS = 20000

const MODE_APPEND = 'append'
const MODE_REPLACE = 'replace'

const USAGE = [
  '用法：',
  '  /systemprompt show              查看本对话的系统提示词',
  '  /systemprompt append <文本>     在原有系统提示词后追加一段指令',
  '  /systemprompt replace <文本>    用这段文本替换整个系统提示词',
  '  /systemprompt clear             清除本对话的设置',
  '',
  '也可以点输入框工具行左侧的「系统提示词」按钮编辑。',
].join('\n')

function emptyState() {
  return { mode: MODE_APPEND, text: '' }
}

/**
 * Parse the command's raw input into one operation.
 *
 * The raw input keeps the separator whitespace after the command name, so the
 * verb is read first and the rest of the line — including newlines and inner
 * spaces — is the prompt text.
 *
 * @param raw - the invocation's raw input.
 * @returns the parsed operation; `verb` names the outcome to report.
 */
export function parseSystemPromptArgs(raw) {
  const input = String(raw ?? '').replace(/^[\t ]+/u, '')
  if (input === '') return { verb: 'show' }
  const match = /^([a-z]+)([\s\S]*)$/u.exec(input)
  if (match === null) return { verb: 'invalid' }
  const verb = match[1]
  const rest = match[2].replace(/^[\t ]+/u, '')
  switch (verb) {
    case 'show':
    case 'help':
    case 'clear':
    case 'reset':
      return { verb }
    case 'append':
    case 'replace': {
      const text = rest.trim()
      if (text === '') return { verb: 'empty' }
      if (text.length > MAX_CHARS) return { verb: 'too-long', length: text.length }
      return { verb, mode: verb === 'replace' ? MODE_REPLACE : MODE_APPEND, text }
    }
    default:
      return { verb: 'invalid' }
  }
}

/** Fold one committed session event into this conversation's prompt state. */
export function fold(state, event) {
  if (event === undefined || event === null) return state
  if (event.type !== 'command/run') return state
  if (event.data?.name !== COMMAND_NAME) return state
  const args = parseSystemPromptArgs(event.data?.args)
  if (args.verb === 'clear' || args.verb === 'reset') {
    return state.text === '' ? state : emptyState()
  }
  if (args.verb !== 'append' && args.verb !== 'replace') return state
  if (state.text === args.text && state.mode === args.mode) return state
  return { mode: args.mode, text: args.text }
}

const stateSchema = {
  parse(value) {
    const source = value !== null && typeof value === 'object' ? value : {}
    return {
      mode: source.mode === MODE_REPLACE ? MODE_REPLACE : MODE_APPEND,
      text: typeof source.text === 'string' ? source.text : '',
    }
  },
}

const viewSchema = { parse(value) { return value } }

const viewCache = new WeakMap()

function viewOf(state) {
  const cached = viewCache.get(state)
  if (cached !== undefined) return cached
  const view = { mode: state.mode, text: state.text }
  viewCache.set(state, view)
  return view
}

/** The prompt section one state asks for, or `undefined` when the text is empty. */
function sectionOf(state) {
  const text = typeof state?.text === 'string' ? state.text : ''
  if (text.trim() === '') return undefined
  if (state.mode === MODE_REPLACE) {
    // A complete section becomes the whole system prompt after the waterfall.
    return { name: SECTION_NAME, order: 0, complete: true, interpolate: false, text }
  }
  return { name: SECTION_NAME, order: APPEND_ORDER, interpolate: false, text }
}

/** Human-readable summary of one state, used by `/systemprompt show`. */
function describe(state) {
  const text = typeof state?.text === 'string' ? state.text : ''
  if (text.trim() === '') return '本对话没有自定义系统提示词。'
  const label = state.mode === MODE_REPLACE ? '替换整个系统提示词' : '追加到系统提示词之后'
  return `本对话的系统提示词（${label}，${text.length} 字）：\n\n${text}`
}

export const inject = ['agents', 'commands', 'sessionProjections', 'systemPrompt']

/**
 * Register the command, the projection, and the per-agent prompt section.
 * @param ctx - Host context supplying commands, sessions and the prompt registry.
 */
export async function apply(ctx) {
  const handle = await ctx.sessionProjections.register({
    key: PROJECTION_KEY,
    stateSchema,
    stateVersion: 1,
    init: () => emptyState(),
    apply: fold,
    wire: { viewSchema, view: viewOf, summary: false },
  })

  /** Prompt-section disposers per live agent, replaced whenever the state changes. */
  const owned = new Map()

  /** Read one agent's recorded state without letting a replay failure escape. */
  function stateOf(agent) {
    try {
      return handle.stateOf(agent.session)
    } catch {
      return undefined
    }
  }

  /** Replace one agent's prompt section with the one its state names. */
  function syncAgent(agent, state) {
    const previous = owned.get(agent)
    if (previous !== undefined) {
      owned.delete(agent)
      for (const dispose of previous) {
        try {
          dispose()
        } catch {
          // The agent scope may already be disposed.
        }
      }
    }
    const section = sectionOf(state)
    if (section === undefined) return
    const scoped = agent.ctx
    if (scoped === undefined) return
    try {
      owned.set(agent, [scoped.systemPrompt.section(section)])
    } catch (error) {
      ctx.logger?.warn?.(`[${PLUGIN_LABEL}] cannot apply the conversation system prompt: ${String(error)}`)
    }
  }

  /** Re-derive one agent's section from the log. */
  function sync(agent) {
    syncAgent(agent, stateOf(agent))
  }

  ctx.effect(() => {
    // Agents that already exist when this plugin (re)activates — a restored
    // session, or an HMR reload that dropped the previous instance's effects.
    try {
      for (const agent of ctx.agents.list()) sync(agent)
    } catch {
      // The agent registry is optional during early boot.
    }
    return () => {
      for (const disposers of owned.values()) {
        for (const dispose of disposers) {
          try {
            dispose()
          } catch {
            // The owning scope is already gone.
          }
        }
      }
      owned.clear()
    }
  }, `${PLUGIN_LABEL}: prompt sections`)

  ctx.on('agent/created', payload => {
    const agent = payload?.agent
    if (agent !== undefined) sync(agent)
  }, { prepend: true })

  ctx.commands.register({
    name: COMMAND_NAME,
    description: 'Set, change or clear the system prompt of this conversation.',
    input: { hint: 'append <text> | replace <text> | clear | show' },
    handler: invocation => {
      const agent = invocation.agent
      const args = parseSystemPromptArgs(invocation.rawInput)
      switch (args.verb) {
        case 'help':
          return { kind: 'success', text: USAGE }
        case 'show':
          return { kind: 'success', text: describe(stateOf(agent)) }
        case 'clear':
        case 'reset':
          // Apply from the command itself so the change does not wait for the
          // projection to fold this record.
          syncAgent(agent, emptyState())
          return { kind: 'success', text: '已清除本对话的系统提示词。' }
        case 'empty':
          return { kind: 'error', text: '请提供提示词文本；要清除设置请用 /systemprompt clear。' }
        case 'too-long':
          return {
            kind: 'error',
            text: `提示词过长：${args.length} 字，上限 ${MAX_CHARS} 字。`,
          }
        case 'append':
        case 'replace': {
          const next = { mode: args.mode, text: args.text }
          syncAgent(agent, next)
          const label = args.mode === MODE_REPLACE ? '已替换整个系统提示词' : '已追加系统提示词'
          return { kind: 'success', text: `${label}（${args.text.length} 字），从下一步请求开始生效。` }
        }
        default:
          return { kind: 'error', text: USAGE }
      }
    },
  })

  ctx.logger?.info?.(`[${PLUGIN_LABEL}] ready`)
}

export { emptyState as __emptyState, sectionOf as __sectionOf }
