import * as vscode from 'vscode';

const WIDTH = 4;
const VALID = /^(RPP|MM|CC|DD|RR|LL|RP|M|C|D|R|L|I|A|B)(\d*)$/;
const HIDDEN = '#00000000';

let seuEnabled = false;
let typing = false;
let caretOn = true;
let realCaretBackup: unknown;
let caretHidden = false;
let typeDisposable: vscode.Disposable | undefined;
let decoration: vscode.TextEditorDecorationType;
let statusItem: vscode.StatusBarItem;
const marksByDoc = new Map<string, Map<number, string>>();

const key = (d: vscode.TextDocument) => d.uri.toString();

function getMarks(doc: vscode.TextDocument): Map<number, string> {
    let m = marksByDoc.get(key(doc));
    if (!m) {
        m = new Map();
        marksByDoc.set(key(doc), m);
    }
    return m;
}

export function activate(context: vscode.ExtensionContext) {

    void cleanupStaleCaret();

    decoration = vscode.window.createTextEditorDecorationType({
        before: { margin: '0 10px 0 0' }
    });

    statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);

    function updateStatus() {
        if (!seuEnabled) {
            statusItem.hide();
            return;
        }
        statusItem.text = typing
            ? '$(edit) SEU: escribiendo en columna (Esc/F4 = código)'
            : '$(code) SEU: editando código (F4 = columna)';
        statusItem.show();
    }

    function refresh(editor?: vscode.TextEditor) {
        if (!editor) { return; }
        if (!seuEnabled) {
            editor.setDecorations(decoration, []);
            return;
        }
        const doc = editor.document;
        const marks = marksByDoc.get(key(doc));
        const currentLine = editor.selection.active.line;
        const opts: vscode.DecorationOptions[] = [];
        const seen = new Set<number>();

        for (const r of editor.visibleRanges) {
            for (let l = r.start.line; l <= r.end.line && l < doc.lineCount; l++) {
                if (seen.has(l)) { continue; }
                seen.add(l);
                const cmd = marks?.get(l) ?? '';
                const isCurrent = typing && l === currentLine;

                let shown = cmd;
                if (isCurrent && cmd.length < WIDTH) {
                    shown = cmd + (caretOn ? '|' : ' ');
                }

                opts.push({
                    range: new vscode.Range(l, 0, l, 0),
                    renderOptions: {
                        before: {
                            contentText: shown.padEnd(WIDTH, ' ').replace(/ /g, '\u00A0'),
                            color: cmd || isCurrent ? '#ffd479' : '#8a8a8a',
                            backgroundColor: cmd || isCurrent ? '#33475c' : '#252a33',
                            fontWeight: 'bold',
                            border: isCurrent ? '1px solid #e5b85c' : '1px solid transparent'
                        }
                    }
                });
            }
        }
        editor.setDecorations(decoration, opts);
    }

    const refreshAll = () => vscode.window.visibleTextEditors.forEach(refresh);

    // ---------- Modo escritura en columna ----------

    function onType(args: { text: string }) {
        const editor = vscode.window.activeTextEditor;
        if (!typing || !editor) {
            return vscode.commands.executeCommand('default:type', args);
        }
        const marks = getMarks(editor.document);
        const line = editor.selection.active.line;
        let cur = marks.get(line) ?? '';

        for (const ch of args.text) {
            if (/[A-Za-z0-9]/.test(ch)) {
                if (cur.length >= WIDTH) { cur = ''; }
                cur += ch.toUpperCase();
            }
        }
        if (cur === '') { marks.delete(line); } else { marks.set(line, cur); }
        caretOn = true;
        refresh(editor);
    }

    function setTyping(on: boolean) {
        if (on && !typeDisposable) {
            try {
                typeDisposable = vscode.commands.registerCommand('type', onType);
            } catch {
                vscode.window.showWarningMessage(
                    'SEU: otra extensión (¿Vim?) controla la escritura. No se puede activar el modo columna.'
                );
                on = false;
            }
        }
        if (!on && typeDisposable) {
            typeDisposable.dispose();
            typeDisposable = undefined;
        }
        typing = on;
        vscode.commands.executeCommand('setContext', 'ibmiSeu.typing', typing);
        caretOn = true;
        void setRealCaretHidden(typing);
        updateStatus();
        refreshAll();
    }

    // ---------- Comandos ----------

    const toggle = vscode.commands.registerCommand('ibmi-seu-line-commands.toggle', () => {
        seuEnabled = !seuEnabled;
        vscode.commands.executeCommand('setContext', 'ibmiSeu.enabled', seuEnabled);
        setTyping(false);
        updateStatus();
        refreshAll();
    });

    const toggleTyping = vscode.commands.registerCommand('ibmi-seu-line-commands.toggleTyping', () => {
        if (!seuEnabled) { return; }
        setTyping(!typing);
    });

    const exitTyping = vscode.commands.registerCommand('ibmi-seu-line-commands.exitTyping', () => setTyping(false));

    const backspace = vscode.commands.registerCommand('ibmi-seu-line-commands.backspace', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }
        const marks = getMarks(editor.document);
        const line = editor.selection.active.line;
        const cur = (marks.get(line) ?? '').slice(0, -1);
        if (cur === '') { marks.delete(line); } else { marks.set(line, cur); }
        refresh(editor);
    });

    const deleteCell = vscode.commands.registerCommand('ibmi-seu-line-commands.deleteCell', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }
        getMarks(editor.document).delete(editor.selection.active.line);
        refresh(editor);
    });

    const enterCommand = vscode.commands.registerCommand('ibmi-seu-line-commands.enterCommand', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!seuEnabled || !editor) { return; }

        const line = editor.selection.active.line;
        const marks = getMarks(editor.document);

        const value = await vscode.window.showInputBox({
            prompt: `Comando para la línea ${line + 1}  (M C D I A B R L RP MM CC DD RR LL RPP)`,
            value: marks.get(line) ?? '',
            validateInput: v => {
                const t = v.trim().toUpperCase();
                return t === '' || VALID.test(t) ? null : 'Comando no válido';
            }
        });
        if (value === undefined) { return; }

        const cmd = value.trim().toUpperCase();
        if (cmd === '') { marks.delete(line); } else { marks.set(line, cmd); }
        refresh(editor);
    });

    const clear = vscode.commands.registerCommand('ibmi-seu-line-commands.clearCommands', () => {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
            getMarks(editor.document).clear();
            refresh(editor);
        }
    });

    const execute = vscode.commands.registerCommand('ibmi-seu-line-commands.execute', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!seuEnabled || !editor) { return; }
        await runCommands(editor);
        refresh(editor);
    });

    // ---------- Eventos ----------

    const onChange = vscode.workspace.onDidChangeTextDocument(e => {
        const marks = marksByDoc.get(key(e.document));
        if (!marks || marks.size === 0) { return; }

        const changes = [...e.contentChanges].sort((a, b) => b.range.start.line - a.range.start.line);
        let current = marks;

        for (const ch of changes) {
            const delta = ch.text.split('\n').length - 1 - (ch.range.end.line - ch.range.start.line);
            if (delta === 0) { continue; }
            const next = new Map<number, string>();
            for (const [l, c] of current) {
                if (l <= ch.range.start.line) { next.set(l, c); }
                else if (l > ch.range.end.line) { next.set(l + delta, c); }
            }
            current = next;
        }
        marksByDoc.set(key(e.document), current);
        refreshAll();
    });

    // Parpadeo del cursor falso
    const blink = setInterval(() => {
        if (typing) {
            caretOn = !caretOn;
            refresh(vscode.window.activeTextEditor);
        }
    }, 530);

    context.subscriptions.push(
        toggle, toggleTyping, exitTyping, backspace, deleteCell,
        enterCommand, clear, execute, onChange, decoration, statusItem,
        { dispose: () => typeDisposable?.dispose() },
        { dispose: () => clearInterval(blink) },
        vscode.window.onDidChangeActiveTextEditor(refresh),
        vscode.window.onDidChangeTextEditorVisibleRanges(e => refresh(e.textEditor)),
        vscode.window.onDidChangeTextEditorSelection(e => {
            if (seuEnabled && e.kind === vscode.TextEditorSelectionChangeKind.Mouse) {
                const sel = e.selections[0];
                const inColumn = e.selections.length === 1 && sel.isEmpty && sel.active.character === 0;
                if (inColumn !== typing) { setTyping(inColumn); }
            }
            refresh(e.textEditor);
        }),
        vscode.workspace.onDidCloseTextDocument(d => marksByDoc.delete(key(d)))
    );

    vscode.commands.executeCommand('setContext', 'ibmiSeu.enabled', false);
    vscode.commands.executeCommand('setContext', 'ibmiSeu.typing', false);
}

// ---------- Cursor real oculto / visible ----------

function caretTarget(): vscode.ConfigurationTarget {
    return vscode.workspace.workspaceFolders
        ? vscode.ConfigurationTarget.Workspace
        : vscode.ConfigurationTarget.Global;
}

async function setRealCaretHidden(hide: boolean) {
    if (hide && !vscode.workspace.getConfiguration('ibmiSeu').get<boolean>('hideRealCaret', true)) {
        return;
    }
    if (hide === caretHidden) { return; }
    caretHidden = hide;

    const cfg = vscode.workspace.getConfiguration('workbench');
    const target = caretTarget();
    const info = cfg.inspect<Record<string, unknown>>('colorCustomizations');
    const own = target === vscode.ConfigurationTarget.Workspace ? info?.workspaceValue : info?.globalValue;
    const cur: Record<string, unknown> = { ...(own ?? {}) };

    if (hide) {
        const prev = cur['editorCursor.foreground'];
        realCaretBackup = prev === HIDDEN ? undefined : prev;
        cur['editorCursor.foreground'] = HIDDEN;
    } else if (realCaretBackup !== undefined) {
        cur['editorCursor.foreground'] = realCaretBackup;
    } else {
        delete cur['editorCursor.foreground'];
    }

    try {
        await cfg.update(
            'colorCustomizations',
            Object.keys(cur).length > 0 ? cur : undefined,
            target
        );
    } catch { /* si falla, se ve el cursor normal y no pasa nada */ }
}

// Limpia restos de una sesión anterior que se cerró de golpe
async function cleanupStaleCaret() {
    const cfg = vscode.workspace.getConfiguration('workbench');
    const info = cfg.inspect<Record<string, unknown>>('colorCustomizations');
    const levels = [
        { value: info?.globalValue, target: vscode.ConfigurationTarget.Global },
        { value: info?.workspaceValue, target: vscode.ConfigurationTarget.Workspace }
    ];
    for (const l of levels) {
        if (l.value && l.value['editorCursor.foreground'] === HIDDEN) {
            const cur: Record<string, unknown> = { ...l.value };
            delete cur['editorCursor.foreground'];
            try {
                await cfg.update(
                    'colorCustomizations',
                    Object.keys(cur).length > 0 ? cur : undefined,
                    l.target
                );
            } catch { /* ignorar */ }
        }
    }
}

// ---------- Motor de comandos ----------

async function runCommands(editor: vscode.TextEditor) {
    const doc = editor.document;
    const marks = getMarks(doc);
    if (marks.size === 0) { return; }

    const last = doc.lineCount - 1;
    const eol = doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
    const text = (a: number, b: number) => {
        const out: string[] = [];
        for (let i = a; i <= b; i++) { out.push(doc.lineAt(i).text); }
        return out;
    };
    const fail = (msg: string) => { vscode.window.showErrorMessage(`SEU: ${msg}`); };

    for (const [line, raw] of marks) {
        if (!VALID.test(raw)) {
            return fail(`Comando no válido "${raw}" en la línea ${line + 1}`);
        }
    }

    const deletes: [number, number][] = [];
    const inserts: { at: number; lines: string[] }[] = [];
    const shifts: { from: number; to: number; n: number }[] = [];
    const blocks: { kind: 'M' | 'C'; from: number; to: number }[] = [];
    let target: number | undefined;
    let open: { cmd: string; from: number; n: number } | undefined;

    const entries = [...marks.entries()].sort((a, b) => a[0] - b[0]);

    for (const [line, raw] of entries) {
        const m = VALID.exec(raw)!;
        const cmd = m[1];
        const n = m[2] ? parseInt(m[2], 10) : 1;

        if (open && cmd !== open.cmd) {
            return fail(`Falta cerrar el bloque ${open.cmd} (línea ${open.from + 1})`);
        }

        switch (cmd) {
            case 'MM': case 'CC': case 'DD': case 'RR': case 'LL': case 'RPP': {
                if (!open) { open = { cmd, from: line, n }; break; }
                const from = open.from, to = line, count = Math.max(open.n, n);
                open = undefined;
                if (cmd === 'MM') { blocks.push({ kind: 'M', from, to }); }
                if (cmd === 'CC') { blocks.push({ kind: 'C', from, to }); }
                if (cmd === 'DD') { deletes.push([from, to]); }
                if (cmd === 'RR') { shifts.push({ from, to, n: count }); }
                if (cmd === 'LL') { shifts.push({ from, to, n: -count }); }
                if (cmd === 'RPP') {
                    const block = text(from, to);
                    inserts.push({ at: to + 1, lines: Array(count).fill(block).flat() });
                }
                break;
            }
            case 'M': blocks.push({ kind: 'M', from: line, to: Math.min(line + n - 1, last) }); break;
            case 'C': blocks.push({ kind: 'C', from: line, to: Math.min(line + n - 1, last) }); break;
            case 'D': deletes.push([line, Math.min(line + n - 1, last)]); break;
            case 'RP': inserts.push({ at: line + 1, lines: Array(n).fill(doc.lineAt(line).text) }); break;
            case 'R': shifts.push({ from: line, to: line, n }); break;
            case 'L': shifts.push({ from: line, to: line, n: -n }); break;
            case 'I': inserts.push({ at: line + 1, lines: Array(n).fill('') }); break;
            case 'A': case 'B':
                if (target !== undefined) { return fail('Solo puede haber un destino (A/B)'); }
                target = cmd === 'A' ? line + 1 : line;
                break;
        }
    }

    if (open) { return fail(`Falta cerrar el bloque ${open.cmd} (línea ${open.from + 1})`); }

    if (blocks.length > 0) {
        if (target === undefined) { return fail('Falta el destino (A/B) para copiar o mover'); }
        for (const b of blocks) {
            if (b.kind === 'M' && target > b.from && target <= b.to) {
                return fail('El destino está dentro del bloque a mover');
            }
        }
        inserts.push({ at: target, lines: blocks.flatMap(b => text(b.from, b.to)) });
        blocks.filter(b => b.kind === 'M').forEach(b => deletes.push([b.from, b.to]));
    } else if (target !== undefined) {
        return fail('Hay un destino (A/B) sin nada que copiar o mover');
    }

    const delRange = (a: number, b: number) => {
        if (b < last) { return new vscode.Range(a, 0, b + 1, 0); }
        if (a > 0) { return new vscode.Range(a - 1, doc.lineAt(a - 1).text.length, b, doc.lineAt(b).text.length); }
        return new vscode.Range(0, 0, b, doc.lineAt(b).text.length);
    };

    // Desplazamientos R/RR/L/LL como en SEU: no se pierde texto.
    // A la derecha hasta ibmiSeu.rightMargin, a la izquierda hasta la columna 1.
    // Cada línea se desplaza lo que puede.
    let rightMargin = vscode.workspace.getConfiguration('ibmiSeu').get<number>('rightMargin', 100);
    if (!Number.isInteger(rightMargin) || rightMargin <= 0) { rightMargin = 100; }

    const replaces: { line: number; text: string }[] = [];
    let limited = 0;
    for (const s of shifts) {
        for (let k = s.from; k <= s.to; k++) {
            const lineText = doc.lineAt(k).text;
            if (lineText.trim() === '') { continue; }
            const room = s.n > 0
                ? Math.max(0, rightMargin - lineText.trimEnd().length)
                : /^ */.exec(lineText)![0].length;
            const amount = Math.min(Math.abs(s.n), room);
            if (amount < Math.abs(s.n)) { limited++; }
            if (amount === 0) { continue; }
            let newText = s.n > 0 ? ' '.repeat(amount) + lineText : lineText.slice(amount);
            if (newText.length > rightMargin) { newText = newText.trimEnd(); }
            replaces.push({ line: k, text: newText });
        }
    }

    let ok: boolean;
    try {
        ok = await editor.edit(eb => {
            deletes.forEach(([a, b]) => eb.delete(delRange(a, b)));
            for (const ins of inserts) {
                const t = ins.lines.join(eol);
                if (ins.at <= last) {
                    eb.insert(new vscode.Position(ins.at, 0), t + eol);
                } else {
                    eb.insert(new vscode.Position(last, doc.lineAt(last).text.length), eol + t);
                }
            }
            replaces.forEach(r =>
                eb.replace(new vscode.Range(r.line, 0, r.line, doc.lineAt(r.line).text.length), r.text)
            );
        });
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return fail(
            /Overlapping/i.test(msg)
                ? 'Hay comandos que afectan a las mismas líneas. No se ha aplicado ningún cambio.'
                : `No se pudo aplicar la edición: ${msg}`
        );
    }

    if (!ok) { return fail('No se pudo aplicar la edición'); }

    getMarks(doc).clear();
    if (limited > 0) {
        vscode.window.setStatusBarMessage(
            `SEU: ${limited} línea(s) no se han podido desplazar del todo sin perder texto`,
            5000
        );
    }
}

export async function deactivate() {
    await setRealCaretHidden(false);
}