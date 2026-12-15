var FotF_TitleScrollbarSettings = {
    titleX: 0, //x drawing coordinate of scrollbar
    titleY: 0, //y drawing coordinate of scrollbar
    titleSpacingX: 0, //extra horizontal spacing, can be negative
    titleSpacingY: 0, //extra vertical spacing, can be negative
    titleColumns: 2 //number of columns (rows are calculated automatically from this)
};

(function () {
    var alias1 = TitleScene._completeSceneMemberData;
    TitleScene._completeSceneMemberData = function () {
        alias1.call(this);

        var cols = FotF_TitleScrollbarSettings.titleColumns;
        this._scrollbar.setScrollFormation(cols, Math.ceil(this._commandArray.length / cols));
        this._scrollbar.setObjectArray(this._commandArray);
        this._setFirstIndex();
    };

    var alias2 = TitleScreenScrollbar.getSpaceX;
    TitleScreenScrollbar.getSpaceX = function () {
        return alias2.call(this) + FotF_TitleScrollbarSettings.titleSpacingX;
    };

    var alias3 = TitleScreenScrollbar.getSpaceY;
    TitleScreenScrollbar.getSpaceY = function () {
        return alias3.call(this) + FotF_TitleScrollbarSettings.titleSpacingY;
    };

    TitleScene._drawScrollbar = function () {
        var cfg = FotF_TitleScrollbarSettings;
        this._scrollbar.drawScrollbar(cfg.titleX, cfg.titleY);
    };
})();
