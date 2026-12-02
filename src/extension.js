const vscode = require('vscode');
const {activateAutoDetect, deactivateAutoDetect} = require('./autoDetect');
const {exportCsv} = require('./csvExport');

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
    activateAutoDetect(context);

    const exportCommand = vscode.commands.registerCommand(
        'listdatasyntax.exportCsv',
        exportCsv
    );
    context.subscriptions.push(exportCommand);
}

function deactivate() {
    deactivateAutoDetect();
}

module.exports = {
    activate,
    deactivate
};