window.VL_ACT_REPLAY = [
  {
    "id": 1,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "63e67da2ea6e4b808ca54ba6e9e96edd",
    "action": "inspect",
    "time": "2026-12-10T21:08:41.176+00:00",
    "phase": "decision",
    "analysis": "首轮检查，尚无本任务的执行结果。 待检验假设：类别映射可能互换",
    "decision": "选择 inspect。判据：若完全错位，混淆计数集中在副对角线"
  },
  {
    "id": 2,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "63e67da2ea6e4b808ca54ba6e9e96edd",
    "action": "inspect",
    "time": "2026-12-10T21:08:41.177+00:00",
    "phase": "succeeded"
  },
  {
    "id": 3,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "dfcb5d129300481fbaa514713c79343e",
    "action": "repair",
    "time": "2026-12-10T21:08:41.177+00:00",
    "phase": "decision",
    "analysis": "合成样例准确率 0%，映射 [1, 0]。 待检验假设：恢复恒等映射可能消除错误",
    "decision": "选择 repair。判据：修正后准确率应恢复到 100%"
  },
  {
    "id": 4,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "dfcb5d129300481fbaa514713c79343e",
    "action": "repair",
    "time": "2026-12-10T21:08:41.178+00:00",
    "phase": "succeeded"
  },
  {
    "id": 5,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "fcad128515184effaefa3cae6c0743b1",
    "action": "reverse",
    "time": "2026-12-10T21:08:41.178+00:00",
    "phase": "decision",
    "analysis": "合成样例准确率 100%，映射 [0, 1]。 待检验假设：错误来自映射变更",
    "decision": "选择 reverse。判据：恢复错误映射后应再次复现原始错误"
  },
  {
    "id": 6,
    "task": "类别映射诊断",
    "version": 1,
    "attempt": "fcad128515184effaefa3cae6c0743b1",
    "action": "reverse",
    "time": "2026-12-10T21:08:41.179+00:00",
    "phase": "succeeded"
  }
];
