// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

// cSpell: ignore cupertino lumino permalink

import { EditorWidget, initialize as initializeEditor } from "./editor_widget";
import { LspWaiter, type Lsp } from "./lsp";
import { PreviewWidget } from "./preview_widget";
import { WorkspaceTreeWidget } from "./workspace_tree_widget";
import { CodeViewWidget } from "./code_view_widget";

import {
    export_to_gist,
    manage_github_access,
    has_github_access_token,
} from "./github";

import {
    report_export_url_dialog,
    report_export_error_dialog,
    export_gist_dialog,
    about_dialog,
} from "./dialogs";

import { CommandRegistry } from "@lumino/commands";
import { Menu, MenuBar, SplitPanel, Widget } from "@lumino/widgets";

import { type InvokeSlintpadCallback, SlintPadCallbackFunction } from "./lsp";

const lsp_waiter = new LspWaiter();

const commands = new CommandRegistry();

const url_params = new URLSearchParams(window.location.search);
const url_style = url_params.get("style");

function setup(lsp: Lsp) {
    const editor = new EditorWidget(lsp);
    const preview = new PreviewWidget(
        lsp,
        (url: string) => editor.map_url(url),
        url_style ?? "",
        (func_type, args) => {
            if (func_type === SlintPadCallbackFunction.OpenDemoUrl) {
                void editor.set_demo(args as string);
            } else if (func_type === SlintPadCallbackFunction.OpenWorkspace) {
                void editor.open_workspace("");
            } else if (func_type === SlintPadCallbackFunction.ShowAbout) {
                about_dialog();
            } else if (func_type === SlintPadCallbackFunction.CopyPermalink) {
                void editor.copy_permalink_to_clipboard();
            }
        },
    );

    // Phase 4 (T025): Create workspace widgets
    const workspaceTree = new WorkspaceTreeWidget();
    const codeView = new CodeViewWidget();

    // Phase 5 (T028-T029): Wire up workspace widgets to editor
    editor.setWorkspaceWidgets(workspaceTree, codeView);

    // Phase 4 (T025): Create code column with vertical split
    // Upper: EditorWidget (main code area)
    // Lower: Vertical split of CodeView info + WorkspaceTree
    const lowerSplit = new SplitPanel({ orientation: 'vertical' });
    lowerSplit.id = 'lower-split';
    lowerSplit.addWidget(codeView);
    lowerSplit.addWidget(workspaceTree);
    lowerSplit.setRelativeSizes([30, 70]); // CodeView smaller, tree larger

    const codeColumn = new SplitPanel({ orientation: 'vertical' });
    codeColumn.id = 'code-column';
    codeColumn.addWidget(editor);
    codeColumn.addWidget(lowerSplit);
    codeColumn.setRelativeSizes([60, 40]); // Editor 60%, lower split 40%

    // Phase 4 (T025): Main layout - 75% preview, 25% code column
    const main = new SplitPanel({ orientation: "horizontal" });
    main.id = "main";
    main.addWidget(preview);
    main.addWidget(codeColumn);
    main.setRelativeSizes([75, 25]); // 75% preview, 25% code

    window.onresize = () => {
        main.update();
    };

    window.addEventListener('message', (event) => {
        const { type, path } = event.data;
        if (type === 'OPEN_WORKSPACE' && path) {
            console.log('[SlintPad] Received OPEN_WORKSPACE message for:', path);
            void editor.open_workspace(path);
        } else if (type === 'PING') {
            window.parent.postMessage({ type: 'PONG' }, '*');
        }
    });

    document.addEventListener("keydown", (event: KeyboardEvent) => {
        commands.processKeydownEvent(event);
    });

    Widget.attach(main, document.body);
}

function main() {
    initializeEditor()
        .then((_) => {
            lsp_waiter
                .wait_for_lsp()
                .then((lsp) => {
                    setup(lsp);
                    document.body.getElementsByClassName("loader")[0].remove();
                })
                .catch((e) => {
                    console.info("LSP fail:", e);
                    const div = document.createElement("div");
                    div.className = "browser-error";
                    div.innerHTML =
                        "<p>Failed to start the slint language server</p>";
                    document.body.getElementsByClassName("loader")[0].remove();
                    document.body.appendChild(div);
                });
        })
        .catch((e) => {
            console.info("Monaco fail:", e);
        });
}

window.onload = main;
