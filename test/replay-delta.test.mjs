import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { deltaKey } from "../src/delta.js";
import { collectReplay, diffReplay } from "../scripts/replay-delta.mjs";

test("collectReplay tags historical decisions, respects block-level privateLinks, and diffReplay spots changes", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cw-replay-"));
    try {
        fs.mkdirSync(path.join(tmp, "日记"), { recursive: true });
        fs.mkdirSync(path.join(tmp, "Card Inbox"), { recursive: true });
        const rel = "日记/2026_12_08.md";
        fs.writeFileSync(path.join(tmp, rel), [
            "- 什么是幂等性？",
            "  - 多次执行结果一致",
            "- [[私密页]] 为什么紧张？",
            "  - 不该出现的子项",
            "- 什么是写时复制？",
            "- 为什么需要背压？",
            "- 什么是弱引用？",
        ].join("\n"), "utf8");

        const kIdem = deltaKey(`jq\n${rel}\n什么是幂等性？`);
        const kCow = deltaKey(`jq\n${rel}\n什么是写时复制？`);
        const kBp = deltaKey(`jq\n${rel}\n为什么需要背压？`);
        fs.writeFileSync(path.join(tmp, "Card Inbox/_promoted.md"), `---\nprivate: true\n---\n\n- 2026-12-08 \`${kIdem}\` [[幂等性]]\n`, "utf8");
        fs.writeFileSync(path.join(tmp, "Card Inbox/_dismissed.md"), `---\nprivate: true\n---\n\n- 2026-12-08 \`${kCow}\`\n`, "utf8");
        fs.writeFileSync(path.join(tmp, "Card Inbox/_helped.md"), `---\nprivate: true\n---\n\n- 2026-12-08 \`${kIdem}\` [[幂等性]]\n`, "utf8");
        fs.writeFileSync(path.join(tmp, "Card Inbox/_retired.md"), `---\nprivate: true\n---\n\n- 2026-12-08 \`${kCow}\` [obsolete]\n`, "utf8");
        fs.writeFileSync(path.join(tmp, "Card Inbox/2026-12-08.md"), `- [[背压]] 为什么需要背压？ #ct/contrast <!-- cw:key=${kBp} -->\n`, "utf8");

        const snap = collectReplay({ vaultDir: tmp, journalDir: "日记", days: 7, endDate: "2026-12-08", privateLinks: "私密页" });
        assert.equal(snap.journalFiles, 1);
        assert.deepEqual(snap.labelTotals, { promoted: 1, dismissed: 1, pending: 1, unlabeled: 1 });
        assert.deepEqual(snap.outcomeTotals, { helped: 1, retired: 1 });
        assert.equal(snap.candidates.some((c) => c.text.includes("紧张")), false);
        assert.equal(snap.candidates.find((c) => c.key === kIdem).answer, "多次执行结果一致");
        assert.equal(snap.candidates.find((c) => c.key === kIdem).helped, true);

        const customSnap = collectReplay({
            vaultDir: tmp, journalDir: "日记", days: 7, endDate: "2026-12-08",
            privateLinks: "私密页", ignore: "弱引用",
        });
        assert.equal(customSnap.labelTotals.unlabeled, 0);

        const after = snap.candidates
            .filter((c) => c.key !== kCow)
            .map((c) => (c.key === kIdem ? { ...c, score: c.score + 5 } : c))
            .concat([{ key: "new-1", score: 80, tier: "P0", text: "新增问题", answer: "", label: "unlabeled" }]);
        const d = diffReplay(snap.candidates, after);
        assert.equal(d.added.length, 1);
        assert.equal(d.removed.length, 1);
        assert.equal(d.changed.length, 1);
        assert.equal(d.removedLabels.dismissed, 1);
        assert.equal(d.addedLabels.unlabeled, 1);
        assert.equal(d.removedOutcomes.retired, 1);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
