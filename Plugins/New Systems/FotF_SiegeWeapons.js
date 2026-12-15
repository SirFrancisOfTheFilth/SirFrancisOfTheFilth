/*--------------------------------------------------------------------------
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
              Terrain that grants the use of special weapons!
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

With the help of this plugin, you can create terrain that allows units to
use a weapon specified on said terrain without it being in their inventory.

_____________________________________________________________________________
						         Setup
_____________________________________________________________________________

You need custom parameters on the terrain and the weapon for this to work as
intended.

Terrain:

    {
        siegeWeapon: {
            isWeapon: true,
            id: 0
        }
    }

    isWeapon is false if you want the unit to use an item instead of a weapon
    (additional plugins required, more on that later), otherwise it's true.

    id is the ID number of the weapon (or item).


Weapon:

    {
        siegeWeapon: true
    }

    This is used so the weapon can be removed without fail after using it
    and AI scoring.

_____________________________________________________________________________
		                   Items as siege weapons
_____________________________________________________________________________

You can even use items instead of weapons, but you'll need to install my
plugin "FotF_AllowItemsAsWeapons" for it to work. This was specifically
designed to work well with PCMath's AOE plugin, so you can have AOE siege
weapons. Please use my version of the AOE plugin, which you can also find on
my Github page (it's basically the same, but made compatible for this).

Items will of course not prompt a counter attack.

Important note: The "siegeWeapon: true" parameter needs to go on both the
                dummy weapon specified in that plugin's custom parameter on
                the item, as well as on the item itself.


_____________________________________________________________________________
                Coaxing the AI into using siege weapons
_____________________________________________________________________________

Siege weapons are scored as any other weapon (or item) is, so if a unit has
something in their inventory that is scored higher (usually because it does
more damage or enables a kill), they will use that over an available siege
weapon.

You can control this behavior on a per unit basis with the custom parameter

    {
        preferSiegeWeapon: x
    }

on the unit, where x is any positive number that is added onto the score.
For example, damage without a kill should be less than 10 points, while a
kill is a flat 50 instead. So setting this custom parameter to 50 will
almost always guarantee the use of a siege weapon, while setting it to a
ridiculous number like 100000 will all but make sure no other weapon or item
is ever used if a siege weapon can attack.

_____________________________________________________________________________
						      Compatibility
_____________________________________________________________________________

No function were overwritten.

This should work with custom items, as long as they have all the proper
objects like AI, use, selection, ...

If you use this in conjunction with FotF_AllowItemsAsWeapons, make sure this
file goes last.
_____________________________________________________________________________
								 EPILOGUE
_____________________________________________________________________________

If you have any questions about this plugin, feel free to reach out to me
over the SRPG Studio University Discord server @SirFrancisoftheFilth
  
Original Plugin Author:
Francis of the Filth

2026/12/12
Released

--------------------------------------------------------------------------*/

/*-------------------------------------------------------------
                           SETTINGS
-------------------------------------------------------------*/

var FotF_SiegeWeaponSettings = {
    commandName: 'Siege Weapon', //Name of the command that's displayed in the unit command list as default
    useWeaponName: true, //Whether to use the name of the weapon associated with the siege weapon tile as the command name instead
    commandIndex: 0, //Position of the command. 0 is top, -1 is bottom, other numbers insert it after that number of commands
    allowCanto: false, //Whether to generally allow canto/using leftover movement after this command
    itemPollCount: 20 //How many items to check when removing temporary siege weapons from the unit. Make this a little higher than your max inventory size, but not too high,
};

/*-------------------------------------------------------------
                            CODE
-------------------------------------------------------------*/

(function () {
    //Append siege weapon command to unit commands
    var FotF_AppendSiegeCommand = UnitCommand.configureCommands;
    UnitCommand.configureCommands = function (groupArray) {
        FotF_AppendSiegeCommand.call(this, groupArray);
        groupArray.insertObject(UnitCommand.SiegeAttack, FotF_SiegeWeaponSettings.commandIndex);
    };

    //Allow siege weapons to be equippable regardless of other factors
    var FotF_AllowSiegeWeaponEquip = ItemControl.isWeaponAvailable;
    ItemControl.isWeaponAvailable = function (unit, item) {
        //This makes the assumption that non-weapon items with this cuspara (e.g. used for AOE) have some way to be swapped out for a stand-in weapon
        if (item !== null && item.custom.siegeWeapon) {
            return true;
        }

        return FotF_AllowSiegeWeaponEquip.call(this, unit, item);
    };

    //Important to oush this before CombinationCollector.Weapon/Item, because it uses AIScorer.Weapon/Item as well
    var FotF_AppendSiegeWeaponAIScorer = CombinationBuilder._configureCombinationCollector;
    CombinationBuilder._configureCombinationCollector = function (groupArray) {
        groupArray.appendObject(CombinationCollector.SiegeWeapon);
        FotF_AppendSiegeWeaponAIScorer.call(this, groupArray);
    };

    var FotF_ScoreSiegeWeapon = AIScorer.Weapon.getScore;
    AIScorer.Weapon.getScore = function (unit, combination) {
        var score = FotF_ScoreSiegeWeapon.call(this, unit, combination);
        var item = combination.item;

        if (item !== null && item.isWeapon() && item.custom.siegeWeapon && typeof unit.custom.preferSiegeWeapon === 'number') {
            score += unit.custom.preferSiegeWeapon;
        }

        return score;
    };

    var FotF_AllowWeaponItemScore = AIScorer.Item.getScore;
    AIScorer.Item.getScore = function (unit, combination) {
        var obj;
        var item = combination.item;
        var score = 0;

        //Assumes all siege weapons can be used as items as well and have use objects etc.
        if (item !== null && !item.isWeapon() && item.custom.siegeWeapon) {
            obj = ItemPackageControl.getItemAIObject(item);

            if (obj === null) {
                return score;
            }

            score = obj.getItemScore(unit, combination);

            if (item.custom.siegeWeapon && typeof unit.custom.preferSiegeWeapon === 'number') {
                score += unit.custom.preferSiegeWeapon;
            }

            if (score < 0) {
                return -1;
            }

            return score;
        }

        return FotF_AllowWeaponItemScore.call(this, unit, combination);
    };

    var FotF_ReplaceSiegeWeaponAutoAction = WeaponAutoAction.setAutoActionInfo;
    WeaponAutoAction.setAutoActionInfo = function (unit, combination) {
        FotF_ReplaceSiegeWeaponAutoAction.call(this, unit, combination);

        this._savedWeapon = null;

        if (this._weapon.custom.siegeWeapon) {
            this._savedWeapon = ItemControl.getEquippedWeapon(this._unit);
            this._unit.setItem(0, this._weapon);
        }
    };

    var FotF_RestoreSavedWeaponAutoAction = WeaponAutoAction._movePreAttack;
    WeaponAutoAction._movePreAttack = function () {
        var result = FotF_RestoreSavedWeaponAutoAction.call(this);

        if (result === MoveResult.END && this._savedWeapon !== null) {
            this._unit.setItem(0, this._savedWeapon);
        }

        return result;
    };
})();

UnitCommand.SiegeAttack = defineObject(UnitCommand.Attack, {
    _savedWeapon: null,
    _siegeWeapon: null,
    _refWeapon: null,

    isCommandDisplayable: function () {
        return FotF_SiegeWeaponControl.isUnitAttackable(this.getCommandTarget());
    },

    getCommandName: function () {
        var unit = this.getCommandTarget();
        var weapon = unit !== null ? FotF_SiegeWeaponControl.getSiegeWeaponFromPosEx(unit.getMapX(), unit.getMapY()) : null;
        return weapon !== null && FotF_SiegeWeaponSettings.useWeaponName ? weapon.getName() : FotF_SiegeWeaponSettings.commandName;
    },

    isRepeatMoveAllowed: function () {
        return FotF_SiegeWeaponSettings.allowCanto;
    },

    _prepareCommandMemberData: function () {
        this._weaponSelectMenu = createObject(WeaponSelectMenu);
        this._posSelector = createObject(PosSelector);

        if (typeof FotF_LastUsedItem !== 'undefined') {
            this._itemUse = null;
            this._itemSelection = null;
            FotF_LastUsedItem = null;
        }
    },

    _completeCommandMemberData: function () {
        var unit = this.getCommandTarget();
        this._siegeWeapon = FotF_SiegeWeaponControl.getSiegeWeaponFromPosEx(unit.getMapX(), unit.getMapY());
        var saveWeapon = ItemControl.getEquippedWeapon(unit);
        this._savedWeapon = saveWeapon;

        if (this._siegeWeapon === null) {
            this.endCommandAction();
        }

        //ItemControl.deleteItem(saveWeapon);

        this._startSelection(this._siegeWeapon);
    },

    _getWeaponCount: function () {
        return 1;
    },

    _startSelection: function (weapon) {
        var unit = this.getCommandTarget();
        var filter = this._getUnitFilter();

        //Check if a reference weapon needs to be used cause the original weapon is an item
        if (!weapon.isWeapon()) {
            var refWeapon = root.getBaseData().getWeaponList().getDataFromId(weapon.custom.allowAsWeapon);
            this._itemSelection = ItemPackageControl.getItemSelectionObject(weapon);
        } else {
            var refWeapon = weapon;
        }

        this._refWeapon = refWeapon;

        var indexArray = this._getIndexArray(unit, refWeapon);
        FotF_SiegeWeaponControl.grantSiegeWeapon(unit, refWeapon);
        ItemControl.setEquippedWeapon(unit, refWeapon);

        this._posSelector.setUnitOnly(unit, refWeapon, indexArray, typeof FotF_EasyBattleUISettings !== 'undefined' ? PosMenuType.FotF_Attack : PosMenuType.Attack, filter);
        this._posSelector.setFirstPos();

        //If it's an item allowed as a weapon, go into item selection mode instead
        //Important to check the original weapon, not the reference one
        if (weapon.isWeapon()) {
            this.changeCycleMode(AttackCommandMode.SELECTION);
        } else {
            if (this._itemSelection.enterItemSelectionCycle(unit, weapon) === EnterResult.NOTENTER) {
                this._useItem();
                this.changeCycleMode(AttackCommandMode.ITEM_USE);
            } else {
                this.changeCycleMode(AttackCommandMode.ITEM_SELECTION);
            }
        }
    },

    _moveSelection: function () {
        var attackParam;
        var result = this._posSelector.movePosSelector();

        if (result === PosSelectorResult.SELECT) {
            if (this._isPosSelectable()) {
                this._posSelector.endPosSelector();

                attackParam = this._createAttackParam();

                this._preAttack = createObject(PreAttack);
                result = this._preAttack.enterPreAttackCycle(attackParam);
                if (result === EnterResult.NOTENTER) {
                    this.endCommandAction();
                    return MoveResult.END;
                }

                this.changeCycleMode(AttackCommandMode.RESULT);
            }
        } else if (result === PosSelectorResult.CANCEL) {
            this._posSelector.endPosSelector();
            this.restoreSavedWeapon();
            return MoveResult.END;
        }

        return MoveResult.CONTINUE;
    },

    endCommandAction: function (command) {
        this.restoreSavedWeapon();
        this._listCommandManager.endCommandAction(this);
    },

    restoreSavedWeapon: function () {
        var unit = this.getCommandTarget();

        if (this._savedWeapon !== null) {
            UnitItemControl.pushItem(unit, this._savedWeapon);
            ItemControl.setEquippedWeapon(unit, this._savedWeapon);
        }

        FotF_SiegeWeaponControl.removeSiegeWeapons(unit);
    }
});

CombinationCollector.SiegeWeapon = defineObject(BaseCombinationCollector, {
    collectCombination: function (misc) {
        var i;
        var unit = misc.unit;
        var indexArray = IndexArray.getBestIndexArray(unit.getMapX(), unit.getMapY(), 0, RealBonus.getMov(unit));
        var weaponArray = this.getSiegeWeaponArray(indexArray);

        for (i = 0; i < weaponArray.length; i++) {
            var weapon = weaponArray[i].weapon;

            if (weapon === null) {
                continue;
            }

            misc.item = weapon;
            misc.forceIndex = weaponArray[i].index;

            var rangeMetrics = StructureBuilder.buildRangeMetrics();

            if (weapon.isWeapon()) {
                rangeMetrics.startRange = weapon.getStartRange();
                rangeMetrics.endRange = weapon.getEndRange();
                var filter = this._getWeaponFilter(unit);
            } else {
                rangeMetrics.endRange = weapon.getRangeValue();
                rangeMetrics.rangeType = weapon.getRangeType();
                var filter = FilterControl.getBestFilter(unit.getUnitType(), weapon.getFilterFlag());
            }

            this._checkSimulator(misc);
            this._setUnitRangeCombination(misc, filter, rangeMetrics);
        }
    },

    _setUnitRangeCombination: function (misc, filter, rangeMetrics) {
        var i, j, indexArray, list, targetUnit, targetCount, score, combination, aggregation;
        var unit = misc.unit;
        var filterNew = this._arrangeFilter(unit, filter);
        var listArray = this._getTargetListArray(filterNew, misc);
        var listCount = listArray.length;

        if (misc.item !== null && !misc.item.isWeapon()) {
            aggregation = misc.item.getTargetAggregation();
        } else if (misc.skill !== null) {
            aggregation = misc.skill.getTargetAggregation();
        } else {
            aggregation = null;
        }

        for (i = 0; i < listCount; i++) {
            list = listArray[i];
            targetCount = list.getCount();
            for (j = 0; j < targetCount; j++) {
                targetUnit = list.getData(j);

                if (!this._isTargetAllowed(aggregation, targetUnit)) {
                    continue;
                }

                if (!this.checkTargetRange(misc, unit, targetUnit, rangeMetrics)) {
                    continue;
                }

                score = this._checkTargetScore(unit, targetUnit);
                if (score < 0) {
                    continue;
                }

                // Calculate a series of ranges based on the current position of targetUnit (not myself, but the opponent).
                //indexArray = IndexArray.createRangeIndexArray(targetUnit.getMapX(), targetUnit.getMapY(), rangeMetrics);

                misc.targetUnit = targetUnit;
                //misc.indexArray = indexArray;
                misc.rangeMetrics = rangeMetrics;

                // Get an array to store the position to move from a series of ranges.
                misc.costArray = this._createCostArray(misc);

                if (misc.costArray.length !== 0) {
                    // There is a movable position, so create a combination.
                    combination = this._createAndPushCombination(misc);
                    combination.plusScore = score;
                }
            }
        }
    },

    _createCostArray: function (misc) {
        var simulator = misc.simulator;
        misc.costArray = [];

        misc.posIndex = misc.forceIndex;
        misc.movePoint = simulator.getSimulationMovePoint(misc.posIndex);
        this._createCostArrayInternal(misc);

        return misc.costArray;
    },

    _createAndPushCombination: function (misc) {
        var item = misc.item;
        var skill = misc.skill;
        var targetUnit = misc.targetUnit;
        var combination = StructureBuilder.buildCombination();

        if (misc.isForce) {
            item = null;
            skill = null;
            targetUnit = null;
        }

        // Set with which item to act.
        combination.item = item;

        // Set with which skill to act.
        combination.skill = skill;

        // Set for which unit to act (for instance, attack or recovery).
        combination.targetUnit = targetUnit;

        // Set in which position is used (for instance, position to use the item).
        combination.targetPos = createPos(targetUnit.getMapX(), targetUnit.getMapY());

        combination.rangeMetrics = misc.rangeMetrics;

        // An array to store the cost.
        combination.costArray = misc.costArray;

        // Set with which route to go through for a goal.
        combination.cource = [];

        // The following 2 correct values are decided with def object.
        // At this time, set 0 as a dummy because cannot decide at this time.

        // Set in which position to act.
        combination.posIndex = misc.posIndex;

        // How many steps are needed to move the position of index.
        combination.movePoint = misc.movePoint;

        combination.simulator = misc.simulator;

        misc.combinationArray.push(combination);

        return combination;
    },

    _checkSimulator: function (misc) {},

    _getWeaponFilter: function (unit) {
        return FilterControl.getReverseFilter(unit.getUnitType());
    },

    getSiegeWeaponArray: function (indexArray) {
        var i;
        var arr = [];

        for (i = 0; i < indexArray.length; i++) {
            var index = indexArray[i];
            var x = CurrentMap.getX(index);
            var y = CurrentMap.getY(index);
            var weapon = FotF_SiegeWeaponControl.getSiegeWeaponFromPosEx(x, y);

            if (weapon !== null) {
                var obj = {
                    weapon: weapon,
                    index: index,
                    x: x,
                    y: y
                };

                arr.push(obj);
            }
        }

        return arr;
    },

    checkTargetRange: function (misc, unit, targetUnit, rangeMetrics) {
        var type = rangeMetrics.rangeType;

        if (type === SelectionRangeType.ALL) {
            return true;
        }

        var x = CurrentMap.getX(misc.forceIndex);
        var y = CurrentMap.getY(misc.forceIndex);
        var dx = Math.abs(targetUnit.getMapX() - x);
        var dy = Math.abs(targetUnit.getMapY() - y);
        var distance = dx + dy;

        if (type === SelectionRangeType.SELFONLY) {
            return distance === 0 || targetUnit === unit;
        }

        if (type === SelectionRangeType.MULTI) {
            return distance >= rangeMetrics.startRange && distance <= rangeMetrics.endRange;
        }

        return false;
    }
});

AIScorer.SiegeWeapon = defineObject(BaseAIScorer, {
    getScore: function (unit, combination) {
        var score = 0;
        var index = combination.posIndex;
        var x = CurrentMap.getX(index);
        var y = CurrentMap.getY(index);
        var siegeWeapon = FotF_SiegeWeaponControl.getSiegeWeaponFromPosEx(x, y);

        if (siegeWeapon === null) {
            return score;
        }

        // The avoid rate is score, so tend to move to the advantageous terrain.
        score = this._getBaseScore(unit, combination, siegeWeapon);
        score += this._getWeaponScore(unit, combination, siegeWeapon);

        // If score is minus, don't act, so prevent it.
        if (score < 0) {
            score = 0;
        }

        return score;
    },

    _getBaseScore: function (unit, combination, weapon) {
        var score = typeof unit.custom.preferSiegeWeapon === 'number' ? unit.custom.preferSiegeWeapon : 0;
        score += this.getWeaponScore(unit, combination, weapon);
        combination.siegePos = combination.posIndex;
        combination.siegeScore = score;

        return score;
    },

    getWeaponScore: function (unit, combination, weapon) {
        var prevItemIndex;
        var score = 0;

        if (combination.item === null || !combination.item.isWeapon()) {
            return 0;
        }

        // Equip with combination.item temporarily.
        prevItemIndex = AIScorer.Weapon._setTemporaryWeapon(unit, combination);
        if (prevItemIndex === -1) {
            return 0;
        }

        if (AIScorer.Weapon._isScoreCalculationDisabled(unit, combination)) {
            AIScorer.Weapon._resetTemporaryWeapon(unit, combination, prevItemIndex);
            return -1;
        }

        AIFirstStage_UnitSupportStatusTable.registerUnit(unit);
        AIFirstStage_TargetUnitSupportStatusTable.registerUnit(combination.targetUnit);

        score = AIScorer.Weapon._getTotalScore(unit, combination);

        // Deactivate to equip with combination.item.
        AIScorer.Weapon._resetTemporaryWeapon(unit, combination, prevItemIndex);

        if (score < 0) {
            return -1;
        }

        return score + AIScorer.Weapon._getPlusScore(unit, combination);
    }
});

var FotF_SiegeWeaponControl = {
    getSiegeWeaponFromPos: function (x, y, isLayer) {
        var session = root.getCurrentSession();

        if (session === null) {
            return null;
        }

        var terrain = session.getTerrainFromPos(x, y, isLayer);

        if (terrain === null || !terrain.custom.siegeWeapon) {
            return null;
        }

        var list = terrain.custom.siegeWeapon.isWeapon ? root.getBaseData().getWeaponList() : root.getBaseData().getItemList();

        return list.getDataFromId(terrain.custom.siegeWeapon.id);
    },

    getSiegeWeaponFromPosEx: function (x, y) {
        var weapon1 = this.getSiegeWeaponFromPos(x, y, true);
        var weapon2 = this.getSiegeWeaponFromPos(x, y, false);

        if (weapon1 !== null) {
            return weapon1;
        } else if (weapon2 !== null) {
            return weapon2;
        }

        return null;
    },

    isUnitAttackable: function (unit) {
        var item = this.getSiegeWeaponFromPosEx(unit.getMapX(), unit.getMapY());
        if (item !== null) {
            indexArray = AttackChecker.getAttackIndexArray(unit, item, true);
            if (indexArray.length !== 0) {
                return true;
            }
        }

        return false;
    },

    //Purposefully ignore inventory limit, because this weapon is temporary anyways
    grantSiegeWeapon: function (unit, weapon) {
        //var count = UnitItemControl.getPossessionItemCount(unit);
        unit.setItem(0, weapon);
        UnitItemControl.arrangeItem(unit);
        //unit.setItem(count, weapon);
    },

    removeSiegeWeapons: function (unit) {
        var i;
        var count = FotF_SiegeWeaponSettings.itemPollCount;

        for (i = 0; i < count; i++) {
            var item = unit.getItem(i);

            if (item !== null && item.custom.siegeWeapon) {
                unit.clearItem(i);
            }
        }

        UnitItemControl.arrangeItem(unit);
    }
};

//Support for FotF_AllowItemAsWeapon
if (typeof FotF_LastUsedItem !== 'undefined') {
    //Add itemUse and itemSelection to subobjects of UnitCommand.SiegeAttack
    UnitCommand.SiegeAttack._itemSelection = null;
    UnitCommand.SiegeAttack._itemUse = null;
    UnitCommand.SiegeAttack._savedWeapon = null;

    (function () {
        //Add item modes to move function
        var FotF_MoveItemAttackCommand = UnitCommand.SiegeAttack.moveCommand;
        UnitCommand.SiegeAttack.moveCommand = function () {
            var mode = this.getCycleMode();
            if (mode === AttackCommandMode.ITEM_SELECTION) {
                result = this._moveSelectionItem();
                return result;
            } else if (mode === AttackCommandMode.ITEM_USE) {
                result = this._moveUse();
                return result;
            }
            return FotF_MoveItemAttackCommand.call(this);
        };

        //Add item modes to draw function
        var FotF_DrawItemAttackCommand = UnitCommand.SiegeAttack.drawCommand;
        UnitCommand.SiegeAttack.drawCommand = function () {
            var mode = this.getCycleMode();
            if (mode === AttackCommandMode.ITEM_SELECTION) {
                this._drawSelectionItem();
            } else if (mode === AttackCommandMode.ITEM_USE) {
                this._drawUse();
            }
            FotF_DrawItemAttackCommand.call(this);
        };

        /*
        //Split into attack preparation and item preparation.
        UnitCommand.SiegeAttack._moveTop = function () {
            var item = this._siegeWeapon;
            var unit = this.getCommandTarget();
            var result = this._weaponSelectMenu.moveWindowManager();

            if (result === ScrollbarInput.SELECT) {
                if (item.isWeapon()) {
                    this._savedWeapon = item;
                    this._startSelection(item);
                } else {
                    this._savedWeapon = ItemControl.getEquippedWeapon(unit);
                    var fakeWeapon = root.getBaseData().getWeaponList().getDataFromId(item.custom.allowAsWeapon);
                    UnitItemControl.pushItem(unit, fakeWeapon);
                    ItemControl.setEquippedWeapon(unit, fakeWeapon);
                    this._itemSelection = ItemPackageControl.getItemSelectionObject(item);
                    if (this._itemSelection !== null) {
                        if (this._itemSelection.enterItemSelectionCycle(unit, item) === EnterResult.NOTENTER) {
                            this._useItem();
                            this.changeCycleMode(AttackCommandMode.ITEM_USE);
                        } else {
                            this.changeCycleMode(AttackCommandMode.ITEM_SELECTION);
                        }
                    }
                }
            } else if (result === ScrollbarInput.CANCEL) {
                if (typeof item !== 'undefined' && item.isWeapon()) {
                    var unit = this.getCommandTarget();
                    var item = this._itemSelection.getResultItemTargetInfo().item;
                    var refWeapon = root.getBaseData().getWeaponList().getDataFromId(item.custom.allowAsWeapon);
                    var fakeWeapon = UnitItemControl.getMatchItem(unit, refWeapon);
                    if (fakeWeapon !== null) {
                        var generator = root.getEventGenerator();
                        generator.unitItemChange(unit, fakeWeapon, IncreaseType.DECREASE, true);
                        generator.execute();
                    }
                    ItemControl.setEquippedWeapon(unit, this._savedWeapon);
                }
                if (this._weaponPrev !== item) {
                    // Rebuild the command because the equipped weapon has changed.
                    // For example, if the equipped weapon includes "Steal" as "Optional Skills", "Steal" must be removed from the command.
                    this.rebuildCommand();
                }
                return MoveResult.END;
            }

            return MoveResult.CONTINUE;
        };*/

        //Move function for when choosing target position for item use
        UnitCommand.SiegeAttack._moveSelectionItem = function () {
            if (this._itemSelection.moveItemSelectionCycle() !== MoveResult.CONTINUE) {
                if (this._itemSelection.isSelection()) {
                    this._useItem();
                    this.changeCycleMode(AttackCommandMode.ITEM_USE);
                } else {
                    this.restoreSavedWeapon();
                    /*
                    var unit = this.getCommandTarget();
                    var item = this._siegeWeapon;
                    var refWeapon = root.getBaseData().getWeaponList().getDataFromId(item.custom.allowAsWeapon);
                    var fakeWeapon = UnitItemControl.getMatchItem(unit, refWeapon);
                    if (fakeWeapon !== null) {
                        var generator = root.getEventGenerator();
                        generator.unitItemChange(unit, fakeWeapon, IncreaseType.DECREASE, true);
                        generator.execute();
                    }
                    ItemControl.setEquippedWeapon(unit, this._savedWeapon);
                    */
                    //this._weaponSelectMenu.setMenuTarget(this.getCommandTarget());
                    this.changeCycleMode(AttackCommandMode.TOP);
                    return MoveResult.END;
                }
            }

            return MoveResult.CONTINUE;
        };

        //Uses the item
        UnitCommand.SiegeAttack._useItem = function () {
            var itemTargetInfo;
            var item = this._siegeWeapon;

            this._itemUse = ItemPackageControl.getItemUseParent(item);
            itemTargetInfo = this._itemSelection.getResultItemTargetInfo();

            itemTargetInfo.unit = this.getCommandTarget();
            itemTargetInfo.item = item;
            itemTargetInfo.isPlayerSideCall = true;
            this._itemUse.enterUseCycle(itemTargetInfo);
        };

        //Move function for when the item is finally used
        UnitCommand.SiegeAttack._moveUse = function () {
            if (this._itemUse.moveUseCycle() !== MoveResult.CONTINUE) {
                var unit = this.getCommandTarget();
                var item = this._siegeWeapon;
                var refWeapon = root.getBaseData().getWeaponList().getDataFromId(item.custom.allowAsWeapon);
                var fakeWeapon = UnitItemControl.getMatchItem(unit, refWeapon);
                if (fakeWeapon !== null) {
                    ItemControl.deleteItem(unit, fakeWeapon);
                }
                ItemControl.setEquippedWeapon(unit, this._savedWeapon);
                FotF_LastUsedItem = item;
                this.endCommandAction();
                return MoveResult.END;
            }

            return MoveResult.CONTINUE;
        };

        //Draw function for target pos selection
        UnitCommand.SiegeAttack._drawSelectionItem = function () {
            this._itemSelection.drawItemSelectionCycle();
        };

        //Draw function for item usage
        UnitCommand.Attack._drawUse = function () {
            this._itemUse.drawUseCycle();
        };

        //An actual weapon is equipped during the event, so some calculations
        //will not return errors. This is kind of a smoke and mirrors solution,
        //but if you want me to change dozens of other functions instead of
        //doing this you can suck my ass. To prevent usage of leftover movement
        //if that equipped weapon has the skill.
        UnitCommand.SiegeAttack.isRepeatMoveAllowed = function () {
            var unit = null;
            //Crash prevention
            if (typeof this._listCommandManager === 'undefined' || this._listCommandManager === null) {
                unit = root.getCurrentSession().getActiveEventUnit(); //This is so stupid but it works
            } else {
                unit = this.getCommandTarget();
            }
            //Crash prevention
            if (typeof unit === 'undefined' || unit === null) {
                return false;
            }
            //So if AI does it with enemy canto plugin, they can actually canto
            if (unit.getUnitType() !== UnitType.PLAYER || !StateControl.isTargetControllable(unit)) {
                return true;
            }

            var item = this._siegeWeapon;
            if (typeof item.custom.allowAsWeapon === 'number') {
                var refWeapon = root.getBaseData().getWeaponList().getDataFromId(item.custom.allowAsWeapon);
                var skillArr = SkillControl.getSkillMixArray(unit, refWeapon, SkillType.REPEATMOVE, '');
                var skill = SkillControl._returnSkill(SkillType.REPEATMOVE, skillArr);
                if (skill !== null) {
                    return FotF_SiegeWeaponSettings.allowCanto;
                } else {
                    return false;
                }
            }
            return FotF_SiegeWeaponSettings.allowCanto;
        };
    })();
}
