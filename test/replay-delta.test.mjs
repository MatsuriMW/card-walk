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

        // 4-source parity: _btw-feed.md + Dream memory + Agent Deck/done (without double-counting date-named done logs)
        fs.mkdirSync(path.join(tmp, "Agent Deck/记忆"), { recursive: true });
        fs.mkdirSync(path.join(tmp, "Agent Deck/done"), { recursive: true });
        fs.writeFileSync(path.join(tmp, "Agent Deck/记忆/_btw-feed.md"), [
            "---",
            "private: true",
            "---",
            "```json",
            JSON.stringify([{
                agent: "claude", client: "claude", sid: "rep-btw-1", round: 1,
                date: "2026-12-08", project: "幂等性",
                ask: "为什么重试接口必须配合幂等键？", said: "避免网络超时重发造成重复扣款。",
                src: "claude:rep-btw-1#B1",
            }]),
            "```",
        ].join("\n"), "utf8");
        fs.writeFileSync(path.join(tmp, "Agent Deck/记忆/refuted-1.md"), [
            "---",
            "id: dream-ref-1",
            "kind: lesson",
            "verdict: refuted",
            "createdAt: 2026-12-08",
            "---",
            "原以为 HTTP PUT 支持部分字段更新",
            "- 实际 PUT 是完整资源替换，缺省字段会被清空",
        ].join("\n"), "utf8");
        fs.writeFileSync(path.join(tmp, "Agent Deck/done/2026-12-08.md"), [
            "- 什么是普通未标记问题？（done 目录仅采显式手标）",
            "- 📌 发版前校验 manifest 与 versions 同步",
            "  - 防止社区列表版本映射失配",
        ].join("\n"), "utf8");

        const fullSnap = collectReplay({ vaultDir: tmp, days: 7, endDate: "2026-12-08", privateLinks: "私密页" });
        assert.equal(fullSnap.journalFiles, 1, "date-named files in Agent Deck/done are not double-counted as journals");
        const btwHit = fullSnap.candidates.find((c) => c.src === "claude:rep-btw-1#B1");
        assert.ok(btwHit && btwHit.isBtw && btwHit.alphaHits === 1);
        const dreamHit = fullSnap.candidates.find((c) => c.key === "dream-ref-1");
        assert.ok(dreamHit && dreamHit.answer.includes("完整资源替换"));
        const doneHit = fullSnap.candidates.find((c) => c.source === "deck:done");
        assert.ok(doneHit && doneHit.answer.includes("版本映射失配"));
        assert.equal(fullSnap.candidates.some((c) => c.text.includes("普通未标记问题")), false);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
