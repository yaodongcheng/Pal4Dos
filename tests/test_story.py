import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import q01_opening as opening
import story_routes as routes
from pal4_story import Program, TraceError, Trace, module


class Story(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = json.loads(routes.CONFIG.read_bytes())
        cls.start, cls.edges = routes.graph(cls.config)

    def test_real_calls_return_into_parent_with_live_flags(self):
        self.assertEqual([e['story'] for e in self.start['entries']], [0,10100,10100,10100])
        self.assertEqual([e['depth'] for e in self.start['entries']], [0,1,2,3])
        load = next(s for s in self.start['steps'] if s['offset']==8964)
        self.assertEqual((load['storyAfter'],load['pc']), (10100,1516))
        self.assertEqual(self.start['writes'][-1]['offset'],13564)
        tail = self.start['steps'][-1]
        self.assertEqual((tail['pc'],tail['offset'],tail['file'],tail['storyAfter']),(97,584,464,10201))

    def test_same_trigger_different_flags(self):
        paths = [e for e in self.edges if e['targets'][0]['name']=='ev_Q01_Q01_5']
        self.assertEqual([(e['before'][0],e['after'][0]) for e in paths],[(10300,10400),(10400,10400)])
        self.assertEqual([sum(s['name']=='giTalk' for s in e['steps']) for e in paths],[12,0])
        self.assertEqual(paths[0]['entries'][-1]['source'],'M01.csb/func2001')
        self.assertTrue(all(e['destination']=='M01/1' for e in paths))

    def test_shared_object_handler_and_identity(self):
        pickup, = [e for e in self.edges if e['targets'][0]['name']=='MO002']
        self.assertEqual([t['name'] for t in pickup['targets']],['MO002','MO003'])
        self.assertEqual([s['args'][:2] for s in pickup['steps'] if s['name']=='giAddProperty'],[[3103,1],[3241,1]])
        self.assertEqual(pickup['after'][0],10300)
        e = dict(scene='N01', steps=[dict(name='giTalk', source='test', offset=7, args=['甲：字', ''])]*2)
        opening.annotate(e,{}, {'N01': {'npcs':[]}})
        self.assertEqual(len(e['cues']),2)

    def test_unresolved_inputs_never_default_to_a_successful_path(self):
        with self.assertRaisesRegex(TraceError,'giGetPalTestResult'):
            Program({0:10201}).run('Q01','func2002')
        with self.assertRaisesRegex(TraceError,'unbound flag'):
            Program().run('Q01','Q01_N01_init')
        with self.assertRaisesRegex(TraceError,'instruction budget'):
            Program(limit=10).run('script','NewGame')
        bad = dict(self.config,routes=self.config['routes']*2)
        with self.assertRaisesRegex(ValueError,'ambiguous trigger'):
            routes.graph(bad)

    def test_integer_argument_frame_and_signed_math(self):
        result=Program({0:10300}).run('M01','M01_3_init')
        self.assertEqual(result.entries[-1]['source'],'M01.csb/LL_001')
        self.assertEqual(result.steps[-1]['name'],'giArenaReadyRestore')
        for op, expected in [(26,-2),(27,-1)]:
            frame=Trace(module('script'),'NewGame')
            frame.push(-7 & 0xffffffff)
            frame.push(3)
            frame.step({'op':op,'arg':0})
            self.assertEqual(frame.s32(frame.pop()),expected)

    def test_nested_scene_suspends_twice_and_rechecks_learning(self):
        program = Program({0:10600})
        vm = program.execute("M01", "func2003")
        first = next(vm)
        self.assertEqual(first["kind"], "battle")
        self.assertEqual([s['args'][0] for s in first['setup'] if s['name']=='giAddCombatMonster'],
                         [2579,2580,2580])
        question = vm.send({"resume":True})
        self.assertEqual(question["key"],"giCheckMagicMastered()")
        self.assertEqual(vm.send(0)["key"],question["key"])
        second = vm.send(1)
        self.assertEqual(second["kind"],"battle")
        self.assertEqual([s['args'][0] for s in second['setup'] if s['name']=='giAddCombatMonster'],
                         [2602,2580,2580])
        with self.assertRaises(StopIteration):
            vm.send({"resume":True})
        self.assertEqual(program.flags[0],11100)
        with self.assertRaisesRegex(TraceError,'combat boundary'):
            Program({0:10600}).run("M01","func2003")

    def test_two_short_camera_files_preserve_inferred_layout(self):
        cams=opening.load_cameras(['Q05/Q05','Q02/N10b'])
        shots=cams['Q05/Q05']['NPC002']
        self.assertEqual(len(shots),2)
        self.assertEqual(shots['NPCjq001-1']['layout'],'inferred44')
        self.assertEqual(cams['Q02/N10b']['npc01']['001']['distance'],19)
        self.assertEqual(routes.bsp('Q03/XN03Y').name,'XN03Y.bsp')

    def test_other_map_without_scene_specific_code(self):
        entry=Program({0:10300}).run('M02','func1003')
        self.assertEqual(entry.scene,'Q01/Q01')
        self.assertEqual(entry.entries[-1]['source'],'Q01.csb/Q01_Q01_init')
        self.assertEqual(entry.flags[0],10300)

    def test_chapter_fragments_extend_only_the_verified_story_boundaries(self):
        config = routes.configuration()
        _, edges = routes.graph(config)
        names = lambda predicate: sorted(
            (e["scene"], e["before"][0], e["after"][0], e["destination"])
            for e in edges if predicate(e))
        targets = lambda edge: [t["name"] for t in edge["targets"]]

        # M01 return and Q01 warnings stay at 10600; the real first battle is
        # still a host request and is never turned into an empty or fake edge.
        self.assertIn(
            ("M01/1", 10600, 10600, "Q01/Q01"),
            names(lambda e: targets(e) == ["ev_M01_1_4"]))
        self.assertEqual(
            [f for _, f, _, _ in names(lambda e: targets(e) == ["ev_Q01_Q01_8"])],
            [10400, 10600])
        self.assertFalse(any(targets(e) == ["ev_M01_1_7"] for e in edges))

        # Re-entering the cave at 10600 must not replay the 10300 first entry;
        # the treehouse can be visited again after the cave meeting and returns.
        reentry = [e for e in edges
                   if e["scene"] == "Q01" and e["before"][0] == 10600
                   and targets(e) == ["ev_Q01_Q01_5"]]
        self.assertEqual(len(reentry), 1)
        self.assertEqual((reentry[0]["after"][0], reentry[0]["destination"],
                          sum(s["name"] == "giTalk" for s in reentry[0]["steps"])),
                         (10600, "M01/1", 0))
        self.assertFalse(any(e["scene"] == "Q01" and e["before"][0] == 10201
                             and "ev_Q01_Q01_5" in targets(e) for e in edges))
        treehouse = [e for e in edges
                     if e["scene"] == "Q01" and e["before"][0] == 10600
                     and targets(e) == ["ev_Q01_Q01_6"]]
        self.assertEqual(len(treehouse), 1)
        self.assertEqual(treehouse[0]["destination"], "Q01/N03")
        self.assertTrue(any(e["scene"] == "N03" and e["before"][0] == 10600
                            and e["destination"] == "Q01/Q01" for e in edges))

        # Program can compile func1007 at every state, but the real departure
        # is gated much later; do not expose the debug/alternate M02 jump.
        self.assertFalse(any(targets(e) == ["ev_Q01_Q01_7"] for e in edges))
        self.assertEqual(Program({0: 10600}).run("Q01", "func1007").scene, "M02/1")

    def test_m02_scenes_are_staged_without_inventing_an_upstream_route(self):
        config = routes.configuration()
        self.assertEqual(config["scenes"]["M02/1"], "紫云架顶部")
        self.assertEqual(config["scenes"]["M02/3"], "紫云架底部")
        self.assertFalse(any(spec["from"].startswith("M02/") for spec in config["routes"]))
        _, edges = routes.graph(config)
        self.assertFalse(any(e["destination"] and e["destination"].startswith("M02/")
                             for e in edges))

    def test_clean_m03_scenes_remain_unreachable_content_only(self):
        config = routes.configuration()
        self.assertEqual(config["scenes"]["M03/1"], "湖边树林")
        self.assertEqual(config["scenes"]["M03/1Y"], "湖边树林")
        self.assertEqual(config["scenes"]["M03/3"], "百翎洲")
        self.assertFalse(any(spec["from"].startswith("M03/") for spec in config["routes"]))
        _, edges = routes.graph(config)
        self.assertFalse(any(e["destination"] and e["destination"].startswith("M03/")
                             for e in edges))

    def test_additional_independent_scenes_do_not_invent_routes(self):
        config = routes.configuration()
        self.assertEqual(len(config["scenes"]), 77)
        for path in (
            "M06/4", "M07/1", "M07/9", "M08/2", "M09/1", "M10/1",
            "M11/1", "M12/1", "M13/1", "M14/3", "M17/5", "M20/1Y",
            "Q02/N02", "Q02/N08", "Q03/SN06", "Q03/XN03Y", "Q04/CN04",
            "Q04/CN22", "Q04/HN04", "Q06/QN04", "Q11/Q11Z", "Q12/Q12",
        ):
            self.assertIn(path, config["scenes"])
        self.assertFalse(any(spec["from"].split("/")[0] in {
            "M06", "M07", "M08", "M09", "M10", "M11", "M12", "M13",
            "M14", "M17", "M20", "Q02", "Q03", "Q04", "Q06", "Q11", "Q12",
        } for spec in config["routes"]))
        _, edges = routes.graph(config)
        self.assertEqual(len(edges), 24)
