//Quick and dirty plugin to give weapons negative might
//Will be subtracted from the normal might value (so 10 normal might and 8 negative will result in 2 remaining)
//Caps to 0 if result becomes wholly negative
//To use: Give weapon the custom parameter "negativeMight: x" where x is a number (a positive one to subtract might)

(function () {
    var alias1 = AbilityCalculator.getPower;
    AbilityCalculator.getPower = function (unit, weapon) {
        var pow = alias1.call(this, unit, weapon);

        if (typeof weapon.custom.negativeMight === 'number') {
            pow -= weapon.custom.negativeMight;
        }

        if (pow < 0) {
            pow = 0;
        }

        return pow;
    };
})();
