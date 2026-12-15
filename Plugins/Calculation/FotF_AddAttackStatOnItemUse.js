//Quick plugin that adds a unit's Str/Mag to the damage of a damage item if it has the custom parameter "addAttackStat: true".
//The damage type of the item determines if Str (physical) or Mag (magical) is used, fixed damage items are unaffected.

(function () {
    var FotF_AddAttackToItem = Calculator.calculateDamageItemPlus;
    Calculator.calculateDamageItemPlus = function (unit, targetUnit, item) {
        var plus = FotF_AddAttackToItem.call(this, unit, targetUnit, item);
        var itemType = item.getItemType();

        if (itemType !== ItemType.DAMAGE) {
            return plus;
        }

        var damageInfo = item.getDamageInfo();
        var damageType = damageInfo.getDamageType();

        if (!item.isWand() && item.custom.addAttackStat) {
            if (damageType === DamageType.MAGIC) {
                plus += ParamBonus.getMag(unit);
            } else if (damageType === DamageType.PHYSICS) {
                plus += ParamBonus.getStr(unit);
            }
        }

        return plus;
    };
})();
