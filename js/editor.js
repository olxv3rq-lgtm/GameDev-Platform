// editor.js - Handles the code editor and preview functionality

document.addEventListener('DOMContentLoaded', () => {
    const htmlEditor = document.getElementById('html-code');
    const cssEditor = document.getElementById('css-code');
    const jsEditor = document.getElementById('js-code');
    const previewBtn = document.getElementById('preview-btn');
    const saveBtn = document.getElementById('save-btn');
    const gamePreview = document.getElementById('game-preview');

    // Load saved code from localStorage if available
    htmlEditor.value = localStorage.getItem('html-code') || '';
    cssEditor.value = localStorage.getItem('css-code') || '';
    jsEditor.value = localStorage.getItem('js-code') || '';

    // Update preview when button is clicked
    previewBtn.addEventListener('click', () => {
        updatePreview();
    });

    // Save code to localStorage
    saveBtn.addEventListener('click', () => {
        localStorage.setItem('html-code', htmlEditor.value);
        localStorage.setItem('css-code', cssEditor.value);
        localStorage.setItem('js-code', jsEditor.value);
        alert('Game saved locally!');
    });

    function updatePreview() {
        const html = htmlEditor.value;
        const css = `<style>${cssEditor.value}</style>`;
        const js = `<script>${jsEditor.value}<\/script>`;
        
        const previewDoc = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                ${css}
            </head>
            <body>
                ${html}
                ${js}
            </body>
            </html>
        `;
        
        const iframeDoc = gamePreview.contentDocument || gamePreview.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write(previewDoc);
        iframeDoc.close();
    }

    // Initialize preview with saved code
    updatePreview();
});