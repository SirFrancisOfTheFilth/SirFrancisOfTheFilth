//This plugin extends the unit info window to show a row of items the unit is holding

//Settings
var FotF_UnitWindowItemRenderSettings = {
    maxItems: 5, //Maximum number of displayed items
    itemSpacing: 4, //Spacing in pixels between items (already accounts for icon size)
    xStart: 18, //horizontal drawing coordinate of first item (from upper left corner of window)
    yStart: 104 //vertical drawing coordinate of first item (from upper left corner of window)
};

(function () {
    var FotF_DrawItemsInUnitInfo = MapParts.UnitInfo.drawMapParts;
    MapParts.UnitInfo.drawMapParts = function () {
        FotF_DrawItemsInUnitInfo.call(this);
        var unit = this.getMapPartsTarget();

        if (unit === null) {
            return;
        }

        var x = this._getPositionX(unit);
        var y = this._getPositionY(unit);

        this._drawItems(x, y, unit);
    };

    var FotF_ExtendUnitInfoWindow = MapParts.UnitInfo._getWindowHeight;
    MapParts.UnitInfo._getWindowHeight = function () {
        var unit = this.getMapPartsTarget();

        if (unit === null) {
            return FotF_ExtendUnitInfoWindow.call(this);
        }

        var count = UnitItemControl.getPossessionItemCount(unit);

        if (count === 0) {
            return FotF_ExtendUnitInfoWindow.call(this);
        }

        return FotF_ExtendUnitInfoWindow.call(this) + GraphicsFormat.ICON_HEIGHT + FotF_UnitWindowItemRenderSettings.itemSpacing;
    };
})();

MapParts.UnitInfo._drawItems = function (x, y, unit) {
    var i;
    var cfg = FotF_UnitWindowItemRenderSettings;
    var count = Math.min(UnitItemControl.getPossessionItemCount(unit), cfg.maxItems);

    x += cfg.xStart;
    y += cfg.yStart;

    for (i = 0; i < count; i++) {
        var item = UnitItemControl.getItem(unit, i);

        if (item !== null) {
            var handle = item.getIconResourceHandle();

            if (handle !== null) {
                GraphicsRenderer.drawImage(x, y, handle, GraphicsType.ICON);
                x += GraphicsFormat.ICON_WIDTH + cfg.itemSpacing;
            }
        }
    }
};
