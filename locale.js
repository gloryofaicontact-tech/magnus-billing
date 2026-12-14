['gesturestart', 'gesturechange', 'gestureend', 'touchmove'].forEach(function (eventName) {
    document.addEventListener(eventName, function (event) {
        var target = event.target;
        if (!window.disableMobileTemplate && !(target.closest && target.closest('.voxinnova-login-window'))) {
            event.preventDefault();
        }
    }, {passive: false});
});
(function () {
    var _constants = {};
    window.Locale = {
        load: function (constants) {
            _constants = constants;
        }
    };
    /**
     * Recebe uma string. Se achar tradução, retorna. 
     * Caso contrário, retorna a própria string.
     * 
     *      _('Administração') em pt-BR retorna 'Administração'
     *      mas em en-US vai achar a tradução e retornar 'Administration'
     * 
     */
    window.t = function (string) {
        var text = _constants[string] || string;
        return typeof text === 'string' ? text.replace(/\bMagnus\s*(?:Billing|Solution)\b/gi, 'Voxinnova') : text;
    }
}());
(function () {
    var _constants = {};
    window.Help = {
        load: function (constants) {
            _constants = constants;
        }
    };
    window.h = function (string) {
        var help = _constants[string];
        if (!help) {
            return '';
        }
        var separator = help.search(/\|(?:\||https?:)/i),
            text = separator < 0 ? help : help.slice(0, separator),
            link = separator < 0 ? '' : help.slice(separator + 1).trim(),
            description = text.replace(/https?:\/\/[^\s|]*(?:magnusbilling|magnussolution)\.(?:org|com)[^\s|]*/gi, '').trim(),
            title = Ext.String.htmlEncode(t(description)),
            icon = '<img src="./resources/images/help.png" alt="">',
            attributes = ' class="tooltipHelp" alt="' + title + '" aria-label="' + title + '"';

        if (/^https?:\/\//i.test(link) && !/(?:magnusbilling|magnussolution)\.(?:org|com)/i.test(link)) {
            return '<a href="' + Ext.String.htmlEncode(link) + '" target="_blank" rel="noopener noreferrer"' +
                attributes + '>' + icon + '</a>&nbsp;&nbsp;&nbsp;';
        }
        return '<span tabindex="0"' + attributes + '>' + icon + '</span>&nbsp;&nbsp;&nbsp;';
    }
}());
