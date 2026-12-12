/**
 * Client half of the conversation system prompt bundle.
 *
 * A compact chip in the composer tool row opens one frame-wide panel where the
 * user edits the system prompt of the current conversation. The panel reads the
 * current text from the `sessionSystemPrompt` Session projection and writes it
 * through the Host's `/systemprompt` command, which is the only transport a
 * profile-installed bundle can add without generated Remote bindings.
 */

const PROMPT_MAX = 20000
const PROJECTION_KEY = 'sessionSystemPrompt'

window.__ModuleLoader__.load({
  id: '@local/dsh-session-system-prompt',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'sessionSystemPrompt'

    const zh = {
      chip: '系统提示词',
      'chip.title': '编辑本对话的系统提示词',
      'chip.active': '本对话已设置系统提示词',
      title: '本对话的系统提示词',
      mode: '作用方式',
      'mode.append': '追加',
      'mode.replace': '替换',
      'mode.append.hint': '保留 DSH 原有的系统提示词，把这段指令放在最后。',
      'mode.replace.hint': '替换会丢掉原有的工具规范、环境说明等全部内容，只发送下面这段文字。',
      placeholder: '例如：回答先给结论，再用要点展开；始终使用简体中文。',
      loading: '正在读取本对话的设置…',
      empty: '本对话尚未设置自定义系统提示词。',
      saved: '已保存，从下一步请求开始生效。',
      cleared: '已清除本对话的系统提示词。',
      clear: '清除',
      'clear.confirm': '确认清除',
      cancel: '取消',
      save: '保存',
      'save.replace': '替换系统提示词',
      saving: '保存中…',
      close: '关闭',
      hint: '只对当前对话生效，从下一步请求开始生效；设置随该对话的日志保存。',
      'error.empty': '请输入提示词内容；要清除设置请点「清除」。',
      'error.long': '提示词过长，请控制在 20000 字以内。',
      'error.session': '会话尚未就绪，请稍后再试。',
      'error.command': '宿主没有提供 /systemprompt 命令，插件可能未激活。',
      'error.apply': '保存失败：',
      crashed: '系统提示词面板出错',
    }

    const en = {
      chip: 'System prompt',
      'chip.title': 'Edit the system prompt of this conversation',
      'chip.active': 'This conversation has a custom system prompt',
      title: 'System prompt of this conversation',
      mode: 'Mode',
      'mode.append': 'Append',
      'mode.replace': 'Replace',
      'mode.append.hint': 'Keep the prompt DSH built and add this instruction after it.',
      'mode.replace.hint': 'Replacing discards the built-in tool and environment guidance and sends only the text below.',
      placeholder: 'For example: lead with the conclusion, then expand in bullets; always answer in Simplified Chinese.',
      loading: 'Reading this conversation’s setting…',
      empty: 'This conversation has no custom system prompt yet.',
      saved: 'Saved; it applies from the next request.',
      cleared: 'The custom system prompt of this conversation is cleared.',
      clear: 'Clear',
      'clear.confirm': 'Confirm clear',
      cancel: 'Cancel',
      save: 'Save',
      'save.replace': 'Replace system prompt',
      saving: 'Saving…',
      close: 'Close',
      hint: 'Applies to this conversation only, from its next request, and stays with its log.',
      'error.empty': 'Enter the prompt text, or use Clear to remove the setting.',
      'error.long': 'The prompt is too long; keep it under 20000 characters.',
      'error.session': 'The session is not ready yet.',
      'error.command': 'This host offers no /systemprompt command; the plugin may be inactive.',
      'error.apply': 'Saving failed: ',
      crashed: 'The system prompt panel failed',
    }

    const CSS = `
.dssp-chip{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,#777);font-size:13px;line-height:22px;cursor:pointer;white-space:nowrap}
.dssp-chip:hover,.dssp-chip[aria-expanded='true']{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#111)}
.dssp-chip:focus-visible{outline:2px solid var(--dsw-alias-border-selected,#247bbf);outline-offset:1px}
.dssp-chip svg{flex:none;opacity:.85}
.dssp-dot{width:5px;height:5px;border-radius:999px;background:var(--dsw-alias-brand-primary,#247bbf);flex:none}
.dssp-overlay{position:fixed;inset:0;z-index:1100;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.32))}
.dssp-card{width:min(640px,100%);max-height:min(78vh,720px);display:flex;flex-direction:column;border-radius:var(--dsw-radius-lg,12px);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#111);box-shadow:var(--dsw-elevation-prominent,0 18px 48px rgba(0,0,0,.18));overflow:hidden;outline:none}
.dssp-head{display:flex;align-items:center;gap:8px;padding:14px 16px 8px;font-size:14px;font-weight:600}
.dssp-body{padding:0 16px 4px;overflow-y:auto;flex:1}
.dssp-modes{display:inline-flex;gap:2px;padding:2px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
.dssp-mode{height:24px;padding:0 10px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,#4a4a4a);font-size:12px;cursor:pointer}
.dssp-mode[aria-pressed='true']{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#111)}
.dssp-mode:focus-visible{outline:2px solid var(--dsw-alias-border-selected,#247bbf);outline-offset:1px}
.dssp-hint{margin:8px 0 0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary,#777)}
.dssp-warn{margin:8px 0 0;padding:7px 9px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(236,19,19,.08));font-size:12px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary,#111)}
.dssp-ok{margin:8px 0 0;padding:7px 9px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary,#111)}
.dssp-text{width:100%;box-sizing:border-box;min-height:190px;margin:10px 0 0;padding:10px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-base,transparent);color:inherit;font-family:inherit;font-size:13px;line-height:1.6;resize:vertical;outline:none}
.dssp-text:focus{border-color:var(--dsw-alias-border-selected,#247bbf)}
@media (pointer: coarse){.dssp-text{font-size:16px}}
.dssp-count{margin:4px 0 0;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary,#777);text-align:right}
.dssp-count[data-over='true']{color:var(--dsw-alias-label-primary,#111);font-weight:600}
.dssp-error{margin:10px 0 0;padding:8px 10px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(236,19,19,.08));color:var(--dsw-alias-label-primary,#111);font-size:12px;line-height:1.5;display:flex;gap:8px;align-items:flex-start}
.dssp-error span{flex:1;white-space:pre-wrap}
.dssp-foot{display:flex;align-items:center;gap:8px;padding:10px 16px 14px;border-top:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.08))}
.dssp-btn{height:28px;padding:0 12px;border-radius:var(--dsw-radius-sm,6px);border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:transparent;color:var(--dsw-alias-label-secondary,#4a4a4a);font-size:12px;cursor:pointer;white-space:nowrap}
.dssp-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}
.dssp-btn:disabled{opacity:.55;cursor:default}
.dssp-btn:focus-visible{outline:2px solid var(--dsw-alias-border-selected,#247bbf);outline-offset:1px}
.dssp-primary{height:28px;padding:0 14px;border-radius:var(--dsw-radius-sm,6px);border:0;background:var(--dsw-alias-button-primary-fill,#247bbf);color:var(--dsw-alias-label-primary-foreground,#fff);font-size:12px;cursor:pointer}
.dssp-primary:hover{background:var(--dsw-alias-button-primary-hover,#1f6aa5)}
.dssp-primary:disabled{opacity:.6;cursor:default}
.dssp-primary:focus-visible{outline:2px solid var(--dsw-alias-border-selected,#247bbf);outline-offset:1px}
.dssp-x{border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#777);font-size:16px;line-height:1;cursor:pointer;padding:2px 6px;border-radius:var(--dsw-radius-sm,6px)}
.dssp-x:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#111)}
.dssp-x:disabled{opacity:.4;cursor:default}
`

    /** Minimal external store bridging the composer chip and the frame-wide panel. */
    function createRequestStore() {
      let value = null
      const listeners = new Set()
      return {
        get: () => value,
        set(next) {
          if (Object.is(next, value)) return
          value = next
          for (const listener of [...listeners]) listener()
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.commands'],
      apply(ctx) {
        const store = createRequestStore()

        ctx.effect(
          () => ctx.locale.register(NS, { zh, en }),
          'session-system-prompt: dictionaries',
        )
        const t = ctx.locale.bind(NS)

        /** Keep a crashing panel visible as an error card instead of blanking the slot. */
        class PanelBoundary extends React.Component {
          constructor(props) {
            super(props)
            this.state = { error: null }
          }
          static getDerivedStateFromError(error) { return { error } }
          componentDidCatch(error, info) {
            console.error('[session-system-prompt] panel crashed', error, info)
          }
          render() {
            if (this.state.error === null) return this.props.children
            return h('div', { className: 'dssp-overlay' },
              h('div', { className: 'dssp-card' },
                h('div', { className: 'dssp-head' }, t('crashed')),
                h('div', { className: 'dssp-error', style: { margin: '0 16px 8px' } },
                  h('span', null, String(this.state.error && this.state.error.message || this.state.error)),
                ),
                h('div', { className: 'dssp-foot' },
                  h('button', {
                    type: 'button',
                    className: 'dssp-btn',
                    onClick: () => {
                      this.setState({ error: null })
                      this.props.onReset()
                    },
                  }, t('close')),
                ),
              ),
            )
          }
        }

        /** Run one `/systemprompt` line against the Host and report handler failures. */
        async function runCommand(sessionId, line) {
          const result = await ctx.remote.commands.execute(sessionId, line, [])
          if (!result.ok) throw new Error(`${result.error.message} (${result.error.code})`)
          if (result.value === undefined) throw new Error(t('error.command'))
          const outcome = result.value.result
          if (outcome !== undefined && outcome.kind === 'error') {
            throw new Error(outcome.text ?? t('error.apply'))
          }
          return outcome
        }

        function Panel({ sessionId, state, onClose }) {
          const loaded = state !== undefined && state !== null
          const [mode, setMode] = React.useState(loaded && state.mode === 'replace' ? 'replace' : 'append')
          const [text, setText] = React.useState(() => (typeof state?.text === 'string' ? state.text : ''))
          const [dirty, setDirty] = React.useState(false)
          const [busy, setBusy] = React.useState(false)
          const [error, setError] = React.useState(null)
          const [notice, setNotice] = React.useState(null)
          const [confirmClear, setConfirmClear] = React.useState(false)
          const cardRef = React.useRef(null)
          const textRef = React.useRef(null)
          const closeRef = React.useRef(onClose)
          closeRef.current = onClose

          // A late projection frame or another window's change refreshes the
          // drafts only while the user has not edited them.
          React.useEffect(() => {
            if (dirty || !loaded) return
            setMode(state.mode === 'replace' ? 'replace' : 'append')
            setText(typeof state.text === 'string' ? state.text : '')
          }, [state, dirty, loaded])

          const busyRef = React.useRef(false)
          busyRef.current = busy
          const dirtyRef = React.useRef(false)
          dirtyRef.current = dirty

          const requestClose = () => {
            if (busyRef.current) return
            closeRef.current()
          }

          React.useEffect(() => {
            const onKey = event => {
              if (event.key !== 'Escape') return
              // Consume the gesture so the host's double-Escape stop does not
              // see the press that closes this panel.
              event.preventDefault()
              event.stopPropagation()
              if (busyRef.current) return
              closeRef.current()
            }
            window.addEventListener('keydown', onKey, true)
            return () => window.removeEventListener('keydown', onKey, true)
          }, [])

          // Keep Tab inside the dialog while it is open.
          React.useEffect(() => {
            const card = cardRef.current
            if (card === null) return undefined
            const onKeyDown = event => {
              if (event.key !== 'Tab') return
              const nodes = Array.from(card.querySelectorAll('button:not([disabled]), textarea:not([disabled]), input:not([disabled])'))
              if (nodes.length === 0) return
              const first = nodes[0]
              const last = nodes[nodes.length - 1]
              const active = document.activeElement
              if (event.shiftKey && (active === first || !card.contains(active))) {
                event.preventDefault()
                last.focus()
              } else if (!event.shiftKey && (active === last || !card.contains(active))) {
                event.preventDefault()
                first.focus()
              }
            }
            card.addEventListener('keydown', onKeyDown)
            return () => card.removeEventListener('keydown', onKeyDown)
          }, [])

          // Autofocus is a desktop convenience only: on coarse pointers the
          // focus itself opens the soft keyboard.
          React.useEffect(() => {
            const element = textRef.current
            if (element === null) return
            let coarse = false
            try {
              coarse = window.matchMedia('(pointer: coarse)').matches
            } catch {
              coarse = false
            }
            if (coarse) return
            element.focus()
            const end = element.value.length
            try { element.setSelectionRange(end, end) } catch { /* not a text control */ }
          }, [])

          const save = async () => {
            if (busy) return
            setConfirmClear(false)
            setNotice(null)
            if (sessionId === undefined) {
              setError(t('error.session'))
              return
            }
            const body = text.trim()
            if (body === '') {
              setError(t('error.empty'))
              return
            }
            if (text.length > PROMPT_MAX) {
              setError(t('error.long'))
              return
            }
            setBusy(true)
            setError(null)
            try {
              await runCommand(sessionId, `/systemprompt ${mode === 'replace' ? 'replace' : 'append'} ${body}`)
              setDirty(false)
              setNotice(t('saved'))
            } catch (cause) {
              setError(t('error.apply') + String(cause && cause.message || cause))
            } finally {
              setBusy(false)
            }
          }

          const clear = async () => {
            if (busy) return
            if (!confirmClear) {
              setConfirmClear(true)
              setNotice(null)
              return
            }
            setConfirmClear(false)
            setNotice(null)
            if (sessionId === undefined) {
              setError(t('error.session'))
              return
            }
            setBusy(true)
            setError(null)
            try {
              await runCommand(sessionId, '/systemprompt clear')
              setDirty(false)
              setNotice(t('cleared'))
            } catch (cause) {
              setError(t('error.apply') + String(cause && cause.message || cause))
            } finally {
              setBusy(false)
            }
          }

          const canClear = !busy && loaded && typeof state.text === 'string' && state.text.trim() !== ''

          return h('div', {
            className: 'dssp-overlay',
            onMouseDown: event => {
              if (event.target !== event.currentTarget) return
              // A stray click must not discard an unsaved edit or cancel an
              // in-flight command.
              if (busyRef.current || dirtyRef.current) return
              closeRef.current()
            },
          },
            h('div', {
              ref: cardRef,
              className: 'dssp-card',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': t('title'),
            },
              h('div', { className: 'dssp-head' },
                h('span', null, t('title')),
                h('span', { style: { flex: 1 } }),
                h('button', {
                  type: 'button',
                  className: 'dssp-x',
                  onClick: requestClose,
                  disabled: busy,
                  'aria-label': t('close'),
                }, '\u00d7'),
              ),
              h('div', { className: 'dssp-body' },
                h('div', { className: 'dssp-modes', role: 'group', 'aria-label': t('mode') },
                  h('button', {
                    type: 'button',
                    className: 'dssp-mode',
                    'aria-pressed': mode === 'append',
                    disabled: busy,
                    onClick: () => { setMode('append'); setDirty(true); setNotice(null); setConfirmClear(false) },
                  }, t('mode.append')),
                  h('button', {
                    type: 'button',
                    className: 'dssp-mode',
                    'aria-pressed': mode === 'replace',
                    disabled: busy,
                    onClick: () => { setMode('replace'); setDirty(true); setNotice(null); setConfirmClear(false) },
                  }, t('mode.replace')),
                ),
                h('p', { className: mode === 'replace' ? 'dssp-warn' : 'dssp-hint' }, t(mode === 'replace' ? 'mode.replace.hint' : 'mode.append.hint')),
                h('textarea', {
                  ref: textRef,
                  className: 'dssp-text',
                  value: text,
                  readOnly: busy,
                  spellCheck: false,
                  placeholder: t('placeholder'),
                  'aria-label': t('title'),
                  onChange: event => { setText(event.target.value); setDirty(true); setNotice(null); setConfirmClear(false) },
                }),
                h('p', {
                  className: 'dssp-count',
                  'data-over': text.length > PROMPT_MAX ? 'true' : undefined,
                }, `${text.length} / ${PROMPT_MAX}`),
                notice !== null
                  ? h('p', { className: 'dssp-ok', role: 'status' }, notice)
                  : null,
                error !== null
                  ? h('div', { className: 'dssp-error', role: 'alert' },
                    h('span', null, error),
                    h('button', {
                      type: 'button',
                      className: 'dssp-x',
                      'aria-label': t('close'),
                      onClick: () => setError(null),
                    }, '\u00d7'),
                  )
                  : null,
                h('p', { className: 'dssp-hint' }, t('hint')),
                loaded
                  ? (typeof state.text === 'string' && state.text.trim() !== '' ? null : h('p', { className: 'dssp-hint' }, t('empty')))
                  : h('p', { className: 'dssp-hint' }, t('loading')),
              ),
              h('div', { className: 'dssp-foot' },
                h('button', {
                  type: 'button',
                  className: 'dssp-btn',
                  disabled: !canClear,
                  onClick: () => { void clear() },
                }, confirmClear ? t('clear.confirm') : t('clear')),
                h('span', { style: { flex: 1 } }),
                h('button', {
                  type: 'button',
                  className: 'dssp-btn',
                  disabled: busy,
                  onClick: requestClose,
                }, t('cancel')),
                h('button', {
                  type: 'button',
                  className: 'dssp-primary',
                  disabled: busy,
                  'aria-busy': busy,
                  onClick: () => { void save() },
                }, busy ? t('saving') : (mode === 'replace' ? t('save.replace') : t('save'))),
              ),
            ),
          )
        }

        /** Composer chip: opens the frame-wide panel for its own Session. */
        function SystemPromptChip(props) {
          const sessionId = props.sessionId
          const state = props.useProjection(PROJECTION_KEY)
          const request = React.useSyncExternalStore(store.subscribe, store.get, store.get)
          const open = request !== null && sessionId !== undefined && request.sessionId === sessionId
          const active = typeof state?.text === 'string' && state.text.trim() !== ''
          const buttonRef = React.useRef(null)
          const wasOpen = React.useRef(false)

          // Keep the open panel's snapshot current while it belongs to this Session.
          React.useEffect(() => {
            if (!open) return
            if (request.state !== state) store.set({ sessionId, state })
          }, [open, state, request, sessionId])

          // Return keyboard focus to the chip when the panel closes.
          React.useEffect(() => {
            if (wasOpen.current && !open && buttonRef.current !== null) buttonRef.current.focus()
            wasOpen.current = open
          }, [open])

          // Leaving this Session (or unmounting the composer) closes the panel.
          React.useEffect(() => () => {
            const current = store.get()
            if (current !== null && current.sessionId === sessionId) store.set(null)
          }, [sessionId])

          if (sessionId === undefined) return null
          return h(React.Fragment, null,
            h('style', null, CSS),
            h('button', {
              ref: buttonRef,
              type: 'button',
              className: 'dssp-chip',
              title: active ? `${t('chip.title')} · ${t('chip.active')}` : t('chip.title'),
              'aria-label': active ? `${t('chip')} · ${t('chip.active')}` : t('chip'),
              'aria-haspopup': 'dialog',
              'aria-expanded': open,
              onClick: () => {
                if (open) store.set(null)
                else store.set({ sessionId, state })
              },
            },
              h('svg', { width: 12, height: 12, viewBox: '0 0 36 36', 'aria-hidden': true, focusable: 'false' },
                h('rect', { x: 6, y: 5, width: 24, height: 26, rx: 5.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2.6 }),
                h('line', { x1: 10.5, y1: 17.5, x2: 25.5, y2: 17.5, stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', opacity: 0.5 }),
                h('line', { x1: 10.5, y1: 22, x2: 19, y2: 22, stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', opacity: 0.5 }),
                h('line', { x1: 23, y1: 20.5, x2: 23, y2: 25, stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' }),
              ),
              active ? h('span', { className: 'dssp-dot', 'aria-hidden': true }) : null,
              h('span', null, t('chip')),
            ),
          )
        }

        /** Frame-wide panel entry: renders nothing unless the chip requested it. */
        function SystemPromptOverlay() {
          const request = React.useSyncExternalStore(store.subscribe, store.get, store.get)
          if (request === null) return null
          return h(PanelBoundary, { onReset: () => store.set(null) },
            h(Panel, {
              sessionId: request.sessionId,
              state: request.state,
              onClose: () => store.set(null),
            }),
          )
        }

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'session-system-prompt',
          order: 20,
          locale: NS,
        }, SystemPromptChip))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-system-prompt.panel',
          locale: NS,
        }, SystemPromptOverlay))
      },
    }
  },
})
