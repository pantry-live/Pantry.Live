import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../project-management", import.meta.url));
const skillsDir = join(root, "skills");

function skillNames() {
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

test("every skill has valid frontmatter matching its folder", () => {
  const names = skillNames();
  assert.ok(names.length >= 11, "expected the full skill suite");

  for (const name of names) {
    const file = join(skillsDir, name, "SKILL.md");
    assert.ok(existsSync(file), `${name} is missing SKILL.md`);

    const text = readFileSync(file, "utf8");
    const frontmatter = text.match(/^---\n([\s\S]*?)\n---/);
    assert.ok(frontmatter, `${name} has no frontmatter`);

    const declared = (frontmatter[1].match(/^name:\s*(.+)$/m) || [])[1]?.trim();
    assert.equal(declared, name, `${name} frontmatter name does not match folder`);

    const description = (frontmatter[1].match(/^description:\s*(.+)$/m) || [])[1];
    assert.ok(
      description && description.trim().length >= 20,
      `${name} needs a meaningful description`
    );
  }
});

test("guardrails entry point points at the canonical AGENTS.md", () => {
  const guardrails = readFileSync(join(root, "GUARDRAILS.md"), "utf8");
  assert.match(guardrails, /\.\.\/AGENTS\.md/);
  assert.match(guardrails, /binding/i);
});

test("README indexes every skill", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  for (const name of skillNames()) {
    assert.match(readme, new RegExp("`" + name + "`"), `README does not mention ${name}`);
  }
});
