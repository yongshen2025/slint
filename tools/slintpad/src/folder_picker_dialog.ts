// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

import { modal_dialog } from "./dialogs";
import { WorkspaceManager } from "./workspace_manager";

export async function open_folder_picker_dialog(onSelect: (path: string) => void) {
    let currentPath = "";
    
    const container = document.createElement("div");
    container.classList.add("folder-picker-container");
    container.style.minWidth = "400px";
    container.style.minHeight = "400px";
    container.style.display = "flex";
    container.style.flexDirection = "column";

    const pathBar = document.createElement("div");
    pathBar.classList.add("path-bar");
    pathBar.style.marginBottom = "10px";
    pathBar.style.padding = "5px";
    pathBar.style.backgroundColor = "#eee";
    pathBar.style.wordBreak = "break-all";
    pathBar.style.fontSize = "12px";
    container.appendChild(pathBar);

    const listContainer = document.createElement("div");
    listContainer.classList.add("list-container");
    listContainer.style.flex = "1";
    listContainer.style.overflowY = "auto";
    listContainer.style.border = "1px solid #ccc";
    listContainer.style.maxHeight = "350px";
    container.appendChild(listContainer);

    async function updateList(path?: string) {
        listContainer.innerHTML = "Loading...";
        const data = await WorkspaceManager.listFileSystem(path);
        if (!data) {
            listContainer.innerHTML = "Error loading path";
            return;
        }

        currentPath = data.currentPath;
        pathBar.innerText = currentPath;
        listContainer.innerHTML = "";

        // Add ".." entry if not at root
        if (data.parentPath && data.parentPath !== currentPath) {
            const item = createItem("..", "folder", () => updateList(data.parentPath));
            listContainer.appendChild(item);
        }

        for (const itemData of data.items) {
            if (itemData.type === 'folder') {
                const item = createItem(itemData.name, itemData.type, () => {
                    const separator = currentPath.endsWith('/') || currentPath.endsWith('\\') ? '' : '/';
                    updateList(`${currentPath}${separator}${itemData.name}`);
                });
                listContainer.appendChild(item);
            }
        }
    }

    function createItem(name: string, type: string, onClick: () => void) {
        const div = document.createElement("div");
        div.style.padding = "5px 10px";
        div.style.cursor = "pointer";
        div.style.display = "flex";
        div.style.alignItems = "center";
        div.onmouseover = () => { div.style.backgroundColor = "#f0f0f0"; };
        div.onmouseout = () => { div.style.backgroundColor = "transparent"; };
        div.onclick = onClick;

        const icon = document.createElement("i");
        icon.className = "fa fa-folder";
        icon.style.marginRight = "10px";
        icon.style.color = "#ecba5b";
        div.appendChild(icon);

        const label = document.createElement("span");
        label.innerText = name;
        div.appendChild(label);

        return div;
    }

    await updateList();

    modal_dialog(
        "folder-picker-dialog",
        [container],
        "Select Folder",
        () => {
            onSelect(currentPath);
        }
    );
}
