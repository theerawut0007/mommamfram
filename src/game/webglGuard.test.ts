import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyShaderLinkFailure,
  computeComposerDimensions,
  supportsHalfFloatRenderTarget,
} from './webglGuard';

test('classifyShaderLinkFailure reports context_lost first', () => {
  assert.equal(
    classifyShaderLinkFailure({
      contextLost: true,
      programLog: 'some error',
      vertexLog: '',
      fragmentLog: '',
    }),
    'context_lost'
  );
});

test('classifyShaderLinkFailure distinguishes empty driver failures from real GLSL errors', () => {
  assert.equal(
    classifyShaderLinkFailure({
      contextLost: false,
      programLog: '   ',
      vertexLog: '',
      fragmentLog: '\n',
    }),
    'empty_link_failure'
  );

  assert.equal(
    classifyShaderLinkFailure({
      contextLost: false,
      programLog: '',
      vertexLog: 'ERROR: 0:12: syntax error',
      fragmentLog: '',
    }),
    'glsl_error'
  );

  assert.equal(
    classifyShaderLinkFailure({
      contextLost: false,
      programLog: '',
      vertexLog: '',
      fragmentLog: 'ERROR: 0:44: undeclared identifier',
    }),
    'glsl_error'
  );
});

test('computeComposerDimensions caps pixelRatio at 1.0 and keeps positive integer sizes', () => {
  const hi = computeComposerDimensions(1440, 900, 2.0);
  assert.equal(hi.pixelRatio, 1.0);
  assert.equal(hi.rtWidth, 1440);
  assert.equal(hi.rtHeight, 900);
  assert.equal(hi.bloomWidth, 720);
  assert.equal(hi.bloomHeight, 450);

  const lo = computeComposerDimensions(0, -10, 0.25);
  assert.equal(lo.pixelRatio, 0.5);
  assert.equal(lo.rtWidth, 1);
  assert.equal(lo.rtHeight, 1);
  assert.equal(lo.bloomWidth, 1);
  assert.equal(lo.bloomHeight, 1);
});

test('supportsHalfFloatRenderTarget handles missing or lost contexts safely', () => {
  assert.equal(supportsHalfFloatRenderTarget(null), false);
  assert.equal(supportsHalfFloatRenderTarget(undefined), false);
});
