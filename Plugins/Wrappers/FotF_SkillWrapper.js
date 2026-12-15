var FotF_SkillWrapper = {
    getCusparaSkillListFromUnit: function (unit, string) {
        var i;
        var arr = [];
        var list = StructureBuilder.buildDataList();
        var refList = SkillControl.getDirectSkillArray(unit, -1, '');

        for (i = 0; i < refList.length; i++) {
            var skill = refList[i].skill;
            if (skill !== null && typeof skill.custom[string] !== 'undefined') {
                arr.push(skill);
            }
        }

        list.setDataArray(arr);
        return list;
    },

    addSkillCusparaValues: function (list, string) {
        var i;
        var value = 0;

        for (i = 0; i < list.getCount(); i++) {
            var skill = list.getData(i);
            if (skill !== null && typeof skill.custom[string] === 'number') {
                value += skill.custom[string];
            }
        }

        return value;
    }
};
