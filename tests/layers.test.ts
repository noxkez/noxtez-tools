import test from "node:test";
import assert from "node:assert/strict";
import { newOverlay, pose } from "../src/engine/overlay";

test("animation uses source time, linear motion, opacity and fade", () => {
  const shape = {
    ...newOverlay(2, "Box", 2, 4),
    motionX: 30,
    motionY: -50,
    fade: 0.5,
    opacity: 60,
  };
  assert.equal(pose(shape, 1), null);
  assert.deepEqual(pose(shape, 2), { x: 50, y: 50, opacity: 0 });
  assert.equal(pose(shape, 2.25)?.opacity, 0.3);
  assert.deepEqual(pose(shape, 3), { x: 65, y: 25, opacity: 0.6 });
  assert.deepEqual(pose(shape, 4), { x: 80, y: 0, opacity: 0 });
  assert.equal(pose(shape, 5), null);
  assert.equal(pose({ ...shape, hidden: true }, 3), null);
  assert.equal(pose({ ...shape, fade: 5 }, 3)?.opacity, 0.6);
  assert.equal(pose({ ...shape, until: 2 }, 2), null);
});
test("photo layers appear from the first frame", () => {
  assert.deepEqual(pose(newOverlay(1, "Title", 0, 1), 0), {
    x: 50,
    y: 50,
    opacity: 1,
  });
});
