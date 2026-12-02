//全部AIに書かせました

const vscode = require('vscode');

const TARGET_LANGUAGE_ID = 'listdata';

//入っていてはいけない記号
const FORBIDDEN_CHARS_PATTERN = /["';[\]]/;

//必須条件の構文
const ASSIGNMENT_PATTERN = /^\s*#[a-zA-Z0-9_.]+\s*:\s*[a-zA-Z0-9_./+\-*]*\s*$/;
const FUNCTION_PATTERN = /^\s*![a-zA-Z0-9_]+(?:\([a-zA-Z0-9_:.,+\-*/\s]*\))?\s*\{?\s*$/;
const MULTI_PARAM_OBJECT_PATTERN =
    /^\s*[a-zA-Z0-9_]+:\s*[a-zA-Z0-9_./+\-*]+(?:\s*,\s*[a-zA-Z0-9_]+:\s*[a-zA-Z0-9_./+\-*]+)+\s*$/;

//1パラメータのオブジェクト構文は正規だが、必須条件は満たさない
const SINGLE_PARAM_OBJECT_PATTERN =
    /^\s*[a-zA-Z0-9_]+:\s*[a-zA-Z0-9_./+\-*]+\s*$/;

const manuallyChangedDocs = new Set();
const programmaticChangingDocs = new Set();
const debounceTimers = new Map();

/**
 * @param {vscode.ExtensionContext} context
 */
function activateAutoDetect(context) {
    //テキスト変更の監視
    const changeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
        const doc = event.document;
        if (!shouldEvaluate(doc)) {
            return;
        }

        const key = doc.uri.toString();
        const existingTimer = debounceTimers.get(key);
        if (existingTimer) {
            clearTimeout(existingTimer);
        }

        const timer = setTimeout(() => {
            debounceTimers.delete(key);
            evaluateAndApplyLanguage(doc);
        }, 400);

        debounceTimers.set(key, timer);
    });

    //言語モードの手動変更でオフにする
    const openDisposable = vscode.workspace.onDidOpenTextDocument((doc) => {
        const key = doc.uri.toString();
        if (programmaticChangingDocs.has(key)) {
            programmaticChangingDocs.delete(key);
            return;
        }
        const isTargetScheme = doc.uri.scheme === 'untitled' || doc.uri.scheme === 'file';
        if (isTargetScheme && doc.languageId !== 'plaintext') {
            manuallyChangedDocs.add(key);
        }

        //ファイルを開いた直後にチェック
        if (shouldEvaluate(doc)) {
            evaluateAndApplyLanguage(doc);
        }
    });

    //ドキュメントが閉じられた際のクリーンアップ
    const closeDisposable = vscode.workspace.onDidCloseTextDocument((doc) => {
        const key = doc.uri.toString();
        const timer = debounceTimers.get(key);
        if (timer) {
            clearTimeout(timer);
            debounceTimers.delete(key);
        }
        const isStillOpen = vscode.workspace.textDocuments.some(
            (d) => d.uri.toString() === key
        );
        if (!isStillOpen) {
            manuallyChangedDocs.delete(key);
        }
    });

    context.subscriptions.push(changeDisposable, openDisposable, closeDisposable);

    //開いているファイルを起動時にチェック
    vscode.workspace.textDocuments.forEach((doc) => {
        if (shouldEvaluate(doc)) {
            evaluateAndApplyLanguage(doc);
        }
    });
}

/**
 * @param {vscode.TextDocument} doc
 */
function shouldEvaluate(doc) {
    const isTargetScheme = doc.uri.scheme === 'untitled' || doc.uri.scheme === 'file';
    if (!isTargetScheme || doc.languageId !== 'plaintext') {
        return false;
    }
    if (manuallyChangedDocs.has(doc.uri.toString())) {
        return false;
    }
    return true;
}

/**
 * @param {vscode.TextDocument} doc
 */
async function evaluateAndApplyLanguage(doc) {
    if (!shouldEvaluate(doc) || doc.lineCount === 0) {
        return;
    }

    const fullText = doc.getText();
    if (fullText.trim().length < 6) {
        return;
    }

    const maxLinesToCheck = Math.min(doc.lineCount, 50);
    let codeLineCount = 0;
    let matchedLineCount = 0;
    let hasStrongFeature = false;

    for (let i = 0; i < maxLinesToCheck; i++) {
        const lineText = doc.lineAt(i).text.trim();
        if (lineText === '' || lineText.startsWith('//')) {
            continue;
        }
        if (FORBIDDEN_CHARS_PATTERN.test(lineText)) {
            return;
        }
        codeLineCount++;
        if (lineText === '}') {
            matchedLineCount++;
            continue;
        }
        if (
            ASSIGNMENT_PATTERN.test(lineText) ||
            FUNCTION_PATTERN.test(lineText) ||
            MULTI_PARAM_OBJECT_PATTERN.test(lineText)
        ) {
            matchedLineCount++;
            hasStrongFeature = true;
        } else if (SINGLE_PARAM_OBJECT_PATTERN.test(lineText)) {
            matchedLineCount++;
        }
    }

    if (codeLineCount >= 1 && hasStrongFeature && (matchedLineCount / codeLineCount) >= 0.8) {
        await applyLanguage(doc, TARGET_LANGUAGE_ID);
    }
}


/**
 * @param {vscode.TextDocument} doc
 * @param {string} languageId
 */

async function applyLanguage(doc, languageId) {
    const key = doc.uri.toString();
    programmaticChangingDocs.add(key);
    try {
        await vscode.languages.setTextDocumentLanguage(doc, languageId);
    } catch {
        programmaticChangingDocs.delete(key);
    }
}

function deactivateAutoDetect() {
    for (const timer of debounceTimers.values()) {
        clearTimeout(timer);
    }
    debounceTimers.clear();
}

module.exports = {
    activateAutoDetect,
    deactivateAutoDetect
};