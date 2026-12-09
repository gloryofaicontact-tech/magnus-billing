(function () {
    'use strict';

    var handledWindows = new WeakSet();

    function hideNewsWindows() {
        if (!window.Ext || typeof window.Ext.getCmp !== 'function') {
            return;
        }

        document.querySelectorAll('.x-window .x-title-text').forEach(function (title) {
            if (title.textContent.trim().toUpperCase() !== 'MAGNUSBILLING NEWS') {
                return;
            }

            var newsWindow = window.Ext.getCmp(title.closest('.x-window').id);
            if (!newsWindow || handledWindows.has(newsWindow)) {
                return;
            }

            handledWindows.add(newsWindow);
            newsWindow.on('beforeshow', function () {
                return false;
            });
            newsWindow.hide();
        });
    }

    new MutationObserver(hideNewsWindows).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });
    hideNewsWindows();
}());
