const vscode = require('vscode');

async function exportCsv() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return;
    }
    
    const rawText = editor.document.getText();
    const eolLetter = editor.document.eol === vscode.EndOfLine.CRLF ? "\r\n" : "\n";
    const csvText = rawText.split(eolLetter).map((v) => `"${v.replaceAll('"','""')}"`).join(eolLetter);
    const defaultUri = editor.document.uri.scheme === "file" ? editor.document.uri.with({path: editor.document.uri.path.replace(/\.[^/.]+$/, ".csv")}) : undefined;
    const saveUri = await vscode.window.showSaveDialog({
        defaultUri: defaultUri,
        filters: {
            'CSVファイル': ['csv']
        }
    });
    if(!saveUri) return;
    try{
        const encoder = new TextEncoder();
        await vscode.workspace.fs.writeFile(saveUri, encoder.encode(csvText));
    }catch(error){
        vscode.window.showErrorMessage(`保存に失敗しました: ${error.message}`);
    }
}

module.exports = {
    exportCsv
};