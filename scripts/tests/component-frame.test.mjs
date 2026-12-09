import assert from "node:assert/strict";
import test from "node:test";
import { COMPONENT_PREVIEW_WIDTH, previewFrameSize } from "../../portal/component-frame.js";

test("component frames use a manifest size only when both sides were configured", () => {
  assert.equal(COMPONENT_PREVIEW_WIDTH, 390);
  assert.deepEqual(previewFrameSize({ configuredSize: true, width: 390, height: 64 }), {
    configured: true,
    width: 390,
    height: 64,
  });
  assert.deepEqual(previewFrameSize({ configuredSize: false, width: 390, height: 844 }), {
    configured: false,
    width: 390,
    height: 0,
  });
  assert.deepEqual(previewFrameSize({ configuredSize: true, width: 320, height: 0 }), {
    configured: false,
    width: 390,
    height: 0,
  });
});
