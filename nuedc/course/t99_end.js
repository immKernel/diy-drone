/* 只在首页主线里显示已经写好的段 */
ACTS = ACTS.filter(function (a) { return a.ids.some(function (id) { return CHAPTERS.some(function (c) { return c.id === id; }); }); }).map(function (a) { return { t: a.t, q: a.q, ids: a.ids.filter(function (id) { return CHAPTERS.some(function (c) { return c.id === id; }); }) }; });
if (typeof window !== 'undefined') window.__R = { repOf: repOf };
if (typeof window !== 'undefined') window.__F = { schedRun: schedRun, fsmRun: fsmRun };
if (typeof window !== 'undefined') window.__M = { lasRun: lasRun, vibOf: vibOf, tipOf: tipOf };
if (typeof window !== 'undefined') window.__E = { sagRun: sagRun, gndRun: gndRun, hovRun: hovRun };
if (typeof window !== 'undefined') window.__C = { uartDecode: uartDecode, parseRun: parseRun, arqRun: arqRun, bwOf: bwOf };
if (typeof window !== 'undefined') window.__L = { sqRun: sqRun, gyroRun: gyroRun, flowRun: flowRun, fixRun: fixRun, fuseRun: fuseRun, uwbRun: uwbRun };
if (typeof window !== 'undefined') window.__V = { sceneOf: sceneOf, maskScore: maskScore, worst: worst, rgbMask: rgbMask, labMask: labMask, comps: comps, laserScore: laserScore, detScore: detScore, voteSim: voteSim, distErr: distErr, lineErr: lineErr };
